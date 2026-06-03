"use client";

import { useState, useEffect, useMemo } from "react";
import { X, AlertTriangle, Info, CheckCircle2, Loader2, TrendingUp, Shield } from "lucide-react";
import {
  useSafetyLimits,
  validateTrade,
  computeBreakdown,
  setSkipConfirm,
} from "@/lib/safety";
import { fmtMoney } from "@/lib/format";
import { useTheme } from "@/components/theme-provider";

type Side = "YES" | "NO";

export interface PreTradeProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (slippageBps: number) => Promise<void>;
  side: Side;
  marketTitle: string;
  pricePerShare: number; // current best ask
  account: string | null | undefined;
  defaultCostUsd?: number;
}

export function PreTradeModal({
  open,
  onClose,
  onConfirm,
  side,
  marketTitle,
  pricePerShare,
  account,
  defaultCostUsd = 10,
}: PreTradeProps) {
  const limits = useSafetyLimits(account);
  const { mode } = useTheme();
  const isPro = mode === "pro";

  const [costInput, setCostInput] = useState(String(defaultCostUsd));
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skipNext, setSkipNext] = useState(false);

  useEffect(() => {
    if (open) {
      setCostInput(String(defaultCostUsd));
      setError(null);
      setSkipNext(false);
    }
  }, [open, defaultCostUsd]);

  const cost = Math.max(0, parseFloat(costInput) || 0);
  const breakdown = useMemo(() => {
    if (cost === 0 || !pricePerShare) return null;
    return computeBreakdown(cost, pricePerShare, side);
  }, [cost, pricePerShare, side]);

  // Slippage estimate (approximation — actual depends on order book)
  const slippageBps = useMemo(() => {
    if (!breakdown) return 0;
    // Use a simple heuristic: assume 5 bps per $100 of cost on average book depth
    return Math.min(500, Math.floor((cost / 100) * 5));
  }, [breakdown, cost]);

  const validationError = breakdown
    ? validateTrade(breakdown.totalCost, slippageBps, limits)
    : null;

  const canConfirm = !confirming && breakdown && cost > 0 && !validationError;

  const handleConfirm = async () => {
    if (!canConfirm || !account) return;
    setConfirming(true);
    setError(null);
    try {
      if (skipNext && limits.canSkipConfirm) {
        setSkipConfirm(account, true);
      }
      await onConfirm(slippageBps);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Trade failed");
    } finally {
      setConfirming(false);
    }
  };

  if (!open) return null;

  const isYes = side === "YES";
  const accentColor = isYes ? "var(--mint)" : "var(--crimson)";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md term-card rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top accent bar */}
        <div
          className="h-1 w-full"
          style={{ backgroundColor: accentColor }}
        />

        {/* Header */}
        <div className="flex items-center justify-between p-5 pb-3">
          <div>
            <div
              className="text-[10px] uppercase tracking-[0.25em] font-semibold"
              style={{ color: accentColor }}
            >
              Buy {side}
            </div>
            <div className="text-sm font-medium mt-1 line-clamp-2">
              {marketTitle}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-md hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Amount input */}
        <div className="px-5 space-y-3">
          <label className="block">
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Amount
              </span>
              <span className="text-[10px] text-muted-foreground">
                @ {(pricePerShare * 100).toFixed(0)}¢/share
              </span>
            </div>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-lg">
                $
              </span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                value={costInput}
                onChange={(e) => setCostInput(e.target.value)}
                placeholder="0"
                className="w-full h-14 pl-9 pr-4 rounded-lg bg-[var(--surface-1)] border border-border focus:border-[var(--mint)]/60 outline-none text-2xl font-mono font-semibold"
              />
            </div>
            <div className="flex gap-2 mt-2">
              {[10, 25, 50, 100].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCostInput(String(preset))}
                  className="flex-1 py-1.5 rounded-md text-xs font-mono border border-border hover:border-[var(--mint)]/60 hover:text-[var(--mint)] transition-colors"
                  disabled={preset > limits.maxTradeUsd}
                >
                  ${preset}
                </button>
              ))}
            </div>
          </label>
        </div>

        {/* Breakdown — just shares + total cost. No fee rows.
            Fee math still runs in the background; we just don't display it. */}
        {breakdown && cost > 0 && (
          <div className="mx-5 mt-4 rounded-lg bg-[var(--surface-1)] border border-border divide-y divide-border">
            <Row label="Shares" value={breakdown.shares.toFixed(2)} />
            <Row
              label="Total cost"
              value={fmtMoney(breakdown.totalCost)}
              bold
            />
          </div>
        )}

        {/* Outcomes summary */}
        {breakdown && cost > 0 && (
          <div className="mx-5 mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg border border-[var(--mint)]/30 bg-[var(--mint)]/5 px-3 py-2">
              <div className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                Max win if {side} ✓
              </div>
              <div className="text-[var(--mint)] font-mono font-semibold text-base mt-0.5">
                +{fmtMoney(breakdown.netProfit)}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--crimson)]/25 bg-[var(--crimson)]/5 px-3 py-2">
              <div className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                Max loss if {side} ✗
              </div>
              <div className="text-[var(--crimson)] font-mono font-semibold text-base mt-0.5">
                −{fmtMoney(breakdown.maxLoss)}
              </div>
            </div>
          </div>
        )}

        {/* Limit indicator */}
        <div className="mx-5 mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
          <Shield className="size-3" />
          <span>
            {limits.level === "rookie" && "Rookie tier"}
            {limits.level === "veteran" && "Veteran tier"}
            {limits.level === "pro" && "Pro tier"} · max ${limits.maxTradeUsd}/trade
            {limits.level === "rookie" &&
              ` · unlock veteran in ${Math.max(0, 7 - Math.floor(limits.daysSinceFirstUse))}d`}
          </span>
        </div>

        {/* Validation error */}
        {validationError && (
          <div className="mx-5 mt-3 flex items-start gap-2 p-3 rounded-lg bg-[var(--crimson)]/10 border border-[var(--crimson)]/30 text-xs text-[var(--crimson)]">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Trade error */}
        {error && (
          <div className="mx-5 mt-3 flex items-start gap-2 p-3 rounded-lg bg-[var(--crimson)]/10 border border-[var(--crimson)]/30 text-xs text-[var(--crimson)]">
            <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Skip-confirm option (Pro mode + safety tier eligible — power-user feature) */}
        {isPro && limits.canSkipConfirm && (
          <div className="mx-5 mt-3">
            <label className="flex items-center gap-2 cursor-pointer text-[11px]">
              <input
                type="checkbox"
                checked={skipNext}
                onChange={(e) => setSkipNext(e.target.checked)}
                className="size-4 rounded border-border bg-secondary checked:bg-[var(--mint)]"
              />
              <span className="text-muted-foreground">
                Don&apos;t show this again (pro mode — one-click trading)
              </span>
            </label>
          </div>
        )}

        {/* Action buttons */}
        <div className="p-5 pt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-12 rounded-md border border-border text-sm uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:border-[var(--mint)]/40 transition-colors"
            disabled={confirming}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!canConfirm}
            className={`flex-1 h-12 rounded-md text-sm font-semibold uppercase tracking-[0.15em] flex items-center justify-center gap-2 transition-all ${
              isYes ? "btn-mint" : "btn-crimson"
            } ${!canConfirm ? "opacity-40 cursor-not-allowed" : ""}`}
          >
            {confirming ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <>
                <CheckCircle2 className="size-4" />
                Confirm {side}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  dim,
  bold,
}: {
  label: string;
  value: string;
  dim?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="flex justify-between items-center px-4 py-2.5">
      <span
        className={`text-xs ${
          dim ? "text-muted-foreground/70" : "text-muted-foreground"
        }`}
      >
        {label}
      </span>
      <span
        className={`font-mono text-sm ${
          bold ? "font-bold text-foreground" : dim ? "text-muted-foreground/70" : "text-foreground"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
