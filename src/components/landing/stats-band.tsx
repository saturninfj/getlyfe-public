"use client";

import { useEffect, useState } from "react";
import {
  fetchPerpMetaAndCtxs,
  fetchBuilderPerpMetaAndCtxs,
  fetchPerpDexs,
} from "@/lib/hl-api";

/** Live trust-signal band: active markets · 24h vol · perps live · self-custody.
 *  Perp count + volume aggregate across native HL + tradexyz (xyz) only; other
 *  HIP-3 dexes (flx, vntl, hyna, km, abcd, cash, para) are intentionally
 *  excluded to keep the surface focused on the two flagships. */
export function StatsBand({ activeMarkets }: { activeMarkets: number }) {
  const [vol24h, setVol24h] = useState<number | null>(null);
  const [perpCount, setPerpCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const dexs = await fetchPerpDexs().catch(
          () => [] as (Awaited<ReturnType<typeof fetchPerpDexs>>[number])[]
        );
        const ALLOWED_DEXES = new Set(["xyz"]);
        const builderNames: string[] = [];
        for (const d of dexs) if (d && ALLOWED_DEXES.has(d.name)) builderNames.push(d.name);
        const [native, ...builders] = await Promise.all([
          fetchPerpMetaAndCtxs().catch(() => null),
          ...builderNames.map((n) =>
            fetchBuilderPerpMetaAndCtxs(n).catch(() => null)
          ),
        ]);
        if (!alive) return;
        let count = 0;
        let sumVol = 0;
        const all = [native, ...builders].filter(
          (x): x is NonNullable<typeof x> => x !== null
        );
        for (const [meta, ctxs] of all) {
          count += meta.universe.length;
          for (const c of ctxs) {
            const v = parseFloat(c.dayNtlVlm || "0");
            if (Number.isFinite(v)) sumVol += v;
          }
        }
        setPerpCount(count);
        setVol24h(sumVol);
      } catch {}
    }
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <section className="term-card rounded-2xl px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-4">
      <Stat label="Active markets" value={activeMarkets.toString()} live />
      <Stat label="24h volume" value={vol24h !== null ? fmtVol(vol24h) : "—"} live />
      <Stat label="Perp pairs" value={perpCount !== null ? perpCount.toString() : "—"} live />
      <Stat label="Custody" value="Self" sub="Non-custodial" />
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  live = false,
}: {
  label: string;
  value: string;
  sub?: string;
  live?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {live && (
          <span className="size-1.5 rounded-full bg-[var(--mint)] animate-pulse" />
        )}
        {label}
      </div>
      <div className="font-mono text-xl md:text-2xl font-semibold tabular-nums text-foreground">
        {value}
      </div>
      {sub && (
        <div className="text-[10px] uppercase tracking-[0.15em] text-[var(--mint)]/80">
          {sub}
        </div>
      )}
    </div>
  );
}

function fmtVol(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}
