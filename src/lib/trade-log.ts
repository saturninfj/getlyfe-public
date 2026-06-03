/**
 * Trade event log — Upstash Redis via REST API. Zero-SDK; just fetch.
 * Used to populate /admin dashboard with user-level metrics that HL
 * doesn't aggregate for us (DAU, leaderboard, volume time-series).
 *
 * Env (accepts either naming scheme):
 *   KV_REST_API_URL / KV_REST_API_TOKEN        — Vercel Marketplace Upstash
 *   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN — direct Upstash signup
 *
 * If either pair is missing, all functions silently no-op so order
 * endpoints never break on logging failure.
 */

const URL_BASE = (
  process.env.KV_REST_API_URL ??
  process.env.UPSTASH_REDIS_REST_URL ??
  ""
).replace(/\/$/, "");
const TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const ENABLED = !!(URL_BASE && TOKEN);

// Keys / list caps.
const KEY_TRADES = "getlyfe:trades";        // LIST of TradeEvent JSON, newest first
const KEY_USERS = "getlyfe:users";          // SET of unique user addresses
const KEY_DAU_PREFIX = "getlyfe:dau:";      // SET per UTC day → addresses
const KEY_VOL_PREFIX = "getlyfe:vol:";      // INCRBYFLOAT per UTC day → notional
const MAX_TRADES = 5000;                    // rolling window — keep last N
const DAU_TTL_SECONDS = 60 * 60 * 24 * 60;  // 60 days

export type TradeEvent = {
  user: string;        // lowercase EVM address
  coin: string;        // e.g. "BTC", "xyz:NVDA"
  side: "buy" | "sell";
  notional: number;    // USDC value of position opened
  fee: number;         // builder fee USDC (0.0002 × notional)
  ts: number;          // ms epoch
  kind: "perp" | "outcome";
};

