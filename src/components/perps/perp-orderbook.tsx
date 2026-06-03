"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchL2Book,
  fetchRecentTrades,
  type Level,
  type RecentTrade,
} from "@/lib/hl-api";

type GroupOpt = { label: string; mult: number };

function defaultGroups(price: number): GroupOpt[] {
  // Heuristic: pick reasonable tick groupings based on price magnitude
  if (price >= 1000) return [
    { label: "0.1", mult: 0.1 },
    { label: "1", mult: 1 },
    { label: "10", mult: 10 },
    { label: "100", mult: 100 },
  ];
  if (price >= 10) return [
    { label: "0.001", mult: 0.001 },
    { label: "0.01", mult: 0.01 },
    { label: "0.1", mult: 0.1 },
    { label: "1", mult: 1 },
  ];
  if (price >= 1) return [
    { label: "0.0001", mult: 0.0001 },
    { label: "0.001", mult: 0.001 },
    { label: "0.01", mult: 0.01 },
    { label: "0.1", mult: 0.1 },
  ];
  return [
    { label: "1e-6", mult: 1e-6 },
    { label: "1e-5", mult: 1e-5 },
    { label: "1e-4", mult: 1e-4 },
    { label: "1e-3", mult: 1e-3 },
  ];
}

function groupLevels(levels: Level[], mult: number, isAsk: boolean): Level[] {
  if (mult <= 0 || levels.length === 0) return levels;
  const buckets = new Map<number, number>();
  let n = 0;
  for (const l of levels) {
    const px = Number(l.px);
    const sz = Number(l.sz);
    const bucket = isAsk ? Math.ceil(px / mult) * mult : Math.floor(px / mult) * mult;
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + sz);
    n += l.n;
  }
  const arr = Array.from(buckets.entries())
    .sort((a, b) => (isAsk ? a[0] - b[0] : b[0] - a[0]))
    .map(([px, sz]) => ({ px: px.toString(), sz: sz.toString(), n: 1 }));
  void n;
  return arr;
}

export function PerpOrderbook({
  coin,
  markPx,
}: {
  coin: string;
  markPx: number;
}) {
  const [bids, setBids] = useState<Level[]>([]);
  const [asks, setAsks] = useState<Level[]>([]);
  const [trades, setTrades] = useState<RecentTrade[]>([]);
  const groups = useMemo(() => defaultGroups(markPx), [markPx]);
  // Default to the smallest (most-detailed) tick grouping so the book
  // looks dense and lively out of the gate, not pre-aggregated.
  const [groupIdx, setGroupIdx] = useState(0);
  const [tab, setTab] = useState<"book" | "trades">("book");

  const lastBestBidRef = useRef<number | null>(null);
  const lastBestAskRef = useRef<number | null>(null);
  const [bidFlash, setBidFlash] = useState(false);
  const [askFlash, setAskFlash] = useState(false);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [b, t] = await Promise.all([
          fetchL2Book(coin, 5).catch(() => null),
          fetchRecentTrades(coin).catch(() => [] as RecentTrade[]),
        ]);
        if (!alive) return;
        if (b) {
          const newBids = b.levels[0] ?? [];
          const newAsks = b.levels[1] ?? [];
          // Flash detection
          const newBestBid = newBids[0] ? Number(newBids[0].px) : null;
          const newBestAsk = newAsks[0] ? Number(newAsks[0].px) : null;
          if (
            lastBestBidRef.current !== null &&
            newBestBid !== null &&
            newBestBid !== lastBestBidRef.current
          ) {
            setBidFlash(true);
            setTimeout(() => setBidFlash(false), 250);
          }
          if (
            lastBestAskRef.current !== null &&
            newBestAsk !== null &&
            newBestAsk !== lastBestAskRef.current
          ) {
            setAskFlash(true);
            setTimeout(() => setAskFlash(false), 250);
          }
          lastBestBidRef.current = newBestBid;
          lastBestAskRef.current = newBestAsk;
          setBids(newBids);
          setAsks(newAsks);
        }
        setTrades(t);
      } catch {}
    }
    load();
    const t = setInterval(load, 1500);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [coin]);

  const g = groups[groupIdx];
  const groupedBids = useMemo(() => groupLevels(bids, g.mult, false).slice(0, 12), [bids, g]);
  const groupedAsks = useMemo(() => groupLevels(asks, g.mult, true).slice(0, 12).reverse(), [asks, g]);

  const maxSize = useMemo(() => {
    const all = [...groupedBids, ...groupedAsks];
    if (all.length === 0) return 1;
    return Math.max(...all.map((l) => Number(l.sz)));
  }, [groupedBids, groupedAsks]);

  const spread =
    bids[0] && asks[0]
      ? Number(asks[0].px) - Number(bids[0].px)
      : null;
  const spreadPct =
    bids[0] && asks[0]
      ? (Number(asks[0].px) - Number(bids[0].px)) / Number(bids[0].px) * 100
      : null;

  return (
    <div className="term-card rounded-md flex flex-col text-xs font-mono h-full overflow-hidden">
      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex gap-1">
          <Tab active={tab === "book"} onClick={() => setTab("book")}>Book</Tab>
          <Tab active={tab === "trades"} onClick={() => setTab("trades")}>Trades</Tab>
        </div>
        {tab === "book" && (
          <select
            value={groupIdx}
            onChange={(e) => setGroupIdx(Number(e.target.value))}
            className="bg-card border border-border rounded px-1.5 py-0.5 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"
          >
            {groups.map((opt, i) => (
              <option key={opt.label} value={i}>{opt.label}</option>
            ))}
          </select>
        )}
      </div>

      {tab === "book" ? (
        <>
          {/* Header */}
          <div className="grid grid-cols-3 gap-2 px-3 py-1.5 text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70 border-b border-border">
            <span>Price</span>
            <span className="text-right">Size</span>
            <span className="text-right">Total</span>
          </div>
          {/* Asks (reversed: best ask at bottom near spread) */}
          <div className="flex-1 overflow-hidden">
            <BookSection levels={groupedAsks} kind="ask" maxSize={maxSize} />
            {/* Mid spread bar */}
            <div className={`px-3 py-1.5 border-y border-border bg-card flex justify-between items-center ${askFlash ? "bg-[var(--crimson)]/10" : ""} ${bidFlash ? "bg-[var(--mint)]/10" : ""} transition-colors`}>
              <span className="font-semibold text-foreground tabular-nums">
                {markPx.toFixed(markPx >= 1000 ? 2 : 4)}
              </span>
              <span className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
                spread {spread !== null ? spread.toFixed(markPx >= 1000 ? 2 : 4) : "—"} ({spreadPct !== null ? spreadPct.toFixed(3) : "—"}%)
              </span>
            </div>
            <BookSection levels={groupedBids} kind="bid" maxSize={maxSize} />
          </div>
        </>
      ) : (
        <TradesFeed trades={trades.slice(0, 30)} />
      )}
    </div>
  );
}

