"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { MarketViewCard } from "@/components/market-view-card";
import type { MarketView } from "@/lib/hl-api";

type Filter = "all" | "binary" | "multi" | "closing";

export function MarketsExplorer({ markets }: { markets: MarketView[] }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    const now = Date.now();
    return markets.filter((m) => {
      if (q.trim()) {
        const needle = q.toLowerCase();
        const name = (m.name || "").toLowerCase();
        const under = (m.spec.underlying || "").toLowerCase();
        if (!name.includes(needle) && !under.includes(needle)) return false;
      }
      if (filter === "binary") {
        return m.kind === "binary";
      }
      if (filter === "multi") {
        return m.kind === "multi";
      }
      if (filter === "closing") {
        const exp = m.spec.expiryDate?.getTime();
        if (!exp) return false;
        return exp - now < 24 * 60 * 60 * 1000; // within 24h
      }
      return true;
    });
  }, [markets, q, filter]);

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "binary", label: "Binary" },
    { id: "multi", label: "Multi-outcome" },
    { id: "closing", label: "Closing 24h" },
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search market by name or asset…"
            className="w-full h-12 pl-10 pr-10 rounded-lg bg-[var(--surface-1)] border border-border focus:border-[var(--mint)]/60 outline-none text-sm placeholder:text-muted-foreground/60 transition-colors"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 size-5 rounded-full bg-secondary text-muted-foreground hover:text-foreground flex items-center justify-center"
              aria-label="Clear"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs uppercase tracking-[0.15em] transition-colors border ${
                  active
                    ? "bg-[var(--mint)] text-[var(--primary-foreground)] border-[var(--mint)] font-semibold"
                    : "bg-transparent text-muted-foreground border-border hover:border-[var(--mint)]/60 hover:text-[var(--mint)]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="term-card rounded-xl p-12 text-center">
          <p className="text-muted-foreground text-sm">
            {q
              ? `No markets matching "${q}". Try clearing the search.`
              : "No active markets in this category."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((m) => (
            <MarketViewCard key={m.id} market={m} />
          ))}
        </div>
      )}
    </div>
  );
}
