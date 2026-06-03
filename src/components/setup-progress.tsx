"use client";

import { Check } from "lucide-react";
import { useSetupProgress } from "@/lib/use-setup-progress";

/** Horizontal pill bar showing the 4 setup steps. Used at the top of
 *  /settings so users can see where they are at a glance. */
export function SetupProgress() {
  const { steps, done, total, complete } = useSetupProgress();

  return (
    <div className="term-card rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Setup progress
          </div>
          <div className="text-base font-semibold mt-0.5">
            {complete ? "All set · ready to trade" : `${done} of ${total} steps complete`}
          </div>
        </div>
        {complete && (
          <div className="size-8 rounded-full bg-[var(--mint)]/15 border border-[var(--mint)]/40 text-[var(--mint)] flex items-center justify-center">
            <Check className="size-4" />
          </div>
        )}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {steps.map((s) => (
          <div
            key={s.id}
            className={`h-1.5 rounded-full transition-colors ${
              s.done ? "bg-[var(--mint)]" : "bg-border"
            }`}
            aria-label={`${s.label} ${s.done ? "done" : "pending"}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1 text-[10px] uppercase tracking-[0.15em]">
        {steps.map((s) => (
          <div
            key={s.id}
            className={`text-center font-mono ${
              s.done ? "text-[var(--mint)]" : "text-muted-foreground"
            }`}
          >
            {s.label}
          </div>
        ))}
      </div>
    </div>
  );
}
