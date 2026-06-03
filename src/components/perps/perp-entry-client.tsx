"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Numpad } from "@/components/perps/numpad";
import { AssetLogo } from "@/components/asset-logo";
import { useHlAgent, useBuilderFee, useUserAbstraction } from "@/lib/use-hl-agent";
import { getAgent } from "@/lib/hl-agent";
import { useAgentPin } from "@/components/agent-pin-context";
import { fetchClearinghouseState, fetchSpotState } from "@/lib/hl-api";
import { sellUsdhForUsdc } from "@/lib/swap-usdh";
import { parseAmount } from "@/lib/format";
import { OrderError } from "@/components/perps/order-error";

const FEE_RATE = 0.0002;
const HL_TAKER_FEE = 0.00045; // 0.045% taker fee on HL — surfaces as combined fee

/** Mobile-shell amount entry screen. Phantom-style.
 *  - Big centered amount
 *  - Leverage row collapsible
 *  - Auto Close toggle (simplified TP/SL)
 *  - 25/50/Max preset buttons
 *  - On-screen numpad
 *  - Big Open Long/Short CTA at bottom */
export function PerpEntryClient({
  fullName,
  symbol,
  isBuilder,
  maxLeverage,
  szDecimals,
  onlyIsolated = false,
  markPx,
  side,
}: {
  fullName: string;
  symbol: string;
  isBuilder: boolean;
  maxLeverage: number;
  szDecimals: number;
  onlyIsolated?: boolean;
  markPx: number;
  side: "long" | "short";
}) {
  const router = useRouter();
  const { isConnected, agent, address, approve } = useHlAgent();
  const { approved: feeApproved, approveFee } = useBuilderFee();
  const { isUnified, setAbstraction } = useUserAbstraction();
  const { getSigningKey } = useAgentPin();

  const [amountStr, setAmountStr] = useState("0");
  const [leverage, setLeverage] = useState<number>(Math.min(2, maxLeverage));
  const [autoClose, setAutoClose] = useState(false);
  const [showLeverage, setShowLeverage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<null | "agent" | "fee" | "unified" | "swap" | "order">(null);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string; needsDexAbstraction?: boolean } | null>(null);
  const [perpWithdrawable, setPerpWithdrawable] = useState<number | null>(null);
  const [spotUsdc, setSpotUsdc] = useState<number | null>(null);
  const [accountValue, setAccountValue] = useState<number | null>(null);
  const [usdhBalance, setUsdhBalance] = useState<number | null>(null);

  // Pull available margin. Under Unified Account, HL's accountValue is the
  // canonical USDC margin pool — withdrawable + reserved + unrealizedPnl
  // already merged. USDH lives on spot side as a separate token; we surface
  // it here so the perp open flow can auto-swap USDH → USDC when the user
  // is USDH-heavy but USDC-light (GIP-010).
  //
  // When Unified Account is NOT enabled (or hasn't merged spot USDC yet),
  // the user's USDC sits on spot side with 0 perp withdrawable — Lite mode
  // form would show $0 even though they have funds. We fetch spot USDC
  // separately and treat (perp + spot USDC) as the unified available; the
  // submit flow auto-transfers spot → perp on the fly if needed.
  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        const [ch, spot] = await Promise.all([
          fetchClearinghouseState(address!),
          fetchSpotState(address!).catch(() => null),
        ]);
        if (!alive) return;
        const wd = Number((ch as { withdrawable?: string }).withdrawable ?? "0");
        const av = Number(
          (ch as { marginSummary?: { accountValue?: string } }).marginSummary
            ?.accountValue ?? "0",
        );
        const usdcSpot =
          Number(
            spot?.balances?.find((b) => b.coin === "USDC")?.total ?? "0",
          ) || 0;
        const usdh =
          Number(
            spot?.balances?.find((b) => b.coin === "USDH")?.total ?? "0",
          ) || 0;
        setPerpWithdrawable(Number.isFinite(wd) ? wd : 0);
        setSpotUsdc(usdcSpot);
        setAccountValue(Number.isFinite(av) ? av : 0);
        setUsdhBalance(usdh);
      } catch {}
    }
    load();
    const t = setInterval(load, 10_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  // Unified "available" = perp withdrawable + spot USDC. Form treats this as
  // single number; submit flow class-transfers as needed.
  const available =
    perpWithdrawable === null && spotUsdc === null
      ? null
      : (perpWithdrawable ?? 0) + (spotUsdc ?? 0);

  const amount = Math.max(0, parseAmount(amountStr) || 0);
  // HL enforces $10 min notional + szDecimals precision per asset. Floor the
  // raw size to szDecimals so what we send matches what HL will accept; then
  // the actual notional we surface to the user accounts for the rounding.
  const sizeFactor = useMemo(() => Math.pow(10, szDecimals), [szDecimals]);
  const positionSize = useMemo(() => {
    if (markPx <= 0 || amount <= 0) return 0;
    const raw = amount / markPx;
    return Math.floor(raw * sizeFactor + 1e-9) / sizeFactor;
  }, [amount, markPx, sizeFactor]);
  const actualNotional = positionSize * markPx;
  const margin = leverage > 0 ? actualNotional / leverage : 0;
  const HL_MIN_NOTIONAL = 10;
  // Smallest amount that, after szDecimal flooring, produces ≥ $10 notional.
  // For szDecimals=0 + price $8.51: 1 share = $8.51 (fails), 2 shares = $17.02 (passes).
  const oneStepNotional = (1 / sizeFactor) * markPx;
  const minStepsForFloor = Math.max(
    1,
    Math.ceil(HL_MIN_NOTIONAL / oneStepNotional)
  );
  const minViableNotional = minStepsForFloor * oneStepNotional;
  const belowMin =
    amount > 0 && actualNotional < HL_MIN_NOTIONAL;
  const liqPx = useMemo(() => {
    if (!markPx || !leverage) return null;
    const mmr = maxLeverage > 0 ? 1 / (2 * maxLeverage) : 0.005;
    const buffer = 1 / leverage - mmr;
    return side === "long" ? markPx * (1 - buffer) : markPx * (1 + buffer);
  }, [markPx, leverage, side, maxLeverage]);
  const totalFeeRate = FEE_RATE + HL_TAKER_FEE;

  const insufficient = available !== null && margin > available;
  const canSubmit =
    isConnected &&
    amount > 0 &&
    positionSize > 0 &&
    !submitting &&
    !insufficient &&
    !belowMin;

  function setPercent(pct: number) {
    if (available === null) return;
    const target = available * pct * leverage; // notional from margin × leverage
    setAmountStr(String(Math.max(0, Math.round(target)))); // whole USD — Lite is integer-only
  }

  async function submit() {
    setSubmitting(true);
    setResult(null);
    try {
      if (!address) throw new Error("Login first");
      if (positionSize <= 0) throw new Error("Enter an amount");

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

      // Auto-swap USDH → USDC if margin pool too thin to cover the open.
      // accountValue is HL's canonical USDC margin pool (Unified). If
      // marginRequired > accountValue and user has USDH on spot, sell
      // exactly enough USDH to bridge the gap (+0.5% buffer for fees +
      // slippage on both legs).
      const marginRequired = leverage > 0 ? amount / leverage : 0;
      if (
        accountValue !== null &&
        usdhBalance !== null &&
        marginRequired > accountValue + 0.01 &&
        usdhBalance > 0.01
      ) {
        const shortfallUsd = marginRequired - accountValue;
        const swapUsdh = Number(
          Math.min(shortfallUsd * 1.005, usdhBalance).toFixed(2),
        );
        if (swapUsdh >= 0.01) {
          setStage("swap");
          const swap = await sellUsdhForUsdc({
            privateKey: signingKey,
            accountAddress: address as string,
            usdhAmount: swapUsdh,
          });
          if (!swap.ok) {
            throw new Error(`Swap USDH→USDC failed: ${swap.error}`);
          }
          // Let HL settle the spot fill into the unified pool before the
          // perp open routes through.
          await new Promise((r) => setTimeout(r, 800));
        }
      }

      // Perp margin short? Strategy:
      //   1. If Unified Account not active → enable it via main wallet sign.
      //      Under Unified, HL routes spot USDC as perp collateral
      //      automatically — no manual class-transfer needed.
      //   2. Trust HL routing — submit the order. accountValue (under
      //      Unified) already includes merged spot. The `withdrawable` field
      //      from clearinghouseState is perp-side-only and stays 0 even
      //      when Unified is active, so checking it post-flip would still
      //      falsely trigger bridge.
      //   3. Agent-signed usdClassTransfer is intentionally NOT attempted
      //      anymore — HL rejects with "Must deposit before performing
      //      actions" for fresh perp accounts (agents can't create state).
      //      User-signed bridge is the right escape, but it requires the
      //      withdraw flow UI which isn't worth blocking the trade for.
      if (
        perpWithdrawable !== null &&
        spotUsdc !== null &&
        marginRequired > perpWithdrawable + 0.01 &&
        spotUsdc > 0.01 &&
        !isUnified
      ) {
        setStage("unified");
        try {
          await setAbstraction("unifiedAccount");
          // Let HL settle the abstraction change before submitting order.
          // 2s is conservative — usually 500ms is enough.
          await new Promise((r) => setTimeout(r, 2000));
        } catch (e) {
          throw new Error(
            `Aktivasi Unified Account gagal: ${(e as Error).message}. ` +
              "Buka app.hyperliquid.xyz → Settings → enable Unified Account manually.",
          );
        }
      }

      setStage("order");
      const r = await fetch("/api/perp-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privateKey: signingKey,
          accountAddress: address,
          coin: fullName,
          isBuilder,
          isBuy: side === "long",
          size: positionSize,
          limitPx: null,
          leverage,
          marginMode: onlyIsolated ? "isolated" : "cross",
          reduceOnly: false,
          notionalUsd: amount,
        }),
      });
      const data = await r.json();
      if (r.ok) {
        setResult({ kind: "ok", msg: "✓ Submitted" });
        // Bounce back to detail after a short pause
        setTimeout(() => router.push(`/perps/${encodeURIComponent(fullName)}`), 900);
      } else {
        setResult({
          kind: "err",
          msg: data.error || "Order failed",
          needsDexAbstraction: data.needsDexAbstraction === true,
        });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  }

  const isLong = side === "long";
  const accent = isLong ? "var(--mint)" : "var(--crimson)";
  const sideLabel = isLong ? "Long" : "Short";

  return (
    <div className="flex flex-col min-h-[100dvh] -mx-4 -my-6 px-4 pt-3 pb-4 bg-background">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <Link
          href={`/perps/${encodeURIComponent(fullName)}`}
          className="inline-flex items-center gap-1.5 text-sm text-foreground/80 hover:text-foreground"
        >
          <ChevronLeft className="size-5" />
        </Link>
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
          Market
        </div>
      </div>

      <div className="flex items-center gap-3">
        <AssetLogo ticker={symbol} isBuilder={isBuilder} size={40} />
        <div className="space-y-0.5">
          <h1 className="text-2xl font-semibold tracking-tight">
            {sideLabel} {symbol}
          </h1>
          <p className="text-xs text-muted-foreground font-mono">
            Price ${fmtPx(markPx)}
          </p>
        </div>
      </div>

      {/* Big amount */}
      <div className="flex-1 flex flex-col items-center justify-center py-6">
        <div className="text-5xl font-bold tabular-nums">
          <span className="text-foreground/50 align-top text-2xl">$</span>
          {amountStr ? Number(amountStr).toLocaleString("en-US") : "0"}
        </div>
        <div className="text-sm text-muted-foreground mt-2">
          {available === null ? "—" : `$${available.toFixed(2)} available`}
        </div>
      </div>

      {/* Leverage row */}
      <button
        type="button"
        onClick={() => setShowLeverage((s) => !s)}
        className="flex items-center justify-between py-3 border-t border-border"
      >
        <div className="text-left">
          <div className="text-sm font-semibold">Leverage</div>
          <div className="text-[11px] text-muted-foreground font-mono">
            Liquidation {liqPx ? `$${fmtPx(liqPx)}` : "—"}
          </div>
        </div>
        <div className="flex items-center gap-1 text-sm font-semibold">
          {leverage}× <ChevronRight className="size-4 text-muted-foreground" />
        </div>
      </button>
      {showLeverage && (
        <div className="pb-3">
          <input
            type="range"
            min={1}
            max={maxLeverage}
            step={1}
            value={leverage}
            onChange={(e) => setLeverage(Number(e.target.value))}
            className="w-full accent-[var(--mint)]"
          />
          <div className="flex justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground font-mono">
            <span>1×</span>
            <span>{Math.floor(maxLeverage / 2)}×</span>
            <span>{maxLeverage}×</span>
          </div>
        </div>
      )}

      {/* Auto close toggle */}
      <div className="flex items-center justify-between py-3 border-t border-border">
        <div>
          <div className="text-sm font-semibold">Auto Close</div>
          <div className="text-[11px] text-muted-foreground">
            Trigger TP/SL automatically (coming soon)
          </div>
        </div>
        <button
          type="button"
          onClick={() => setAutoClose((x) => !x)}
          aria-pressed={autoClose}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            autoClose ? "bg-[var(--mint)]" : "bg-secondary border border-border"
          }`}
        >
          <span
            className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${
              autoClose ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      {/* Preset percent row */}
      <div className="grid grid-cols-3 gap-1.5 mt-2">
        {[
          { label: "25%", pct: 0.25 },
          { label: "50%", pct: 0.5 },
          { label: "Max", pct: 1 },
        ].map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setPercent(p.pct)}
            disabled={available === null || available === 0}
            className="h-10 rounded-xl bg-secondary border border-border text-sm font-semibold text-foreground/85 hover:border-[var(--mint)]/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Numpad */}
      <div className="mt-3">
        <Numpad value={amountStr} onChange={setAmountStr} allowDecimal={false} />
      </div>

      {/* Submit */}
      <button
        type="button"
        onClick={submit}
        disabled={!canSubmit}
        className="mt-3 h-14 rounded-2xl text-base font-semibold tracking-tight transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          backgroundColor: accent,
          color: isLong ? "#050505" : "#ffffff",
        }}
      >
        {!isConnected
          ? "Connect to trade"
          : insufficient
            ? "Insufficient balance"
            : belowMin
              ? `Below $${HL_MIN_NOTIONAL} min`
              : submitting
                ? stage === "agent"
                  ? "Approving agent…"
                  : stage === "fee"
                    ? "Signing to Getlyfe…"
                    : stage === "unified"
                      ? "Enabling Unified Account — sign wallet…"
                      : stage === "swap"
                        ? "Swapping USDH → USDC…"
                        : "Placing order…"
                : `Open ${sideLabel}`}
      </button>

      {belowMin && (
        <button
          type="button"
          onClick={() => setAmountStr(minViableNotional.toFixed(2))}
          className="mt-2 text-[11px] text-[var(--mint)] hover:underline text-center w-full"
        >
          HL minimum is ${HL_MIN_NOTIONAL}. After rounding ({positionSize}{" "}
          {symbol}) your notional would be ${actualNotional.toFixed(2)}. Tap to
          bump to ${minViableNotional.toFixed(2)}.
        </button>
      )}

      {/* Footer */}
      <div className="mt-3 text-[10px] text-center text-muted-foreground">
        <Link href="#" className="underline hover:text-foreground">
          Risk disclosure
        </Link>
      </div>

      {result?.kind === "ok" && (
        <div className="mt-3 text-xs font-mono break-all p-2 rounded-lg text-[var(--mint)] bg-[var(--mint)]/10 border border-[var(--mint)]/30">
          {result.msg}
        </div>
      )}
      {result?.kind === "err" && (
        <div className="mt-3">
          <OrderError msg={result.msg} needsDexAbstraction={result.needsDexAbstraction} />
        </div>
      )}
    </div>
  );
}

function fmtPx(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(3);
  if (n >= 0.01) return n.toFixed(4);
  return n.toFixed(6);
}
