"use client";

import { useEffect, useState } from "react";
import { fetchL2Book, type Level } from "@/lib/hl-api";
import { fmtPct } from "@/lib/format";

export function Orderbook({ coin, side }: { coin: string; side: "YES" | "NO" }) {
  const [bids, setBids] = useState<Level[]>([]);
  const [asks, setAsks] = useState<Level[]>([]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const b = await fetchL2Book(coin, 5);
        if (!alive) return;
        setBids(b.levels[0]?.slice(0, 8) ?? []);
        setAsks(b.levels[1]?.slice(0, 8) ?? []);
      } catch {}
    }
    load();
    const t = setInterval(load, 2000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [coin]);

  const accent = side === "YES" ? "[var(--mint)]" : "rose-300";

  return (
    <div className="term-card rounded-xl p-4 text-xs font-mono">
      <div className="flex items-center justify-between mb-3 px-1">
        <span
          className={`uppercase tracking-[0.2em] text-[10px] text-${accent}`}
        >
          {side} book
        </span>
        <span className="text-muted-foreground">{coin}</span>
      </div>
      <div className="grid grid-cols-2 gap-1 mb-2 px-1 text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70">
        <span>Price</span>
        <span className="text-right">Size</span>
      </div>
      <Section levels={asks.slice().reverse()} kind="ask" />
      <div className="my-1.5 border-t border-[var(--mint)]/15" />
      <Section levels={bids} kind="bid" />
    </div>
  );
}

function Section({ levels, kind }: { levels: Level[]; kind: "bid" | "ask" }) {
  const colorClass =
    kind === "bid" ? "text-[var(--mint)]" : "text-rose-300";
  const bgClass =
    kind === "bid"
      ? "bg-[var(--mint)]/5"
      : "bg-rose-500/5";
  if (levels.length === 0)
    return (
      <div className="px-1 py-2 text-muted-foreground/60 text-center text-[10px]">
        empty
      </div>
    );
  return (
    <div className="space-y-0.5">
      {levels.map((l, i) => (
        <div
          key={i}
          className={`grid grid-cols-2 gap-1 px-2 py-1 rounded ${bgClass}`}
        >
          <span className={colorClass}>{fmtPct(Number(l.px))}</span>
          <span className="text-right text-muted-foreground/80">{l.sz}</span>
        </div>
      ))}
    </div>
  );
}
