import { headers } from "next/headers";
import { CopyButton } from "@/components/copy-button";
import { Positions } from "@/components/positions-cell";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type TraderRow = {
  address: string;
  totalPosition: number;
  positions: { coin: string; size: number; entryNtl: number }[];
  lastTradeTime: number | null;
  totalVolume7d: number;
};

type Resp = {
  traders: TraderRow[];
  generatedAt: number;
  sampledAddresses: number;
  activeOutcomes: number;
};

async function loadScreener(): Promise<Resp> {
  // Resolve absolute URL for server-side fetch (Vercel + local)
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("host") ?? "localhost:3000";
  const r = await fetch(`${proto}://${host}/api/screener`, {
    cache: "no-store",
  });
  if (!r.ok) throw new Error("screener fetch failed");
  return r.json();
}

export default async function ScreenerPage() {
  const data = await loadScreener();

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)]">
          The watchlist
        </div>
        <h1 className="text-5xl font-medium mint-text">
          Top whales
        </h1>
        <p className="text-muted-foreground">
          Top {data.traders.length} traders by total open position across HIP-4
          outcome markets · active in last 7 days · sampled from{" "}
          {data.sampledAddresses} recent counterparties.
        </p>
      </div>

      {data.traders.length === 0 ? (
        <div className="term-card rounded-xl p-16 text-center">
          <p className="text-muted-foreground">
            No active traders yet. Markets are still warming up.
          </p>
        </div>
      ) : (
        <div className="term-card rounded-xl overflow-hidden">
          <div className="grid grid-cols-[40px_1fr_1.2fr_140px_120px_60px] gap-4 px-4 py-3 border-b border-[var(--mint)]/15 text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
            <span>#</span>
            <span>Wallet</span>
            <span>Open positions</span>
            <span className="text-right">Volume 7d</span>
            <span className="text-right">Last trade</span>
            <span></span>
          </div>
          {data.traders.map((t, i) => (
            <Row key={t.address} rank={i + 1} t={t} />
          ))}
        </div>
      )}

      <p className="text-[10px] text-muted-foreground/60 text-center">
        Updated {new Date(data.generatedAt).toUTCString().slice(17, 25)} UTC ·
        cached 30s · derived from public Hyperliquid info endpoints
      </p>
    </div>
  );
}

function Row({ rank, t }: { rank: number; t: TraderRow }) {
  return (
    <div className="grid grid-cols-[40px_1fr_1.2fr_140px_120px_60px] gap-4 px-4 py-3 border-b border-border/40 hover:bg-[var(--mint)]/5 transition-colors text-sm font-mono">
      <span className="text-[var(--mint)] font-semibold">
        {String(rank).padStart(2, "0")}
      </span>
      <Wallet addr={t.address} />
      <Positions positions={t.positions} />
      <span className="text-right text-foreground/80">
        ${t.totalVolume7d.toLocaleString("en-US", { maximumFractionDigits: 0 })}
      </span>
      <span className="text-right text-muted-foreground text-xs">
        {t.lastTradeTime ? relativeTime(t.lastTradeTime) : "—"}
      </span>
      <a
        href={`https://app.hyperliquid.xyz/u/${t.address}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[var(--mint)]/60 hover:text-[var(--mint)] text-right text-xs"
      >
        ↗
      </a>
    </div>
  );
}

function Wallet({ addr }: { addr: string }) {
  // Server component — copy button needs client island
  return (
    <span className="flex items-center gap-2">
      <span className="text-foreground/90">
        {addr.slice(0, 6)}…{addr.slice(-4)}
      </span>
      <CopyButton text={addr} />
    </span>
  );
}

function relativeTime(ms: number): string {
  const diff = Date.now() - ms;
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}
