"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, TrendingUp, TrendingDown, BarChart3, Search, X } from "lucide-react";
import { AssetLogo } from "@/components/asset-logo";
import type { PerpRow } from "@/app/perps/page";

type Tab = "trending" | "gainers" | "losers" | "volume";

/** Phantom-style perps list for Lite mode.
 *  Trending podium at top (rank medals), filter chips below, scrollable card list. */
export function PerpsLite({ rows }: { rows: PerpRow[] }) {
  const [tab, setTab] = useState<Tab>("trending");
  const [q, setQ] = useState("");

  const trending = useMemo(
    () => [...rows].sort((a, b) => b.dayNtlVlm - a.dayNtlVlm).slice(0, 3),
    [rows]
  );

  const filtered = useMemo(() => {
    let list = rows;
    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter(
        (r) =>
          r.symbol.toLowerCase().includes(needle) ||
          r.fullName.toLowerCase().includes(needle)
      );
    }
    if (tab === "gainers") {
      list = [...list].sort((a, b) => pctChange(b) - pctChange(a));
    } else if (tab === "losers") {
      list = [...list].sort((a, b) => pctChange(a) - pctChange(b));
    } else if (tab === "volume") {
      list = [...list].sort((a, b) => b.dayNtlVlm - a.dayNtlVlm);
    } else {
      list = [...list].sort((a, b) => b.dayNtlVlm - a.dayNtlVlm);
    }
    return list;
  }, [rows, tab, q]);

  return (
    <div className="space-y-5 pb-12">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search perp by ticker"
          className="w-full h-11 pl-10 pr-10 rounded-2xl bg-secondary border border-border focus:border-[var(--mint)]/50 outline-none text-sm placeholder:text-muted-foreground/60 transition-colors"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Clear"
            className="absolute right-3 top-1/2 -translate-y-1/2 size-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      {/* Trending podium — top 3 by vol */}
      {!q && trending.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight flex items-center gap-1">
              Trending Perps <ChevronRight className="size-4 text-muted-foreground" />
            </h2>
          </div>
          <div className="rounded-2xl bg-secondary/60 border border-border divide-y divide-border overflow-hidden">
            {trending.map((row, i) => (
              <PerpCard key={row.fullName} row={row} rank={i + 1} />
            ))}
          </div>
        </section>
      )}

      {/* Filter chips */}
      <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4">
        <Chip active={tab === "trending"} onClick={() => setTab("trending")}>
          <BarChart3 className="size-3.5" /> All
        </Chip>
        <Chip active={tab === "gainers"} onClick={() => setTab("gainers")}>
          <TrendingUp className="size-3.5" /> Gainers
        </Chip>
        <Chip active={tab === "losers"} onClick={() => setTab("losers")}>
          <TrendingDown className="size-3.5" /> Losers
        </Chip>
        <Chip active={tab === "volume"} onClick={() => setTab("volume")}>
          <BarChart3 className="size-3.5" /> Volume
        </Chip>
      </div>

      {/* All perps list */}
      <section className="space-y-2">
        <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-mono px-1">
          {filtered.length} {tab === "trending" ? "perps" : tab}
        </div>
        <div className="rounded-2xl bg-secondary/60 border border-border divide-y divide-border overflow-hidden">
          {filtered.slice(0, 50).map((row) => (
            <PerpCard key={row.fullName} row={row} />
          ))}
        </div>
        {filtered.length > 50 && (
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70 text-center font-mono pt-2">
            Showing top 50 of {filtered.length}
          </div>
        )}
      </section>
    </div>
  );
}

function PerpCard({ row, rank }: { row: PerpRow; rank?: number }) {
  const change = pctChange(row);
  const positive = change >= 0;
  return (
    <Link
      href={`/perps/${encodeURIComponent(row.fullName)}`}
      className="flex items-center gap-3 px-4 py-3.5 hover:bg-[var(--mint)]/5 active:bg-[var(--mint)]/10 transition-colors"
    >
      {/* Icon + rank medal */}
      <div className="relative shrink-0">
        <AssetLogo ticker={row.symbol} isBuilder={row.isBuilder} size={44} />
        {rank && (
          <span
            className={`absolute -bottom-1 -right-1 size-5 rounded-full text-[10px] font-bold flex items-center justify-center border-2 border-background ${rankMedalCls(rank)}`}
          >
            {rank}
          </span>
        )}
      </div>

      {/* Symbol + volume */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-base font-semibold tracking-tight">{row.symbol}</span>
          <span className="text-[10px] uppercase tracking-[0.15em] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
            {row.maxLeverage}×
          </span>
        </div>
        <div className="text-xs text-muted-foreground font-mono mt-0.5">
          ${fmtNtl(row.dayNtlVlm)} Vol
        </div>
      </div>

      {/* Price + 24h */}
      <div className="text-right shrink-0">
        <div className="text-sm font-semibold tabular-nums">${fmtPx(row.markPx)}</div>
        <div
          className={`text-xs font-mono tabular-nums ${
            positive ? "text-[var(--mint)]" : "text-[var(--crimson)]"
          }`}
        >
          {positive ? "+" : ""}
          {(change * 100).toFixed(2)}%
        </div>
      </div>
    </Link>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 shrink-0 h-9 px-3.5 rounded-full text-xs font-medium transition-colors ${
        active
          ? "bg-[var(--mint)] text-[var(--primary-foreground)]"
          : "bg-secondary border border-border text-foreground/80 hover:border-[var(--mint)]/30"
      }`}
    >
      {children}
    </button>
  );
}

function rankMedalCls(rank: number): string {
  if (rank === 1) return "bg-[#f5c518] text-black"; // gold
  if (rank === 2) return "bg-[#b0b0b0] text-black"; // silver
  if (rank === 3) return "bg-[#cd7f32] text-black"; // bronze
  return "bg-muted text-foreground";
}

function pctChange(r: PerpRow): number {
  return r.prevDayPx > 0 ? (r.markPx - r.prevDayPx) / r.prevDayPx : 0;
}

function fmtPx(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(3);
  if (n >= 0.01) return n.toFixed(4);
  return n.toFixed(6);
}

function fmtNtl(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return n.toFixed(0);
}

