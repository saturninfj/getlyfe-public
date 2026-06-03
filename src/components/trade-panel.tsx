"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useHlAgent, useBuilderFee } from "@/lib/use-hl-agent";
import { getAgent } from "@/lib/hl-agent";
import { parseDecimal } from "@/lib/format";
import { useAgentPin } from "@/components/agent-pin-context";
import { useOutcomeHoldings } from "@/lib/use-outcome-holdings";
import {
  outcomeAssetId,
  fetchL2Book,
  bookBestAsk,
  bookBestBid,
} from "@/lib/hl-api";
import { OutcomeLitePanel } from "@/components/outcome-lite-panel";
import { useTheme } from "@/components/theme-provider";

type OrderType = "market" | "limit" | "stop" | "take_profit";
type Direction = "buy" | "sell";

export function TradePanel({
  outcome,
  yesCoin,
  noCoin,
  yesLabel = "YES",
  noLabel = "NO",
}: {
  outcome: number;
  yesCoin: string;
  noCoin: string;
  // Display labels — defaults to YES/NO, overridable per outcome.sideSpecs
  // (e.g. UCL Winner outcome 110 ships PSG/Arsenal). Internal side
  // identifier stays "YES"/"NO" for HL coin + L2 lookups.
  yesLabel?: string;
  noLabel?: string;
}) {
  // Mode comes from the global theme — set via the header toggle.
  const { mode } = useTheme();
  const [side, setSide] = useState<"YES" | "NO">("YES");
  const [bestAsk, setBestAsk] = useState<number | null>(null);
  const [bestBid, setBestBid] = useState<number | null>(null);
  const proCoin = side === "YES" ? yesCoin : noCoin;

  useEffect(() => {
    if (mode !== "pro") return;
    let alive = true;
    async function load() {
      try {
        const b = await fetchL2Book(proCoin);
        if (!alive) return;
        setBestAsk(bookBestAsk(b));
        setBestBid(bookBestBid(b));
      } catch {}
    }
    load();
    const t = setInterval(load, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [proCoin, mode]);

  return (
    <div className="space-y-3">
      <h3 className="text-base font-semibold">Place order</h3>

      {mode === "lite" ? (
        <OutcomeLitePanel
          outcome={outcome}
          yesCoin={yesCoin}
          noCoin={noCoin}
          yesLabel={yesLabel}
          noLabel={noLabel}
        />
      ) : (
        <div className="term-card rounded-md p-5 space-y-5">
          <div className="grid grid-cols-2 gap-2">
            <SideButton active={side === "YES"} variant="mint" onClick={() => setSide("YES")}>
              {yesLabel}
            </SideButton>
            <SideButton active={side === "NO"} variant="crimson" onClick={() => setSide("NO")}>
              {noLabel}
            </SideButton>
          </div>
          <ProMode
            outcome={outcome}
            side={side}
            coin={proCoin}
            bestAsk={bestAsk}
            bestBid={bestBid}
          />
        </div>
      )}
    </div>
  );
}

function ProMode({
  outcome,
  side,
  coin,
  bestAsk,
  bestBid,
}: {
  outcome: number;
  side: "YES" | "NO";
  coin: string;
  bestAsk: number | null;
  bestBid: number | null;
}) {
  const { isConnected, agent, address, approve } = useHlAgent();
  const { getSigningKey } = useAgentPin();
  const { approved: feeApproved, approveFee } = useBuilderFee();
  const [stage, setStage] = useState<null | "agent" | "fee" | "order">(null);
  const { yes: yesHeld, no: noHeld, refresh } = useOutcomeHoldings(outcome);
  const held = side === "YES" ? yesHeld : noHeld;
  const [dir, setDir] = useState<Direction>("buy");
  const [orderType, setOrderType] = useState<OrderType>("limit");
  const [shares, setShares] = useState("10");
  const [price, setPrice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  const sharesNum = parseDecimal(shares) || 0;
  const refPx = dir === "buy" ? bestAsk : bestBid;
  const priceNum = parseDecimal(price) || (orderType === "market" ? refPx ?? 0 : 0);
  const estValue = priceNum > 0 ? sharesNum * priceNum : 0;
  const canSell = held > 0;

  // Auto-fill limit price from book when switching direction or initial load
  useEffect(() => {
    if (orderType === "limit") {
      const target = dir === "buy" ? bestAsk : bestBid;
      if (target !== null) setPrice(target.toString());
    }
  }, [orderType, dir, bestAsk, bestBid]);

  // If switching to sell with no balance, force back to buy
  useEffect(() => {
    if (dir === "sell" && !canSell) setDir("buy");
  }, [dir, canSell]);

  async function submit() {
    setSubmitting(true);
    setResult(null);
    try {
      if (!address) throw new Error("Login first");
      if (!sharesNum || sharesNum <= 0) throw new Error("Size must be > 0");
      if (dir === "sell" && sharesNum > held) {
        throw new Error(`You hold ${held.toFixed(2)} ${side}. Reduce size.`);
      }
      let limitPx: number | null = null;
      if (orderType === "market") limitPx = null;
      else if (orderType === "limit") {
        if (!priceNum || priceNum <= 0 || priceNum >= 1) throw new Error("Limit price must be 0–1");
        limitPx = priceNum;
      } else throw new Error(`${orderType.replace("_", " ")} orders coming in Phase B.`);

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
      setStage("order");

      const postOrder = async (key: string) => {
        const r = await fetch("/api/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            privateKey: key,
            accountAddress: address,
            asset: outcomeAssetId(outcome, side),
            isBuy: dir === "buy",
            size: sharesNum,
            limitPx,
          }),
        });
        const d = await r.json().catch(() => ({}));
        return { ok: r.ok, status: r.status, data: d };
      };

      let signingKey = await getSigningKey(address as string);
      let res = await postOrder(signingKey);

      // Stale-agent detection: local localStorage says we have an agent,
      // but HL doesn't recognize it (expired, overwritten on another
      // device, or never approved against this account). Auto-trigger a
      // fresh approveAgent + retry once. Mirrors positions-panel.tsx.
      if (
        !res.ok &&
        res.status === 403 &&
        typeof res.data?.error === "string" &&
        res.data.error.toLowerCase().includes("agent not authorized")
      ) {
        setStage("agent");
        try {
          await approve();
        } catch (e) {
          throw new Error("Re-auth gagal: " + (e as Error).message);
        }
        // Let HL's extraAgents index settle after the approve tx.
        await new Promise((r) => setTimeout(r, 1500));
        signingKey = await getSigningKey(address as string);
        setStage("order");
        res = await postOrder(signingKey);
      }

      if (res.ok) {
        const status = res.data.result?.response?.data?.statuses?.[0];
        const oid = status?.resting?.oid ?? status?.filled?.oid;
        setResult({ kind: "ok", msg: oid ? `✓ Order placed (oid ${oid})` : "✓ Submitted" });
        refresh();
      } else {
        setResult({ kind: "err", msg: res.data?.error || "Order failed" });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  }

  const accentClass = side === "YES" ? "btn-mint" : "btn-crimson";

  return (
    <>
      {/* Buy/Sell direction */}
      <div className="grid grid-cols-2 gap-1 rounded-md border border-border p-1">
        <DirBtn
          active={dir === "buy"}
          variant={side === "YES" ? "mint" : "crimson"}
          onClick={() => setDir("buy")}
        >
          Buy
        </DirBtn>
        <DirBtn
          active={dir === "sell"}
          variant={side === "YES" ? "mint" : "crimson"}
          disabled={!canSell}
          onClick={() => canSell && setDir("sell")}
        >
          Sell {canSell ? `· ${held.toFixed(2)}` : ""}
        </DirBtn>
      </div>

      <div className="space-y-2">
        <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Order type
        </Label>
        <Select value={orderType} onValueChange={(v) => setOrderType(v as OrderType)}>
          <SelectTrigger className="bg-background/50 border-[var(--mint)]/20 h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="market">Market</SelectItem>
            <SelectItem value="limit">Limit</SelectItem>
            <SelectItem value="stop">Stop loss (soon)</SelectItem>
            <SelectItem value="take_profit">Take profit (soon)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
        <div className="rounded bg-[var(--mint)]/5 border border-[var(--mint)]/15 px-2 py-1.5">
          <div className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Best bid</div>
          <div className="text-[var(--mint)]">
            {bestBid !== null ? `${(bestBid * 100).toFixed(1)}¢` : "—"}
          </div>
        </div>
        <div className="rounded bg-[var(--crimson)]/5 border border-[var(--crimson)]/15 px-2 py-1.5">
          <div className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">Best ask</div>
          <div className="text-[var(--crimson)]">
            {bestAsk !== null ? `${(bestAsk * 100).toFixed(1)}¢` : "—"}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-baseline">
          <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Size · shares
          </Label>
          {canSell && (
            <span className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
              held: <span className="font-mono text-foreground">{held.toFixed(2)}</span>
            </span>
          )}
        </div>
        <Input
          inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
          value={shares}
          onChange={(e) => setShares(e.target.value)}
          className="font-mono bg-background/50 border-[var(--mint)]/20"
        />
        {dir === "sell" && canSell && (
          <div className="flex gap-1.5">
            {[0.25, 0.5, 0.75, 1].map((frac) => (
              <button
                key={frac}
                onClick={() => setShares((held * frac).toFixed(2))}
                className="flex-1 rounded border border-border bg-background py-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:border-foreground/30 transition"
              >
                {frac === 1 ? "Max" : `${frac * 100}%`}
              </button>
            ))}
          </div>
        )}
      </div>

      {orderType === "limit" && (
        <div className="space-y-2">
          <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Limit price · 0–1
          </Label>
          <Input
            inputMode="decimal"
            pattern="[0-9]*[.,]?[0-9]*"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={refPx?.toString() ?? "0.50"}
            className="font-mono bg-background/50 border-[var(--mint)]/20"
          />
        </div>
      )}

      <div className="rounded-lg bg-[var(--mint)]/5 border border-[var(--mint)]/15 p-3 text-xs space-y-1.5 font-mono">
        <Row
          label={dir === "buy" ? "Estimated cost" : "You receive"}
          value={estValue > 0 ? fmtUsdc(estValue) : "—"}
          highlight
        />
        {dir === "buy" && <Row label="Max payout (win)" value={fmtUsdc(sharesNum)} />}
      </div>


      <button
        className={`${accentClass} w-full rounded-md py-3 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed`}
        disabled={submitting || !isConnected}
        onClick={submit}
      >
        {submitting
          ? stage === "agent"
            ? "Approving agent…"
            : stage === "fee"
              ? "Signing to Getlyfe…"
              : stage === "order"
                ? "Placing order…"
                : "Submitting…"
          : !isConnected
            ? "Login to trade"
            : `${orderType.toUpperCase()} ${dir.toUpperCase()} ${side}`}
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

      <p className="text-[10px] text-muted-foreground/70 leading-relaxed">
        Coin <span className="font-mono">{coin}</span> · USDH collateral.
      </p>
    </>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between items-baseline">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-mono ${highlight ? "text-foreground font-semibold" : "text-foreground/80"}`}>
        {value}
      </span>
    </div>
  );
}

function SideButton({
  active,
  variant,
  onClick,
  children,
}: {
  active: boolean;
  variant: "mint" | "crimson";
  onClick: () => void;
  children: React.ReactNode;
}) {
  const base = "rounded-md py-2.5 text-xs uppercase tracking-[0.2em] font-semibold transition-all";
  if (variant === "mint") {
    return (
      <button
        onClick={onClick}
        className={`${base} ${
          active
            ? "bg-[var(--mint)]/20 text-[var(--mint)] border border-[var(--mint)]/50"
            : "bg-background/40 text-muted-foreground border border-border hover:border-[var(--mint)]/30"
        }`}
      >
        {children}
      </button>
    );
  }
  return (
    <button
      onClick={onClick}
      className={`${base} ${
        active
          ? "bg-[var(--crimson)]/20 text-[var(--crimson)] border border-[var(--crimson)]/50"
          : "bg-background/40 text-muted-foreground border border-border hover:border-[var(--crimson)]/30"
      }`}
    >
      {children}
    </button>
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

function fmtUsdc(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
