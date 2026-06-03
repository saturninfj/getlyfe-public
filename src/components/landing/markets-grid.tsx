"use client";

// Markets carousel — shows live HIP-4 markets + placeholder coming-soon tiles.
// Tabs: All / Binary / Multi-outcome (only Binary live for now).

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchOutcomeMeta,
  fetchL2Book,
  outcomeCoin,
  bookMid,
  type ParsedMarket,
} from "@/lib/hl-api";
import { fmtMoney, fmtCountdown } from "@/lib/format";

type Tab = "all" | "binary" | "multi";

export function MarketsGrid() {
  const [tab, setTab] = useState<Tab>("all");
  const [markets, setMarkets] = useState<ParsedMarket[]>([]);
  const [prices, setPrices] = useState<Record<number, { yes?: number; no?: number }>>({});

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const ms = await fetchOutcomeMeta();
        if (!alive) return;
        setMarkets(ms);
        const px: Record<number, { yes?: number; no?: number }> = {};
        await Promise.all(
          ms.slice(0, 6).map(async (m) => {
            try {
              const [yesBook, noBook] = await Promise.all([
                fetchL2Book(outcomeCoin(m.outcome, "YES")),
                fetchL2Book(outcomeCoin(m.outcome, "NO")),
              ]);
              px[m.outcome] = {
                yes: bookMid(yesBook) ?? undefined,
                no: bookMid(noBook) ?? undefined,
              };
            } catch {}
          })
        );
        if (alive) setPrices(px);
      } catch {}
    }
    load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const filtered = tab === "multi" ? [] : markets;

  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)] mb-1">
            Markets
          </div>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">
            Trade any outcome.
          </h2>
        </div>
        <div className="flex gap-1 rounded-md border border-border p-0.5">
          <TabBtn active={tab === "all"} onClick={() => setTab("all")}>
            All
          </TabBtn>
          <TabBtn active={tab === "binary"} onClick={() => setTab("binary")}>
            Binary
          </TabBtn>
          <TabBtn active={tab === "multi"} onClick={() => setTab("multi")}>
            Multi-outcome
          </TabBtn>
        </div>
      </div>

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.slice(0, 4).map((m) => (
          <MarketTile
            key={m.outcome}
            market={m}
            yes={prices[m.outcome]?.yes}
            no={prices[m.outcome]?.no}
          />
        ))}
        {/* Coming soon placeholders */}
        {Array.from({ length: Math.max(0, 4 - filtered.length) }).map(
          (_, i) => (
            <ComingSoonTile key={`cs-${i}`} idx={i} />
          )
        )}
      </div>

      <div className="text-center pt-2">
        <Link
          href="/markets"
          className="text-xs uppercase tracking-[0.2em] text-muted-foreground hover:text-[var(--mint)] transition-colors inline-flex items-center gap-2"
        >
          View all markets →
        </Link>
      </div>
    </section>
  );
}

function TabBtn({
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
      onClick={onClick}
      className={`px-3 py-1 rounded text-[10px] uppercase tracking-[0.2em] transition ${
        active
          ? "bg-[var(--mint)]/15 text-[var(--mint)]"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function MarketTile({
  market,
  yes,
  no,
}: {
  market: ParsedMarket;
  yes: number | undefined;
  no: number | undefined;
}) {
  const { spec } = market;
  const title =
    spec.underlying && spec.targetPrice
      ? `${spec.underlying} ≥ ${fmtMoney(spec.targetPrice)}`
      : market.name;
  return (
    <Link href={`/markets/${market.outcome}`} className="block group">
      <div className="term-card hover-mint rounded-md p-4 h-full flex flex-col gap-3 transition-all">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em]">
          {spec.underlying && (
            <span className="px-1.5 py-0.5 rounded border border-[var(--mint)]/30 bg-[var(--mint)]/5 text-[var(--mint)]">
              {spec.underlying}
            </span>
          )}
          <span className="ml-auto font-mono text-muted-foreground">
            {fmtCountdown(spec.expiryDate)}
          </span>
        </div>
        <div className="font-semibold text-sm leading-snug line-clamp-2 group-hover:text-[var(--mint)] transition-colors">
          {title}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-auto text-xs font-mono">
          <span className="text-[var(--mint)]">
            YES {yes !== undefined ? `${(yes * 100).toFixed(0)}¢` : "—"}
          </span>
          <span className="text-[var(--crimson)] text-right">
            NO {no !== undefined ? `${(no * 100).toFixed(0)}¢` : "—"}
          </span>
        </div>
      </div>
    </Link>
  );
}

function ComingSoonTile({ idx }: { idx: number }) {
  const labels = [
    { tag: "ETH", title: "ETH ≥ $3,500 by EOD" },
    { tag: "FED", title: "Fed cuts rates in Q2" },
    { tag: "SOL", title: "SOL flips XRP in mcap" },
    { tag: "BTC", title: "BTC ATH within 90d" },
  ];
  const l = labels[idx % labels.length];
  return (
    <div className="rounded-md p-4 h-full flex flex-col gap-3 border border-dashed border-border bg-card/30 opacity-60">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em]">
        <span className="px-1.5 py-0.5 rounded border border-border text-muted-foreground">
          {l.tag}
        </span>
        <span className="ml-auto font-mono text-muted-foreground">soon</span>
      </div>
      <div className="font-semibold text-sm leading-snug text-muted-foreground line-clamp-2">
        {l.title}
      </div>
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-auto">
        Coming soon
      </div>
    </div>
  );
}
