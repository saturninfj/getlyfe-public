"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { PerpRow } from "@/app/perps/page";
import type { PerpCategory } from "@/lib/hl-api";
import { Input } from "@/components/ui/input";
import { AssetLogo } from "@/components/asset-logo";

type Tab = "all" | PerpCategory;

const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "crypto", label: "Crypto" },
  { key: "equity", label: "Equities" },
  { key: "index", label: "Indices" },
  { key: "commodity", label: "Commodities" },
];

export function PerpsTable({ rows }: { rows: PerpRow[] }) {
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    let r = rows;
    if (tab !== "all") r = r.filter((x) => x.category === tab);
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      r = r.filter(
        (x) =>
          x.symbol.toLowerCase().includes(s) ||
          x.fullName.toLowerCase().includes(s)
      );
    }
    return r;
  }, [rows, tab, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="overflow-x-auto -mx-1 scrollbar-none">
          <div className="inline-flex gap-1 rounded-md border border-border p-0.5 mx-1 whitespace-nowrap">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 rounded text-[10px] uppercase tracking-[0.2em] transition shrink-0 ${
                  tab === t.key
                    ? "bg-[var(--mint)]/15 text-[var(--mint)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
                {tab === t.key && (
                  <span className="ml-1.5 text-[9px] opacity-70">
                    {filtered.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search symbol…"
          className="w-full sm:w-64 bg-card border-border h-8 font-mono text-xs"
        />
      </div>

      <div className="term-card rounded-md overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto] md:grid-cols-[1.4fr_100px_120px_100px_100px_80px] gap-4 px-4 py-3 border-b border-border text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
          <span>Market</span>
          <span className="text-right">Mark</span>
          <span className="text-right">24h Δ</span>
          <span className="text-right hidden md:block">24h Vol</span>
          <span className="text-right hidden md:block">Funding</span>
          <span className="text-right hidden md:block">Lev</span>
        </div>
        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-muted-foreground">
            No markets match.
          </div>
        ) : (
          <div className="max-h-[70vh] overflow-y-auto">
            {filtered.map((r) => (
              <Row key={r.fullName} r={r} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ r }: { r: PerpRow }) {
  const change = r.prevDayPx > 0 ? (r.markPx - r.prevDayPx) / r.prevDayPx : 0;
  const changeClass =
    change >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";
  // Funding is typically per-hour fraction (e.g. 0.0001 = 0.01% / hr)
  const fundingPct = r.funding * 100;
  const fundingClass =
    fundingPct >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";

  return (
    <Link
      href={`/perps/${encodeURIComponent(r.fullName)}`}
      className="grid grid-cols-[1fr_auto_auto] md:grid-cols-[1.4fr_100px_120px_100px_100px_80px] gap-4 px-4 py-3.5 md:py-2.5 border-b border-border/50 hover:bg-[var(--mint)]/5 transition-colors text-sm font-mono items-center"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <AssetLogo ticker={r.symbol} isBuilder={r.isBuilder} size={28} className="shrink-0" />
        <span className="font-semibold text-base md:text-sm truncate">
          {r.symbol}
        </span>
        {r.isBuilder && r.dex && (
          <span
            className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground/60 shrink-0"
            title={r.dexFullName || r.dex}
          >
            {r.dex}
          </span>
        )}
        <span className="md:hidden ml-auto text-[9px] uppercase tracking-[0.15em] text-muted-foreground/60 shrink-0">
          {r.maxLeverage}×
        </span>
      </div>
      <span className="text-right tabular-nums text-base md:text-sm">
        {fmtPx(r.markPx)}
      </span>
      <span
        className={`text-right tabular-nums text-base md:text-sm ${changeClass}`}
      >
        {change >= 0 ? "+" : ""}
        {(change * 100).toFixed(2)}%
      </span>
      <span className="text-right text-muted-foreground tabular-nums hidden md:block">
        ${fmtNtl(r.dayNtlVlm)}
      </span>
      <span
        className={`text-right tabular-nums hidden md:block ${fundingClass}`}
      >
        {fundingPct >= 0 ? "+" : ""}
        {fundingPct.toFixed(4)}%
      </span>
      <span className="text-right text-muted-foreground tabular-nums hidden md:block">
        {r.maxLeverage}×
      </span>
    </Link>
  );
}

function fmtPx(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(3);
  if (n >= 0.01) return n.toFixed(4);
  return n.toFixed(6);
}

function fmtNtl(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return n.toFixed(0);
}
