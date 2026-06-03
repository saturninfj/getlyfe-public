"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchL2Book, outcomeCoin, bookMid, type MarketOutcomeRef } from "@/lib/hl-api";
import { fmtPct } from "@/lib/format";
import { ChevronRight } from "lucide-react";

export function OutcomeBucketRow({
  outcome,
  marketTitle,
  isFallback = false,
}: {
  outcome: MarketOutcomeRef;
  marketTitle: string;
  isFallback?: boolean;
}) {
  const [yesPrice, setYesPrice] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const book = await fetchL2Book(outcomeCoin(outcome.outcome, "YES"));
        if (!alive) return;
        setYesPrice(bookMid(book));
      } catch {}
    }
    load();
    const t = setInterval(load, 10_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [outcome.outcome]);

  const noPrice = yesPrice !== null ? 1 - yesPrice : null;
  const pct = yesPrice ?? 0;

  return (
    <Link
      href={`/markets/${outcome.outcome}`}
      className={`block group term-card hover-mint rounded-lg p-4 transition-all ${
        isFallback ? "opacity-80" : ""
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-foreground/95 truncate">
              {outcome.label}
            </div>
          </div>
          <div className="flex items-baseline gap-3 shrink-0">
            <div className="text-right">
              <div className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
                YES
              </div>
              <div className="text-[var(--mint)] font-mono font-semibold text-sm">
                {yesPrice !== null ? fmtPct(yesPrice) : "—"}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
                NO
              </div>
              <div className="text-[var(--crimson)]/85 font-mono font-semibold text-sm">
                {noPrice !== null ? fmtPct(noPrice) : "—"}
              </div>
            </div>
            <ChevronRight className="size-4 text-muted-foreground group-hover:text-[var(--mint)] group-hover:translate-x-0.5 transition-all" />
          </div>
        </div>
        <div className="h-1 rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full bg-[var(--mint)] transition-all"
            style={{ width: `${pct * 100}%` }}
          />
        </div>
      </div>
    </Link>
  );
}
