"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Trophy, TrendingUp, Share2 } from "lucide-react";
import { useHlAgent } from "@/lib/use-hl-agent";
import { buildShareUrl, useReferralHandle } from "@/lib/share-pnl";

type Row = {
  user: string;
  pnl: number;
  trades: number;
  isOg: boolean;
  signupRank: number;
  totalVolume: number;
};

function fmtPnl(n: number): string {
  const abs = Math.abs(n);
  const sign = n >= 0 ? "+" : "−";
  return `${sign}$${abs.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function LeaderboardClient() {
  const { address } = useHlAgent();
  const handle = useReferralHandle(address);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const r = await fetch(`/api/leaderboard`, { cache: "no-store" });
        const data = (await r.json()) as { rows: Row[] };
        if (!alive) return;
        setRows(data.rows ?? []);
      } catch {
        if (!alive) return;
        setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const me = useMemo(() => {
    if (!address) return null;
    const lower = address.toLowerCase();
    const idx = rows.findIndex((r) => r.user === lower);
    if (idx < 0) return { row: null, rank: null };
    return { row: rows[idx], rank: idx + 1 };
  }, [rows, address]);

  return (
    <div className="space-y-6 pb-8 max-w-3xl mx-auto">
      {/* My P&L hero */}
      <section className="term-card rounded-2xl p-5 lg:p-6 space-y-4 border-[var(--mint)]/30 bg-gradient-to-br from-[var(--mint)]/8 to-transparent">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-[var(--mint)]/15 border border-[var(--mint)]/40 text-[var(--mint)] flex items-center justify-center">
            <Trophy className="size-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)] font-mono">
              My P&amp;L
            </div>
            <div className="text-base font-semibold">
              {address
                ? `${address.slice(0, 6)}…${address.slice(-4)}`
                : "Connect wallet to see your rank"}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              P&amp;L (all-time)
            </div>
            <div
              className={`font-mono text-3xl font-bold tabular-nums ${
                me?.row && me.row.pnl >= 0
                  ? "text-[var(--mint)]"
                  : me?.row
                    ? "text-[var(--crimson)]"
                    : ""
              }`}
            >
              {me?.row ? fmtPnl(me.row.pnl) : "$0.00"}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Rank
            </div>
            <div className="font-mono text-2xl font-semibold tabular-nums">
              {me?.rank ? `#${me.rank}` : "—"}
            </div>
          </div>
          {me?.row?.isOg && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[var(--mint)]/15 border border-[var(--mint)]/40 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-[var(--mint)] font-semibold">
              ★ OG
            </span>
          )}
        </div>
        {me?.row && (
          <Link
            href={buildShareUrl({
              pnl: me.row.pnl,
              pct: 0,
              asset: "Hyperliquid",
              ctx: "rank",
              handle: handle ?? undefined,
            })}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--mint)]/30 bg-[var(--mint)]/10 px-3 py-1.5 text-[10px] uppercase tracking-[0.15em] text-[var(--mint)] hover:bg-[var(--mint)]/15 transition self-start"
          >
            <Share2 className="size-3" />
            Share my rank
          </Link>
        )}
      </section>

      {/* Header */}
      <div className="flex items-center gap-2">
        <Trophy className="size-5 text-[var(--mint)]" />
        <h2 className="text-xl font-semibold tracking-tight">Leaderboard</h2>
        <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground ml-2">
          P&amp;L · all-time
        </span>
      </div>

      {/* Table */}
      <div className="term-card rounded-2xl overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <TrendingUp className="size-8 text-muted-foreground/40 mx-auto" />
            <p className="text-sm text-muted-foreground">
              {loading ? "Loading…" : "No trades yet. Be the first."}
            </p>
          </div>
        ) : (
          <table className="w-full text-sm font-mono">
            <thead className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left px-4 py-3">Rank</th>
                <th className="text-left py-3">Trader</th>
                <th className="text-right px-4 py-3">P&amp;L</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const isMe = address && r.user === address.toLowerCase();
                const pnlClass = r.pnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";
                return (
                  <tr
                    key={r.user}
                    className={`border-b border-border/40 ${
                      isMe ? "bg-[var(--mint)]/8" : "hover:bg-[var(--mint)]/4"
                    } transition-colors`}
                  >
                    <td className="px-4 py-3 text-muted-foreground">
                      <MedalOrRank rank={i + 1} />
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">
                          {r.user.slice(0, 6)}…{r.user.slice(-4)}
                        </span>
                        {isMe && (
                          <span className="text-[9px] uppercase tracking-[0.2em] text-[var(--mint)] font-semibold">
                            You
                          </span>
                        )}
                        {r.isOg && (
                          <span className="text-[9px] uppercase tracking-[0.18em] text-[var(--mint)] font-semibold inline-flex items-center gap-0.5">
                            ★ OG
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-right tabular-nums font-semibold ${pnlClass}`}>
                      {fmtPnl(r.pnl)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60 text-center font-mono">
        Updates every 60s · P&amp;L summed from on-chain fills · ★ OG = first 1000 users with $100k+ volume
      </p>
    </div>
  );
}

function MedalOrRank({ rank }: { rank: number }) {
  if (rank === 1)
    return <span className="text-[#f5c518] font-bold">🥇 1</span>;
  if (rank === 2)
    return <span className="text-[#b0b0b0] font-bold">🥈 2</span>;
  if (rank === 3)
    return <span className="text-[#cd7f32] font-bold">🥉 3</span>;
  return <span>{rank}</span>;
}
