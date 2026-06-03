"use client";

import { useMemo, useState } from "react";
import { Search, X, Clock, Layers, GitFork } from "lucide-react";
import { MarketViewCard } from "@/components/market-view-card";
import type { MarketView } from "@/lib/hl-api";

type Tab = "all" | "binary" | "multi" | "closing";

/** Phantom-style /markets list for Lite mode — chips + card stream. */
export function MarketsLite({ markets }: { markets: MarketView[] }) {
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const now = Date.now();
    const needle = q.trim().toLowerCase();
    return markets.filter((m) => {
      if (needle) {
        const name = (m.name || "").toLowerCase();
        const under = (m.spec.underlying || "").toLowerCase();
        if (!name.includes(needle) && !under.includes(needle)) return false;
      }
      if (tab === "binary") return m.kind === "binary";
      if (tab === "multi") return m.kind === "multi";
      if (tab === "closing") {
        const exp = m.spec.expiryDate?.getTime();
        if (!exp) return false;
        return exp - now < 24 * 60 * 60 * 1000;
      }
      return true;
    });
  }, [markets, tab, q]);

  return (
    <div className="space-y-5 pb-8">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search markets by name or asset"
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

      {/* Filter chips */}
      <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4">
        <Chip active={tab === "all"} onClick={() => setTab("all")}>
          All
        </Chip>
        <Chip active={tab === "binary"} onClick={() => setTab("binary")}>
          <Layers className="size-3.5" /> Binary
        </Chip>
        <Chip active={tab === "multi"} onClick={() => setTab("multi")}>
          <GitFork className="size-3.5" /> Multi-outcome
        </Chip>
        <Chip active={tab === "closing"} onClick={() => setTab("closing")}>
          <Clock className="size-3.5" /> Closing 24h
        </Chip>
      </div>

      {/* Card list */}
      <section className="space-y-2">
        <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-mono px-1">
          {filtered.length} {tab === "all" ? "markets" : tab}
        </div>
        {filtered.length === 0 ? (
          <div className="term-card rounded-2xl p-10 text-center">
            <p className="text-sm text-muted-foreground">
              {q
                ? `No markets matching "${q}".`
                : "No markets in this category."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {filtered.slice(0, 50).map((m) => (
              <MarketViewCard key={m.id} market={m} />
            ))}
          </div>
        )}
        {filtered.length > 50 && (
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70 text-center font-mono pt-2">
            Showing top 50 of {filtered.length}
          </div>
        )}
      </section>
    </div>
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