async function pipeline(commands: (string | number)[][]): Promise<unknown[] | null> {
  if (!ENABLED) return null;
  try {
    const r = await fetch(`${URL_BASE}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      cache: "no-store",
    });
    if (!r.ok) return null;
    return (await r.json()) as unknown[];
  } catch {
    return null;
  }
}

async function cmd(args: (string | number)[]): Promise<unknown | null> {
  if (!ENABLED) return null;
  try {
    const r = await fetch(`${URL_BASE}/${args.map(encodeURIComponent).join("/")}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}` },
      cache: "no-store",
    });
    if (!r.ok) return null;
    const data = (await r.json()) as { result?: unknown };
    return data?.result ?? null;
  } catch {
    return null;
  }
}

function utcDayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Log a trade. Silent fail — never throws. Called from order API success path. */
export async function logTrade(ev: TradeEvent): Promise<void> {
  if (!ENABLED) return;
  const lower = ev.user.toLowerCase();
  const day = utcDayKey(ev.ts);
  // Pipelined batch — single round trip.
  await pipeline([
    ["LPUSH", KEY_TRADES, JSON.stringify({ ...ev, user: lower })],
    ["LTRIM", KEY_TRADES, 0, MAX_TRADES - 1],
    ["SADD", KEY_USERS, lower],
    ["SADD", `${KEY_DAU_PREFIX}${day}`, lower],
    ["EXPIRE", `${KEY_DAU_PREFIX}${day}`, DAU_TTL_SECONDS],
    ["INCRBYFLOAT", `${KEY_VOL_PREFIX}${day}`, ev.notional.toString()],
    ["EXPIRE", `${KEY_VOL_PREFIX}${day}`, DAU_TTL_SECONDS],
  ]);
}

/** Recent trades, newest first. */
export async function getRecentTrades(limit = 100): Promise<TradeEvent[]> {
  if (!ENABLED) return [];
  const out = await cmd(["LRANGE", KEY_TRADES, "0", String(limit - 1)]);
  if (!Array.isArray(out)) return [];
  const events: TradeEvent[] = [];
  for (const raw of out) {
    try {
      events.push(JSON.parse(String(raw)) as TradeEvent);
    } catch {}
  }
  return events;
}

export async function getTotalUsers(): Promise<number> {
  if (!ENABLED) return 0;
  const out = await cmd(["SCARD", KEY_USERS]);
  return typeof out === "number" ? out : 0;
}

export async function getDailyActive(day: string): Promise<number> {
  if (!ENABLED) return 0;
  const out = await cmd(["SCARD", `${KEY_DAU_PREFIX}${day}`]);
  return typeof out === "number" ? out : 0;
}

export async function getDailyVolume(day: string): Promise<number> {
  if (!ENABLED) return 0;
  const out = await cmd(["GET", `${KEY_VOL_PREFIX}${day}`]);
  if (typeof out === "string") return parseFloat(out) || 0;
  if (typeof out === "number") return out;
  return 0;
}

/** Aggregate metrics for the admin dashboard. Walks the recent-trades
 *  list (capped at MAX_TRADES) for leaderboard + 24h volume + 24h fee. */
export type AdminMetrics = {
  totalUsers: number;
  vol24h: number;
  fee24h: number;
  dau: number;
  wau: number;
  mau: number;
  leaderboard: Array<{ user: string; notional: number; trades: number }>;
  series7d: Array<{ day: string; vol: number; users: number }>;
};

export async function getAdminMetrics(): Promise<AdminMetrics> {
  if (!ENABLED) {
    return {
      totalUsers: 0,
      vol24h: 0,
      fee24h: 0,
      dau: 0,
      wau: 0,
      mau: 0,
      leaderboard: [],
      series7d: [],
    };
  }

  const now = Date.now();
  const today = utcDayKey(now);
  const totalUsers = await getTotalUsers();

  // Walk recent trades for leaderboard + 24h aggregates.
  const trades = await getRecentTrades(MAX_TRADES);
  const cutoff24h = now - 24 * 60 * 60 * 1000;
  const cutoffWau = now - 7 * 24 * 60 * 60 * 1000;
  const cutoffMau = now - 30 * 24 * 60 * 60 * 1000;

  let vol24h = 0;
  let fee24h = 0;
  const wauSet = new Set<string>();
  const mauSet = new Set<string>();
  const userTotals = new Map<string, { notional: number; trades: number }>();

  for (const t of trades) {
    if (t.ts >= cutoff24h) {
      vol24h += t.notional;
      fee24h += t.fee;
    }
    if (t.ts >= cutoffWau) wauSet.add(t.user);
    if (t.ts >= cutoffMau) mauSet.add(t.user);
    const cur = userTotals.get(t.user) ?? { notional: 0, trades: 0 };
    cur.notional += t.notional;
    cur.trades += 1;
    userTotals.set(t.user, cur);
  }

  const leaderboard = [...userTotals.entries()]
    .map(([user, v]) => ({ user, notional: v.notional, trades: v.trades }))
    .sort((a, b) => b.notional - a.notional)
    .slice(0, 20);

  // Last 7 days — batch read DAU + vol per day.
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    days.push(utcDayKey(now - i * 24 * 60 * 60 * 1000));
  }
  const series7d = await Promise.all(
    days.map(async (day) => ({
      day,
      vol: await getDailyVolume(day),
      users: await getDailyActive(day),
    }))
  );

  const dau = await getDailyActive(today);

  return {
    totalUsers,
    vol24h,
    fee24h,
    dau,
    wau: wauSet.size,
    mau: mauSet.size,
    leaderboard,
    series7d,
  };
}

export const TRADE_LOG_ENABLED = ENABLED;

/* ─────────────────────────────────────────────────────────────────
   Public leaderboard (user-facing /leaderboard route).
   Window = "24h" | "7d" | "all" — filters trades by ts cutoff.
   P&L summed from HL userFills per user. Cached 60s in-memory.
   ─────────────────────────────────────────────────────────────── */

export type LeaderboardRow = {
  user: string;
  pnl: number;
  trades: number;
  isOg: boolean;
  signupRank: number;
  totalVolume: number;
};

// OG = first 1000 users (by first-trade timestamp) AND cumulative volume ≥ $100k.
const OG_SIGNUP_CAP = 1000;
const OG_VOLUME_THRESHOLD = 100_000;

// In-memory cache for the leaderboard — HL userFills is the source, so we
// avoid hammering them on every page load.
let _lbCache: { ts: number; rows: LeaderboardRow[] } | null = null;
const LB_CACHE_MS = 60_000;

/** Pull all known users from KV, query HL userFills per user, sum closedPnl. */
export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  if (!ENABLED) return [];

  const now = Date.now();
  if (_lbCache && now - _lbCache.ts < LB_CACHE_MS) return _lbCache.rows;

  const trades = await getRecentTrades(MAX_TRADES);
  if (trades.length === 0) return [];

  // Aggregate per-user: first-trade timestamp + cumulative volume (from KV).
  const firstTradeBy = new Map<string, number>();
  const totalVolBy = new Map<string, number>();
  for (const t of trades) {
    const cur = firstTradeBy.get(t.user);
    if (cur === undefined || t.ts < cur) firstTradeBy.set(t.user, t.ts);
    totalVolBy.set(t.user, (totalVolBy.get(t.user) ?? 0) + t.notional);
  }
  // Signup rank: 1-indexed by ascending first-trade timestamp.
  const signupRank = new Map<string, number>();
  [...firstTradeBy.entries()]
    .sort((a, b) => a[1] - b[1])
    .forEach(([u], i) => signupRank.set(u, i + 1));

  const users = [...firstTradeBy.keys()];

  // For each user, fetch HL userFills and sum closedPnl. Cap concurrency.
  const concurrency = 6;
  const rows: LeaderboardRow[] = [];
  for (let i = 0; i < users.length; i += concurrency) {
    const batch = users.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map(async (user) => {
        try {
          const r = await fetch("https://api.hyperliquid.xyz/info", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "userFills", user }),
          });
          if (!r.ok) return null;
          const fills = (await r.json()) as Array<{ closedPnl: string }>;
          let pnl = 0;
          let nTrades = 0;
          for (const f of fills) {
            const v = Number(f.closedPnl);
            if (Number.isFinite(v) && v !== 0) pnl += v;
            nTrades += 1;
          }
          const rank = signupRank.get(user) ?? Infinity;
          const vol = totalVolBy.get(user) ?? 0;
          return {
            user,
            pnl,
            trades: nTrades,
            signupRank: rank,
            totalVolume: vol,
            isOg: rank <= OG_SIGNUP_CAP && vol >= OG_VOLUME_THRESHOLD,
          } satisfies LeaderboardRow;
        } catch {
          return null;
        }
      })
    );
    for (const r of results) if (r) rows.push(r);
  }

  rows.sort((a, b) => b.pnl - a.pnl);
  const top = rows.slice(0, 100);
  _lbCache = { ts: now, rows: top };
  return top;
}
