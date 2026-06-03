"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Shield, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useHlAgent, useBuilderFee } from "@/lib/use-hl-agent";
import { getAgent } from "@/lib/hl-agent";
import { useAgentPin } from "@/components/agent-pin-context";
import { buyUsdhWithUsdc } from "@/lib/swap-usdh";
import { parseDecimal } from "@/lib/format";
import { useOutcomeHoldings } from "@/lib/use-outcome-holdings";
import {
  outcomeAssetId,
  outcomeCoin,
  fetchL2Book,
  bookBestAsk,
  bookBestBid,
} from "@/lib/hl-api";
import {
  useSafetyLimits,
  validateTrade,
  computeBreakdown,
  incrementTradeCount,
  PLATFORM_FEE_BPS,
} from "@/lib/safety";

// Polymarket-style outcome trade panel:
//   - 2 big YES/NO tiles showing implied probability %
//   - Click one → tile expands to mini Buy/Sell panel
//   - Sell tab disabled if no holdings on that side

export function OutcomeLitePanel({
  outcome,
  yesCoin: yc,
  noCoin: nc,
  questionTitle,
  // Display labels for the two HL sides. Internal side identifiers stay
  // "YES" / "NO" (HL coin lookup, L2 book mapping) — these are purely
  // UI strings. Examples: UCL Winner outcome 110 has sideSpecs
  // [{name:"PSG"},{name:"Arsenal"}] so the tile labels render
  // PSG / Arsenal instead of the generic YES / NO. Default to YES/NO
  // for typical binary markets that don't override.
  yesLabel = "YES",
  noLabel = "NO",
}: {
  outcome: number;
  yesCoin?: string;
  noCoin?: string;
  questionTitle?: string;
  yesLabel?: string;
  noLabel?: string;
}) {
  const yesCoin = yc ?? outcomeCoin(outcome, "YES");
  const noCoin = nc ?? outcomeCoin(outcome, "NO");

  const [side, setSide] = useState<"YES" | "NO" | null>(null);
  const [yesAsk, setYesAsk] = useState<number | null>(null);
  const [noAsk, setNoAsk] = useState<number | null>(null);
  const [yesBid, setYesBid] = useState<number | null>(null);
  const [noBid, setNoBid] = useState<number | null>(null);
  const [usdhBalance, setUsdhBalance] = useState<number | null>(null);
  const { yes: yesHeld, no: noHeld, refresh } = useOutcomeHoldings(outcome);
  const { address } = useHlAgent();

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [y, n] = await Promise.all([
          fetchL2Book(yesCoin),
          fetchL2Book(noCoin),
        ]);
        if (!alive) return;
        setYesAsk(bookBestAsk(y));
        setNoAsk(bookBestAsk(n));
        setYesBid(bookBestBid(y));
        setNoBid(bookBestBid(n));
      } catch {}
    }
    load();
    const t = setInterval(load, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [yesCoin, noCoin]);

  // Outcome trades settle in USDH (HL HIP-4). Surface USDH balance prominently
  // so users know what currency they need.
  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        const r = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "spotClearinghouseState",
            user: (address as string).toLowerCase(),
          }),
        });
        const data = await r.json();
        if (!alive) return;
        const usdh = data.balances?.find(
          (b: { coin: string; total: string }) => b.coin === "USDH",
        );
        setUsdhBalance(usdh ? Number(usdh.total) : 0);
      } catch {}
    }
    load();
    const t = setInterval(load, 8000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  const hasHoldings = yesHeld > 0 || noHeld > 0;

  return (
    <div className="space-y-4">
      {questionTitle && (
        <h2 className="text-2xl md:text-3xl font-semibold leading-snug max-w-2xl">
          {questionTitle}
        </h2>
      )}

      {(hasHoldings || address) && (
        <div className="rounded-md border border-border bg-card/40 px-4 py-2.5 flex items-center justify-between gap-4 text-xs flex-wrap">
          <div className="flex items-center gap-4">
            {hasHoldings && (
              <>
                <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Your holdings
                </span>
                {yesHeld > 0 && (
                  <span className="font-mono">
                    <span className="text-[var(--mint)] font-semibold">{yesHeld.toFixed(2)}</span>{" "}
                    <span className="text-muted-foreground">YES</span>
                  </span>
                )}
                {noHeld > 0 && (
                  <span className="font-mono">
                    <span className="text-[var(--crimson)] font-semibold">{noHeld.toFixed(2)}</span>{" "}
                    <span className="text-muted-foreground">NO</span>
                  </span>
                )}
              </>
            )}
          </div>
          {address && (
            <span className="font-mono text-[11px]">
              <span className="text-muted-foreground">Spend with </span>
              <span className="text-[var(--mint)] font-semibold">
                ${(usdhBalance ?? 0).toFixed(2)} USDH
              </span>
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Tile
          label={yesLabel}
          price={yesAsk}
          variant="mint"
          active={side === "YES"}
          onClick={() => setSide(side === "YES" ? null : "YES")}
        />
        <Tile
          label={noLabel}
          price={noAsk}
          variant="crimson"
          active={side === "NO"}
          onClick={() => setSide(side === "NO" ? null : "NO")}
        />
      </div>

      {side && (
        <TradeFlowPanel
          outcome={outcome}
          side={side}
          sideLabel={side === "YES" ? yesLabel : noLabel}
          coin={side === "YES" ? yesCoin : noCoin}
          ask={side === "YES" ? yesAsk : noAsk}
          bid={side === "YES" ? yesBid : noBid}
          held={side === "YES" ? yesHeld : noHeld}
          usdhBalance={usdhBalance}
          onClose={() => setSide(null)}
          onFilled={refresh}
        />
      )}
    </div>
  );
}

function Tile({
  label,
  price,
  variant,
  active,
  onClick,
}: {
  label: string;
  price: number | null;
  variant: "mint" | "crimson";
  active: boolean;
  onClick: () => void;
}) {
  const accent =
    variant === "mint"
      ? active
        ? "border-[var(--mint)] bg-[var(--mint)]/15 shadow-[0_0_24px_rgba(0,255,163,0.25)]"
        : "border-[var(--mint)]/30 bg-[var(--mint)]/5 hover:border-[var(--mint)]/60"
      : active
        ? "border-[var(--crimson)] bg-[var(--crimson)]/15 shadow-[0_0_24px_rgba(255,59,59,0.25)]"
        : "border-[var(--crimson)]/30 bg-[var(--crimson)]/5 hover:border-[var(--crimson)]/60";
  const text = variant === "mint" ? "text-[var(--mint)]" : "text-[var(--crimson)]";
  const pct = price !== null ? Math.round(price * 100) : null;
  return (
    <button
      onClick={onClick}
      className={`group rounded-xl border ${accent} p-5 transition-all text-left flex flex-col gap-1`}
    >
      <div className={`text-[11px] uppercase tracking-[0.25em] ${text} font-semibold`}>
        {label}
      </div>
      <div className={`font-mono text-4xl md:text-5xl font-semibold ${text} tabular-nums leading-tight`}>
        {pct === null ? "—" : `${pct}¢`}
      </div>
      <div className="text-[10px] text-muted-foreground">
        {pct === null ? "loading…" : `${pct}% probability`}
      </div>
    </button>
  );
}

type Direction = "buy" | "sell";

function TradeFlowPanel({
  outcome,
  side,
  sideLabel,
  coin,
  ask,
  bid,
  held,
  usdhBalance,
  onClose,
  onFilled,
}: {
  outcome: number;
  side: "YES" | "NO";
  // Display label — same internal "YES"/"NO" enum but UI string can be
  // custom per sideSpecs (e.g. PSG/Arsenal for UCL outcome 110).
  sideLabel: string;
  coin: string;
  ask: number | null;
  bid: number | null;
  held: number;
  usdhBalance: number | null;
  onClose: () => void;
  onFilled: () => void;
}) {
  const { isConnected, agent, address, approve } = useHlAgent();
  const { approved: feeApproved, approveFee } = useBuilderFee();
  const { getSigningKey } = useAgentPin();
  const limits = useSafetyLimits(address);
  const [dir, setDir] = useState<Direction>("buy");
  const [shares, setShares] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<null | "agent" | "fee" | "swap" | "order">(null);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  const canSell = held > 0;
  const refPrice = dir === "buy" ? ask : bid;
  const sharesNum = parseDecimal(shares) || 0;
  const subtotal = refPrice !== null ? sharesNum * refPrice : null;

  // HL minimum notional is $10 USDH per order
  const MIN_NOTIONAL = 10;
  const minShares = refPrice && refPrice > 0 ? Math.ceil(MIN_NOTIONAL / refPrice) : 0;
  const belowMin = subtotal !== null && subtotal < MIN_NOTIONAL;

  // Auto-prefill shares to $10-equivalent when refPrice first arrives
  useEffect(() => {
    if (touched) return;
    if (!refPrice || refPrice <= 0) return;
    const defaultShares = Math.ceil(MIN_NOTIONAL / refPrice);
    if (defaultShares > 0) setShares(String(defaultShares));
  }, [refPrice, touched]);

  // Safety breakdown — only applies to BUY (sells are risk-reducing)
  const breakdown =
    dir === "buy" && subtotal !== null && refPrice !== null
      ? computeBreakdown(subtotal, refPrice, side)
      : null;
  // Heuristic slippage: 5 bps per $100 trade
  const slippageBps = breakdown
    ? Math.min(500, Math.floor((subtotal! / 100) * 5))
    : 0;
  const tierError =
    dir === "buy" && breakdown
      ? validateTrade(breakdown.totalCost, slippageBps, limits)
      : null;
  const minError = belowMin
    ? `Min order $${MIN_NOTIONAL} on Hyperliquid. Need ≥ ${minShares} shares @ ${refPrice ? (refPrice * 100).toFixed(1) : "—"}¢.`
    : null;

  async function submit() {
    setSubmitting(true);
    setResult(null);
    try {
      if (!address) throw new Error("Login first");
      if (!sharesNum || sharesNum <= 0) throw new Error("Enter shares > 0");
      if (dir === "sell" && sharesNum > held) {
        throw new Error(`You hold ${held.toFixed(2)} ${side}. Reduce size.`);
      }
      if (tierError) throw new Error(tierError);
      if (minError) throw new Error(minError);
      // Lazy auto-approve sequence
      let activeAgent = agent;
      if (!activeAgent?.approved) {
        setStage("agent");
        await approve();
        const fresh = getAgent(address as string);
        if (!fresh?.approved) throw new Error("Agent approval rejected");
        activeAgent = fresh;
      }
      if (!feeApproved) {
        setStage("fee");
        await approveFee();
      }
      const signingKey = await getSigningKey(address as string);

      // Auto-swap USDC→USDH inline. Outcome trades settle in USDH; if the
      // user has USDC but not enough USDH, we run the swap first so the
      // BUY is one click instead of routing them to /portfolio?tab=swap.
      if (dir === "buy" && subtotal !== null && usdhBalance !== null) {
        const shortfall = subtotal - usdhBalance;
        if (shortfall > 0.01) {
          setStage("swap");
          // Add a small buffer (0.5%) to cover swap slippage + outcome buy
          // slippage so the subsequent BUY doesn't fail by a cent.
          const needed = Number((shortfall * 1.005).toFixed(2));
          const swap = await buyUsdhWithUsdc({
            privateKey: signingKey,
            accountAddress: address as string,
            targetUsdh: needed,
          });
          if (!swap.ok) {
            throw new Error(`Swap USDC→USDH failed: ${swap.error}`);
          }
          // Tiny pause for HL clearinghouse to reflect the spot fill in
          // the user's USDH balance before we route the outcome order.
          await new Promise((r) => setTimeout(r, 800));
        }
      }

      setStage("order");
      const r = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privateKey: signingKey,
          accountAddress: address,
          asset: outcomeAssetId(outcome, side),
          isBuy: dir === "buy",
          size: sharesNum,
          limitPx: null,
        }),
      });
      const data = await r.json();
      if (r.ok) {
        const status = data.result?.response?.data?.statuses?.[0];
        const oid = status?.resting?.oid ?? status?.filled?.oid;
        setResult({
          kind: "ok",
          msg: oid ? `✓ ${dir === "buy" ? "Bought" : "Sold"} at market (oid ${oid})` : "✓ Submitted",
        });
        if (address) incrementTradeCount(address as string);
        onFilled();
      } else {
        setResult({ kind: "err", msg: data.error || "Order failed" });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  }

  const isYes = side === "YES";
  const accent = isYes ? "var(--mint)" : "var(--crimson)";

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">
          <span style={{ color: accent }} className="font-mono">{sideLabel}</span>
        </div>
        <button
          onClick={onClose}
          className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground"
        >
          Cancel
        </button>
      </div>

      {/* Buy/Sell direction */}
      <div className="grid grid-cols-2 gap-1 rounded-md border border-border p-1">
        <DirBtn
          active={dir === "buy"}
          variant={isYes ? "mint" : "crimson"}
          onClick={() => setDir("buy")}
        >
          Buy
        </DirBtn>
        <DirBtn
          active={dir === "sell"}
          variant={isYes ? "mint" : "crimson"}
          disabled={!canSell}
          onClick={() => canSell && setDir("sell")}
        >
          Sell {canSell ? `· ${held.toFixed(2)}` : ""}
        </DirBtn>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <span>Shares</span>
          <span>
            {dir === "buy" ? "Best ask" : "Best bid"}{" "}
            {refPrice !== null ? `${(refPrice * 100).toFixed(1)}¢` : "—"}
          </span>
        </div>
        <Input
          inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
          value={shares}
          onChange={(e) => {
            setTouched(true);
            setShares(e.target.value);
          }}
          className="font-mono text-2xl text-center h-14 bg-background border-border"
        />
        <div className="flex gap-1.5">
          {dir === "sell" && canSell ? (
            <>
              {[0.25, 0.5, 0.75, 1].map((frac) => (
                <button
                  key={frac}
                  onClick={() => { setTouched(true); setShares((held * frac).toFixed(2)); }}
                  className="flex-1 rounded border border-border bg-background py-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:border-foreground/30 transition"
                >
                  {frac === 1 ? "Max" : `${frac * 100}%`}
                </button>
              ))}
            </>
          ) : (
            <>
              {[10, 25, 50, 100, 250].map((usd) => {
                const sharesForUsd = refPrice && refPrice > 0 ? Math.ceil(usd / refPrice) : 0;
                return (
                  <button
                    key={usd}
                    onClick={() => { if (sharesForUsd) { setTouched(true); setShares(String(sharesForUsd)); } }}
                    disabled={!sharesForUsd}
                    className="flex-1 rounded border border-border bg-background py-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:border-foreground/30 transition disabled:opacity-30"
                  >
                    ${usd}
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>

      <div className="rounded-md border border-border bg-background/50 p-3 space-y-1.5 text-xs font-mono">
        {dir === "buy" && breakdown ? (
          <>
            <Row k="Cost (USDH)" v={fmt(subtotal)} />
            <Row k="Total" v={fmt(breakdown.totalCost)} highlight />
            <Row
              k="USDH balance"
              v={`$${(usdhBalance ?? 0).toFixed(2)}`}
            />
            <div className="border-t border-border my-1" />
            <Row
              k={`Max win if ${side} ✓`}
              v={`+${fmt(breakdown.netProfit)}`}
              accent={isYes ? "mint" : "crimson"}
            />
            <Row
              k={`Max loss if ${side} ✗`}
              v={`−${fmt(breakdown.maxLoss)}`}
            />
          </>
        ) : dir === "buy" ? (
          <Row k="You pay (USDH)" v={fmt(subtotal)} highlight />
        ) : (
          <>
            <Row k="You receive (USDH)" v={fmt(subtotal)} highlight />
            <Row k={`Sell ${sharesNum.toFixed(2)} of ${held.toFixed(2)} held`} v="" />
          </>
        )}
      </div>

      {dir === "buy" && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground px-0.5">
          <span className="inline-flex items-center gap-1.5">
            <Shield className="size-3" />
            <span>
              {limits.level === "rookie" && "Rookie"}
              {limits.level === "veteran" && "Veteran"}
              {limits.level === "pro" && "Pro"} · max ${limits.maxTradeUsd}/trade
            </span>
          </span>
          <span>
            slippage est {(slippageBps / 100).toFixed(2)}% · cap{" "}
            {(limits.slippageCapBps / 100).toFixed(1)}%
          </span>
        </div>
      )}

      {tierError && (
        <div className="flex items-start gap-2 p-2.5 rounded-md bg-[var(--crimson)]/10 border border-[var(--crimson)]/30 text-[11px] text-[var(--crimson)]">
          <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
          <span>{tierError}</span>
        </div>
      )}

      {/* Outcome trades settle in USDH. The BUY flow now auto-swaps the
          shortfall from USDC inline — show a soft hint so the user knows
          why their click takes 2 round-trips instead of 1. */}
      {dir === "buy" &&
        subtotal !== null &&
        usdhBalance !== null &&
        subtotal > usdhBalance && (
          <div className="p-2.5 rounded-md bg-[var(--mint)]/10 border border-[var(--mint)]/30 text-[11px] text-foreground">
            Will auto-swap{" "}
            <span className="font-semibold text-[var(--mint)]">
              ${(subtotal - usdhBalance).toFixed(2)}
            </span>{" "}
            of your USDC into USDH before placing this order — one click,
            no detour to the Swap tab.
          </div>
        )}

      {minError && (
        <div className="flex items-start justify-between gap-2 p-2.5 rounded-md bg-[var(--crimson)]/10 border border-[var(--crimson)]/30 text-[11px] text-[var(--crimson)]">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="size-3.5 shrink-0" />
            <span>{minError}</span>
          </span>
          {minShares > 0 && (
            <button
              type="button"
              onClick={() => { setTouched(true); setShares(String(minShares)); }}
              className="shrink-0 underline hover:no-underline font-semibold whitespace-nowrap"
            >
              Use {minShares}
            </button>
          )}
        </div>
      )}

      <button
        className={
          isYes
            ? "btn-mint w-full rounded-md py-3.5 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
            : "btn-crimson w-full rounded-md py-3.5 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
        }
        disabled={submitting || !isConnected || !sharesNum || !!tierError || !!minError}
        onClick={submit}
      >
        {submitting
          ? stage === "agent"
            ? "Approving agent…"
            : stage === "fee"
              ? "Signing to Getlyfe…"
              : stage === "swap"
                ? "Swapping USDC → USDH…"
                : stage === "order"
                  ? "Placing order…"
                  : "Submitting…"
          : !isConnected
            ? "Login to trade"
            : `${dir === "buy" ? "BUY" : "SELL"} ${sharesNum} ${side}${
                subtotal !== null ? ` ${dir === "buy" ? "for" : "→"} ${fmt(subtotal)}` : ""
              }`}
      </button>

      {result && (
        <div
          className={`text-xs font-mono break-all p-2 rounded ${
            result.kind === "ok"
              ? "text-[var(--mint)] bg-[var(--mint)]/10"
              : "text-[var(--crimson)] bg-[var(--crimson)]/10"
          }`}
        >
          {result.msg}
        </div>
      )}

      <div className="text-[10px] text-muted-foreground/70">
        Currency USDH · coin <span className="font-mono">{coin}</span> · market order
      </div>

      <BookTeaser coin={coin} side={side} />
    </div>
  );
}

function BookTeaser({ coin, side }: { coin: string; side: "YES" | "NO" }) {
  const [open, setOpen] = useState(false);
  const [bids, setBids] = useState<Array<{ px: string; sz: string }>>([]);
  const [asks, setAsks] = useState<Array<{ px: string; sz: string }>>([]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    async function load() {
      try {
        const b = await fetchL2Book(coin, 3);
        if (!alive) return;
        setBids((b.levels[0] ?? []).slice(0, 3));
        setAsks((b.levels[1] ?? []).slice(0, 3));
      } catch {}
    }
    load();
    const t = setInterval(load, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [coin, open]);

  const accent = side === "YES" ? "var(--mint)" : "var(--crimson)";

  return (
    <div className="rounded-md border border-border/60 bg-background/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground"
      >
        <span>Order book · {side}</span>
        <span className="font-mono">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="px-3 pb-3 grid grid-cols-2 gap-2 text-[10px] font-mono">
          <div className="space-y-0.5">
            <div className="text-muted-foreground/60 mb-1">Asks ↑</div>
            {asks.length === 0 && <div className="text-muted-foreground/50">—</div>}
            {asks.slice().reverse().map((l, i) => (
              <div key={`a${i}`} className="flex justify-between">
                <span style={{ color: "var(--crimson)" }}>
                  {(Number(l.px) * 100).toFixed(1)}¢
                </span>
                <span className="text-muted-foreground/70">{l.sz}</span>
              </div>
            ))}
          </div>
          <div className="space-y-0.5">
            <div className="text-muted-foreground/60 mb-1">Bids ↓</div>
            {bids.length === 0 && <div className="text-muted-foreground/50">—</div>}
            {bids.map((l, i) => (
              <div key={`b${i}`} className="flex justify-between">
                <span style={{ color: accent }}>{(Number(l.px) * 100).toFixed(1)}¢</span>
                <span className="text-muted-foreground/70">{l.sz}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function DirBtn({
  active,
  variant,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  variant: "mint" | "crimson";
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const activeCls =
    variant === "mint"
      ? "bg-[var(--mint)]/20 text-[var(--mint)]"
      : "bg-[var(--crimson)]/20 text-[var(--crimson)]";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded py-1.5 text-[11px] uppercase tracking-[0.2em] font-semibold transition disabled:opacity-30 disabled:cursor-not-allowed ${
        active ? activeCls : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Row({
  k,
  v,
  highlight,
  accent,
  dim,
}: {
  k: string;
  v: string;
  highlight?: boolean;
  accent?: "mint" | "crimson";
  dim?: boolean;
}) {
  const cls =
    accent === "mint"
      ? "text-[var(--mint)]"
      : accent === "crimson"
        ? "text-[var(--crimson)]"
        : highlight
          ? "text-foreground font-semibold"
          : dim
            ? "text-muted-foreground/70"
            : "text-foreground/80";
  return (
    <div className="flex justify-between">
      <span className={dim ? "text-muted-foreground/70" : "text-muted-foreground"}>{k}</span>
      <span className={cls}>{v}</span>
    </div>
  );
}

function fmt(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
