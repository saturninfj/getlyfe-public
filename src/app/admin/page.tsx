import { redirect } from "next/navigation";
import Link from "next/link";
import { Shield, TrendingUp, Users, DollarSign, BarChart3 } from "lucide-react";
import { readAdminSession, adminConfigured } from "@/lib/admin-auth";
import { getAdminMetrics, TRADE_LOG_ENABLED } from "@/lib/trade-log";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const HL_API = "https://api.hyperliquid.xyz/info";
const BUILDER = (process.env.BUILDER_ADDRESS ?? "").toLowerCase();

// Builder fee rate — tenths-of-bps convention (50 = 0.05%, 20 = 0.02%).
// Server-read so the admin display never drifts from the value the order
// route actually applies. Hardcoded "0.02%" used to live in the JSX from
// an early-dev value; Gin 2026-05-27 caught the mismatch when prod env
// was 50 but the dashboard still showed 0.02%.
const BUILDER_FEE_TENTHS_BPS = Number(
  process.env.BUILDER_FEE_TENTHS_BPS ?? "0",
);
const BUILDER_FEE_PCT = BUILDER_FEE_TENTHS_BPS / 1000; // → 0.05 means 0.05%

type SpotState = {
  balances?: Array<{ coin: string; total: string }>;
};

async function fetchBuilderSpotState(address: string): Promise<SpotState | null> {
  try {
    const r = await fetch(HL_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "spotClearinghouseState", user: address }),
      cache: "no-store",
    });
    if (!r.ok) return null;
    return (await r.json()) as SpotState;
  } catch {
    return null;
  }
}

