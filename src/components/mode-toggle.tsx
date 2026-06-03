"use client";

import { useTheme } from "@/components/theme-provider";

/**
 * Single-button mode toggle. Shows the current mode; clicking flips to the
 * other mode. One press = one switch. Full label on every viewport.
 */
export function ModeToggle() {
  const { mode, toggle } = useTheme();
  const isPro = mode === "pro";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${isPro ? "Lite" : "Pro"} mode`}
      title={`Currently ${isPro ? "Pro" : "Lite"}. Click to switch to ${isPro ? "Lite" : "Pro"}.`}
      className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary px-2.5 py-1 text-[10px] uppercase tracking-[0.15em] text-foreground hover:border-[var(--mint)]/50 hover:text-[var(--mint)] transition-colors"
    >
      <span
        aria-hidden
        className="size-1.5 rounded-full bg-[var(--mint)]"
        style={{ boxShadow: "0 0 6px var(--mint)" }}
      />
      {isPro ? "Pro" : "Lite"}
    </button>
  );
}