function BookSection({
  levels,
  kind,
  maxSize,
}: {
  levels: Level[];
  kind: "bid" | "ask";
  maxSize: number;
}) {
  if (levels.length === 0)
    return (
      <div className="px-3 py-3 text-muted-foreground/60 text-center text-[10px]">empty</div>
    );
  const txt = kind === "bid" ? "text-[var(--mint)]" : "text-[var(--crimson)]";
  const bg = kind === "bid" ? "rgba(0,255,163,0.12)" : "rgba(255,59,59,0.12)";
  let cum = 0;
  return (
    <div>
      {levels.map((l, i) => {
        cum += Number(l.sz);
        const sz = Number(l.sz);
        const ratio = maxSize > 0 ? sz / maxSize : 0;
        return (
          <div
            key={i}
            className="grid grid-cols-3 gap-2 px-3 py-[3px] relative hover:bg-[var(--mint)]/5"
            style={{
              backgroundImage: `linear-gradient(to left, ${bg} ${ratio * 100}%, transparent ${ratio * 100}%)`,
            }}
          >
            <span className={`${txt} tabular-nums z-10`}>
              {Number(l.px).toLocaleString("en-US", { maximumFractionDigits: 4 })}
            </span>
            <span className="text-right text-foreground/80 tabular-nums z-10">{sz.toFixed(4)}</span>
            <span className="text-right text-muted-foreground tabular-nums z-10">{cum.toFixed(2)}</span>
          </div>
        );
      })}
    </div>
  );
}

function TradesFeed({ trades }: { trades: RecentTrade[] }) {
  if (trades.length === 0)
    return (
      <div className="px-3 py-6 text-muted-foreground/60 text-center text-[10px]">no trades</div>
    );
  return (
    <>
      <div className="grid grid-cols-3 gap-2 px-3 py-1.5 text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70 border-b border-border">
        <span>Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Time</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {trades.map((t) => {
          const isBuy = t.side === "B";
          return (
            <div key={t.tid} className="grid grid-cols-3 gap-2 px-3 py-[3px]">
              <span className={`${isBuy ? "text-[var(--mint)]" : "text-[var(--crimson)]"} tabular-nums`}>
                {Number(t.px).toLocaleString("en-US", { maximumFractionDigits: 4 })}
              </span>
              <span className="text-right text-foreground/80 tabular-nums">{Number(t.sz).toFixed(4)}</span>
              <span className="text-right text-muted-foreground tabular-nums text-[10px]">
                {fmtTime(t.time)}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-2 py-1 rounded text-[10px] uppercase tracking-[0.15em] transition ${
        active
          ? "bg-[var(--mint)]/15 text-[var(--mint)]"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function fmtTime(ms: number): string {
  const diff = Date.now() - ms;
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  return new Date(ms).toLocaleTimeString("en-US", { hour12: false });
}
