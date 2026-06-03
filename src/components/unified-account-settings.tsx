"use client";

import { useEffect, useState } from "react";
import { useHlAgent, useUserAbstraction } from "@/lib/use-hl-agent";

const MODE_LABELS: Record<string, { label: string; tone: "mint" | "amber" | "crimson" | "muted" }> = {
  unifiedAccount: { label: "Unified", tone: "mint" },
  portfolioMargin: { label: "Portfolio Margin", tone: "mint" },
  dexAbstraction: { label: "DEX Abstraction", tone: "amber" },
  default: { label: "Standard (split)", tone: "amber" },
  disabled: { label: "Disabled", tone: "crimson" },
};

/** Activate HL Unified Account from inside Getlyfe so the user doesn't have
 *  to jump to app.hyperliquid.xyz settings. AutoSign already attempts this
 *  on first connect (behind a flag); this card is the manual escape hatch
 *  for users who declined the popup, hit a wallet glitch, or migrated from
 *  the pre-USDC-AQA era when they were left on `default` mode.
 *
 *  Why this matters now (May 2026): with HL's USDH → USDC AQA migration
 *  and HIP-4 outcome markets sharing the unified margin pool, "Standard"
 *  (split spot/perp) accounts have NO benefit and several footguns —
 *  withdraw can't pull from combined balance, outcome markets feel
 *  disjoint, etc. Unified is the default we want every user on. */
export function UnifiedAccountSettings() {
  const { address } = useHlAgent();
  const { mode, isUnified, busy, error, setAbstraction } = useUserAbstraction();
  const [localErr, setLocalErr] = useState<string | null>(null);
  // Only show errors from THIS mount's action so a stale error from a
  // prior session (Next 16 router cache holds the component state when
  // navigating away and back) doesn't sit forever under the Activate
  // button. Wilsen 2026-05-26 saw "Cannot disable unified account…"
  // shown context-free across navigations.
  const [actionTriggered, setActionTriggered] = useState(false);

  // Auto-dismiss error 10s after action — Next 16 router cache preserves
  // component state across nav so a one-time failed Activate would leave
  // the red error visible forever otherwise (Wilsen 2026-05-26).
  useEffect(() => {
    if (!actionTriggered) return;
    const timer = setTimeout(() => {
      setActionTriggered(false);
      setLocalErr(null);
    }, 10000);
    return () => clearTimeout(timer);
  }, [actionTriggered]);

  if (!address) return null;

  const current = mode ? MODE_LABELS[mode] ?? MODE_LABELS.default : null;

  async function activate() {
    setLocalErr(null);
    setActionTriggered(true);
    try {
      await setAbstraction("unifiedAccount");
    } catch (e) {
      setLocalErr((e as Error).message);
    }
  }

  const toneClass =
    current?.tone === "mint"
      ? "text-[var(--mint)] border-[var(--mint)]/40 bg-[var(--mint)]/10"
      : current?.tone === "amber"
        ? "text-amber-400 border-amber-400/40 bg-amber-400/10"
        : current?.tone === "crimson"
          ? "text-[var(--crimson)] border-[var(--crimson)]/40 bg-[var(--crimson)]/10"
          : "text-muted-foreground border-border bg-[var(--muted)]";

  return (
    <div className="term-card rounded-md p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Account mode</h3>
        <span
          className={`text-[10px] uppercase tracking-[0.15em] font-mono px-2 py-0.5 rounded-full border ${toneClass}`}
        >
          {mode === null ? "Loading…" : current?.label ?? mode}
        </span>
      </div>

      {isUnified ? (
        <p className="text-xs text-muted-foreground">
          Spot, perps, and HIP-4 outcome markets share one unified margin
          pool. Withdraw pulls from the combined balance, no manual
          transfers needed.
        </p>
      ) : mode !== null ? (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your HL account is in <strong>{current?.label ?? mode}</strong>{" "}
            mode — spot and perp balances are tracked separately. Unified
            merges them so trades, outcome markets, and withdraws all draw
            from one USDC pool.
            <br />
            <br />
            Why now: HL is migrating to USDC as the single quote asset
            (USDH wind-down). Unified is the path going forward; Standard
            split accounts will keep working but have no upside and several
            footguns (e.g. withdraw can&apos;t pull combined balance, HIP-4
            outcomes feel disjoint).
            <br />
            <br />
            One signature, once. Reversible from app.hyperliquid.xyz settings
            if you ever change your mind.
          </p>
          <button
            onClick={activate}
            disabled={busy}
            className="btn-mint inline-flex items-center rounded-md px-4 py-2 text-xs uppercase tracking-[0.15em] disabled:opacity-50"
          >
            {busy ? "Signing…" : "Activate Unified Account"}
          </button>
        </>
      ) : null}

      {actionTriggered && (localErr || error) && (
        <div className="text-[11px] text-[var(--crimson)]">
          {localErr || error}
        </div>
      )}
    </div>
  );
}
