"use client";

import { useEffect, useState } from "react";
import { useHlAgent, useUserDexAbstraction } from "@/lib/use-hl-agent";

/** Settings card for HIP-3 DEX abstraction. Toggles whether native HL
 *  collateral auto-routes to xyz / vntl / etc when trading HIP-3 perps. */
export function DexAbstractionSettings() {
  const { address } = useHlAgent();
  const { enabled, busy, error, setDexAbstraction } = useUserDexAbstraction();
  const [localErr, setLocalErr] = useState<string | null>(null);
  // Only surface errors from the moment the user actually tries to enable
  // in this mount — without this gate, error messages bubbled by the
  // useUserDexAbstraction hook from earlier mounts (or carried by Next 16
  // router cache when navigating away and back) sat under the Enable
  // button forever, with text talking about UNRELATED state ("Cannot
  // disable unified account…") which confused Wilsen 2026-05-26.
  const [actionTriggered, setActionTriggered] = useState(false);

  // Auto-dismiss error 10s after the action — Wilsen 2026-05-26 saw the
  // red "Cannot disable unified account…" text sit forever under the
  // Enable button. Next 16 router cache preserves component state across
  // /settings → /portfolio → /settings, so even fresh navigation keeps
  // the stale flag on. 10s window is plenty to read the error then it
  // vanishes; retry brings a fresh one.
  useEffect(() => {
    if (!actionTriggered) return;
    const timer = setTimeout(() => {
      setActionTriggered(false);
      setLocalErr(null);
    }, 10000);
    return () => clearTimeout(timer);
  }, [actionTriggered]);

  if (!address) return null;

  async function enable() {
    setLocalErr(null);
    setActionTriggered(true);
    try {
      await setDexAbstraction(true);
    } catch (e) {
      setLocalErr((e as Error).message);
    }
  }

  return (
    // id="hip-3" so the /settings#hip-3 deep-link from trade-screen
    // "Enable HIP-3 trading →" CTA scrolls straight to this card after
    // the user taps it from an insufficient-margin error toast.
    <div id="hip-3" className="term-card rounded-md p-5 space-y-3 scroll-mt-24">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">HIP-3 trading</h3>
        <span
          className={`text-[10px] uppercase tracking-[0.15em] font-mono px-2 py-0.5 rounded-full border ${
            enabled
              ? "text-[var(--mint)] border-[var(--mint)]/40 bg-[var(--mint)]/10"
              : enabled === false
                ? "text-[var(--crimson)] border-[var(--crimson)]/40 bg-[var(--crimson)]/10"
                : "text-muted-foreground border-border bg-[var(--muted)]"
          }`}
        >
          {enabled === null ? "Loading…" : enabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      {enabled === false && (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed">
            HIP-3 perps (xyz:HOOD, xyz:NVDA, xyz:CBRS, etc) live on a separate
            HL dex with its own USDC subaccount. Without DEX abstraction, your
            native HL funds can&apos;t collateralize those trades — you&apos;d
            need to manually transfer USDC over first.
            <br />
            <br />
            Enabling auto-routes your funds whenever you open a HIP-3 position.
            One signature, ever.
          </p>
          <button
            onClick={enable}
            disabled={busy}
            className="btn-mint inline-flex items-center rounded-md px-4 py-2 text-xs uppercase tracking-[0.15em] disabled:opacity-50"
          >
            {busy ? "Signing…" : "Enable HIP-3 trading"}
          </button>
        </>
      )}

      {enabled === true && (
        <p className="text-xs text-muted-foreground">
          You can trade xyz / vntl / hyna / etc — native HL funds auto-route
          as collateral when you open a HIP-3 position.
        </p>
      )}

      {actionTriggered && (localErr || error) && (
        <div className="text-[11px] text-[var(--crimson)]">
          {localErr || error}
        </div>
      )}
    </div>
  );
}
