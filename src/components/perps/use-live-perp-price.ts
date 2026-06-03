"use client";

import { useEffect, useState } from "react";

/** Keep perp mark/prevDay price live on the client.
 *  The page seeds markPx/prevDayPx server-side (SSR) but never refreshes them,
 *  so the header + trade panel froze at page-load value while the TradingView
 *  chart (independent feed) moved. This polls /api/perp-price to keep them live.
 *  Seeded with the SSR values so first paint is correct + SSR-safe. */
export function useLivePerpPrice(
  fullName: string,
  initialMarkPx: number,
  initialPrevDayPx: number,
  intervalMs = 6000,
): { markPx: number; prevDayPx: number } {
  const [markPx, setMarkPx] = useState(initialMarkPx);
  const [prevDayPx, setPrevDayPx] = useState(initialPrevDayPx);

  useEffect(() => {
    let alive = true;
    async function tick() {
      try {
        const r = await fetch(
          `/api/perp-price?symbol=${encodeURIComponent(fullName)}`,
          { cache: "no-store" },
        );
        if (!r.ok || !alive) return;
        const d = (await r.json()) as { markPx?: number; prevDayPx?: number };
        if (!alive) return;
        if (typeof d.markPx === "number" && d.markPx > 0) setMarkPx(d.markPx);
        if (typeof d.prevDayPx === "number" && d.prevDayPx > 0) setPrevDayPx(d.prevDayPx);
      } catch {
        // transient network/feed error — keep last good value, retry next tick
      }
    }
    tick(); // refresh immediately on mount (SSR value may already be stale)
    const id = setInterval(tick, intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [fullName, intervalMs]);

  return { markPx, prevDayPx };
}