export default async function AdminPage() {
  if (!adminConfigured()) {
    return (
      <div className="max-w-2xl mx-auto py-16">
        <div className="term-card rounded-2xl p-6 space-y-3">
          <h1 className="text-xl font-semibold">Admin not configured</h1>
          <p className="text-sm text-muted-foreground">
            Set these env vars in Vercel (Production + Preview + Development):
          </p>
          <ul className="text-xs font-mono space-y-1 text-foreground/80">
            <li>ADMIN_ADDRESSES=0x… (comma-separated)</li>
            <li>ADMIN_PASSWORD=your-password</li>
            <li>ADMIN_SESSION_SECRET=random-long-string</li>
          </ul>
        </div>
      </div>
    );
  }

  const session = await readAdminSession();
  if (!session) redirect("/admin/login");

  const [spot, metrics] = await Promise.all([
    BUILDER ? fetchBuilderSpotState(BUILDER) : Promise.resolve(null),
    getAdminMetrics(),
  ]);
  const usdc =
    spot?.balances?.find((b) => b.coin === "USDC")?.total ?? "0";
  const feeBalance = Number(usdc) || 0;
  const maxSeriesVol = Math.max(1, ...metrics.series7d.map((d) => d.vol));

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-full bg-[var(--mint)]/15 border border-[var(--mint)]/40 text-[var(--mint)] flex items-center justify-center">
            <Shield className="size-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)] font-mono">
              Operator dashboard
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Getlyfe admin</h1>
          </div>
        </div>
        <form action="/api/admin/logout" method="post">
          <button
            type="submit"
            className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-[var(--crimson)] font-mono"
          >
            Sign out · {session.address.slice(0, 6)}…{session.address.slice(-4)}
          </button>
        </form>
      </div>

      {/* Top KPI row — populated from Upstash KV trade log */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={<DollarSign className="size-4" />}
          label="Fee balance"
          value={`$${feeBalance.toLocaleString("en-US", { maximumFractionDigits: 2 })}`}
          hint="HL spot USDC on builder · live"
        />
        <Kpi
          icon={<Users className="size-4" />}
          label="Total users"
          value={metrics.totalUsers.toLocaleString()}
          hint={`DAU ${metrics.dau} · WAU ${metrics.wau} · MAU ${metrics.mau}`}
        />
        <Kpi
          icon={<TrendingUp className="size-4" />}
          label="24h volume"
          value={fmtUsd(metrics.vol24h)}
          hint={`Fee 24h ${fmtUsd(metrics.fee24h)}`}
        />
        <Kpi
          icon={<BarChart3 className="size-4" />}
          label="DAU"
          value={metrics.dau.toLocaleString()}
          hint="Unique addresses today (UTC)"
        />
      </div>

      {/* 7-day volume sparkline */}
      <div className="term-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">7-day volume</h2>
          <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
            UTC days
          </span>
        </div>
        <div className="flex items-end gap-2 h-32">
          {metrics.series7d.map((d) => (
            <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5">
              <div className="flex-1 w-full flex items-end">
                <div
                  className="w-full rounded-t-sm bg-[var(--mint)]/40 hover:bg-[var(--mint)]/60 transition-colors"
                  style={{
                    height: `${(d.vol / maxSeriesVol) * 100}%`,
                    minHeight: d.vol > 0 ? "2px" : "0",
                  }}
                  title={`${d.day} · ${fmtUsd(d.vol)} · ${d.users} users`}
                />
              </div>
              <div className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground font-mono">
                {d.day.slice(5)}
              </div>
              <div className="text-[10px] font-mono tabular-nums text-foreground/70">
                {fmtUsdShort(d.vol)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Builder address card */}
      <div className="term-card rounded-2xl p-5 space-y-3">
        <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
          Builder address
        </div>
        <div className="font-mono text-sm break-all">
          {BUILDER || <span className="text-[var(--crimson)]">BUILDER_ADDRESS env not set</span>}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <span>
            Fee rate:{" "}
            <strong className="text-foreground">
              {BUILDER_FEE_TENTHS_BPS > 0
                ? `${BUILDER_FEE_PCT.toFixed(3).replace(/\.?0+$/, "")}%`
                : "0%"}
            </strong>
          </span>
          <span>
            Max approved: <strong className="text-foreground">0.05%</strong>{" "}
            <span className="normal-case tracking-normal text-muted-foreground/70">
              (HL agent hardcap)
            </span>
          </span>
          <span>Withdraw via:{" "}
            <Link
              href="https://app.hyperliquid.xyz"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--mint)] underline normal-case tracking-normal"
            >
              app.hyperliquid.xyz
            </Link>
          </span>
        </div>
      </div>

      {/* Tracking status banner (only shown if KV not configured) */}
      {!TRADE_LOG_ENABLED && (
        <div className="term-card rounded-2xl p-5 space-y-2 border-[var(--crimson)]/40 bg-[var(--crimson)]/5">
          <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--crimson)]">
            KV logging disabled
          </div>
          <h2 className="text-base font-semibold">Trade log env not set</h2>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-2xl">
            Provision an Upstash Redis via Vercel Marketplace (Storage tab →
            Add Upstash Redis → free tier). The client reads either
            <code className="mx-1">KV_REST_API_URL</code> /
            <code className="mx-1">KV_REST_API_TOKEN</code>
            (Vercel-managed) or
            <code className="mx-1">UPSTASH_REDIS_REST_URL</code> /
            <code className="mx-1">UPSTASH_REDIS_REST_TOKEN</code>
            (direct Upstash signup). Metrics populate from the next trade onward.
          </p>
        </div>
      )}

      {/* Leaderboard */}
      <div className="term-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Top traders · all-time</h2>
          <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
            {metrics.leaderboard.length} active
          </span>
        </div>
        {metrics.leaderboard.length === 0 ? (
          <div className="text-xs text-muted-foreground py-8 text-center border border-dashed border-border rounded-md">
            {TRADE_LOG_ENABLED
              ? "Waiting for first trade."
              : "Enable KV logging to populate."}
          </div>
        ) : (
          <table className="w-full font-mono text-xs">
            <thead className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left pb-2 pl-1">Rank</th>
                <th className="text-left pb-2">Address</th>
                <th className="text-right pb-2">Notional</th>
                <th className="text-right pb-2 pr-1">Trades</th>
              </tr>
            </thead>
            <tbody>
              {metrics.leaderboard.map((row, i) => (
                <tr key={row.user} className="border-b border-border/40">
                  <td className="py-2 pl-1 text-muted-foreground">{i + 1}</td>
                  <td className="py-2 text-foreground">
                    {row.user.slice(0, 6)}…{row.user.slice(-4)}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {fmtUsd(row.notional)}
                  </td>
                  <td className="py-2 text-right pr-1 tabular-nums">
                    {row.trades}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function fmtUsd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}
function fmtUsdShort(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  if (n === 0) return "—";
  return `$${n.toFixed(0)}`;
}

function Kpi({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="term-card rounded-2xl p-4 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {label}
        </span>
        <span className="text-[var(--mint)]">{icon}</span>
      </div>
      <div className="font-mono text-2xl font-semibold tabular-nums">{value}</div>
      {hint && (
        <div className="text-[10px] text-muted-foreground/70">{hint}</div>
      )}
    </div>
  );
}
