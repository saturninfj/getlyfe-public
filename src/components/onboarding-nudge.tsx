"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, X, Sparkles } from "lucide-react";
import { useSetupProgress } from "@/lib/use-setup-progress";

const DISMISS_KEY = "getlyfe.onboarding.dismissed";

/** Banner shown on landing + portfolio when setup is incomplete.
 *  Tells the user what's left + routes them to /settings. Dismiss persists
 *  for the session (cleared on next browser open). */
export function OnboardingNudge() {
  const { steps, done, total, complete, nextStepIndex, isAuthHydrating } = useSetupProgress();
  const [dismissed, setDismissed] = useState(true); // start dismissed to avoid SSR flash

  useEffect(() => {
    try {
      const v = sessionStorage.getItem(DISMISS_KEY);
      setDismissed(v === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  // While wagmi is restoring its persisted session the nudge would flash
  // "0 of 3 done · next: Connect" before flipping to the correct state.
  // Suppress entirely until auth is hydrated. Gin 2026-05-27.
  if (complete || dismissed || isAuthHydrating) return null;

  const nextLabel =
    nextStepIndex >= 0 ? steps[nextStepIndex].label : "Setup";

  function dismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  }

  return (
    <div className="term-card rounded-2xl p-4 flex items-center gap-3 border-[var(--mint)]/40 bg-[var(--mint)]/5">
      <div className="size-9 shrink-0 rounded-full bg-[var(--mint)]/15 text-[var(--mint)] flex items-center justify-center">
        <Sparkles className="size-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] font-mono">
          {done} of {total} done · next: {nextLabel}
        </div>
        <div className="text-sm font-semibold truncate mt-0.5">
          Finish setup to start trading
        </div>
      </div>
      <Link
        href="/settings"
        className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[var(--mint)] text-[var(--primary-foreground)] text-xs font-semibold tracking-tight hover:opacity-90 transition-opacity"
      >
        Continue
        <ArrowRight className="size-3.5" />
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="shrink-0 size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary flex items-center justify-center"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
