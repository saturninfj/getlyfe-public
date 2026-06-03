import { NextResponse } from "next/server";
import {
  fetchOutcomeMeta,
  fetchRecentTrades,
  fetchSpotState,
  fetchUserFills,
  outcomeCoin,
  type RecentTrade,
} from "@/lib/hl-api";

// Top trader screener for HIP-4 outcome markets.
// Strategy:
//   1. Pull recentTrades for every active outcome's YES (+1 side) + NO (+0 side).
//   2. Aggregate unique trader addresses.
//   3. For each address, fetch spotState (positions in +<n>) + userFills (last trade time).
//   4. Filter to traders active in last 7 days.
//   5. Compute total absolute open position across outcome tokens (in shares).
//   6. Sort desc, top 20.

export const dynamic = "force-dynamic";
export const revalidate = 30;
export const runtime = "nodejs";

const CONCURRENCY = 8;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

type TraderRow = {
  address: string;
  totalPosition: number; // sum |size| across all outcome tokens in shares
  positions: { coin: string; size: number; entryNtl: number }[];
  lastTradeTime: number | null;
  totalVolume7d: number; // sum px*sz of fills in last 7d on outcome coins
};

async function pMap<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (true) {
      const idx = i++;
      if (idx >= items.length) break;
      try {
        out[idx] = await fn(items[idx]);
      } catch {
        out[idx] = undefined as R;
      }
    }
  }
  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    worker
  );
  await Promise.all(workers);
  return out;
}

function isOutcomeCoin(coin: string): boolean {
  // outcome spot coins are +<n>, perp/orderbook reference is #<n>
  return coin.startsWith("+") || coin.startsWith("#");
}

function outcomeEncodingFromCoinName(coin: string): number | null {
  const m = coin.match(/^[+#](\d+)$/);
  return m ? Number(m[1]) : null;
}

export async function GET() {
  // 1. Active outcomes
  const markets = await fetchOutcomeMeta();
  const active = markets.filter(
    (m) => !m.spec.expiryDate || m.spec.expiryDate.getTime() > Date.now()
  );
  if (active.length === 0) {
    return NextResponse.json({ traders: [], generatedAt: Date.now() });
  }

  // 2. Pull recent trades per side
  const coins = active.flatMap((m) => [
    outcomeCoin(m.outcome, "YES"),
    outcomeCoin(m.outcome, "NO"),
  ]);
  const tradesBatches = await pMap(coins, CONCURRENCY, async (c) =>
    fetchRecentTrades(c).catch(() => [] as RecentTrade[])
  );
  const trades = tradesBatches.flat();

  // 3. Unique addresses
  const addrSet = new Set<string>();
  for (const t of trades) {
    for (const u of t.users) {
      if (u && u !== "0x0000000000000000000000000000000000000000") {
        addrSet.add(u.toLowerCase());
      }
    }
  }
  const addrs = Array.from(addrSet).slice(0, 80); // cap to avoid hammering

  // 4. Per-address: spotState + recent fills
  const cutoff = Date.now() - SEVEN_DAYS_MS;
  const rows = await pMap(addrs, CONCURRENCY, async (addr) => {
    const [spot, fills] = await Promise.all([
      fetchSpotState(addr).catch(() => ({ balances: [] })),
      fetchUserFills(addr).catch(() => []),
    ]);
    // Outcome positions: balances with coin starting with "+"
    const positions = spot.balances
      .filter((b) => b.coin.startsWith("+") && Math.abs(Number(b.total)) > 0)
      .map((b) => ({
        coin: b.coin,
        size: Number(b.total),
        entryNtl: Number(b.entryNtl) || 0,
      }));
    const totalPosition = positions.reduce(
      (s, p) => s + Math.abs(p.size),
      0
    );

    // Last trade on outcome coin + 7d outcome volume
    const outcomeFills = fills.filter((f) => isOutcomeCoin(f.coin));
    const lastTradeTime =
      outcomeFills.length > 0
        ? Math.max(...outcomeFills.map((f) => f.time))
        : null;
    const totalVolume7d = outcomeFills
      .filter((f) => f.time >= cutoff)
      .reduce((s, f) => s + Number(f.px) * Number(f.sz), 0);

    const row: TraderRow = {
      address: addr,
      totalPosition,
      positions,
      lastTradeTime,
      totalVolume7d,
    };
    return row;
  });

  // 5. Filter active in 7d, sort by position desc, top 20
  const top = rows
    .filter((r): r is TraderRow => r != null)
    .filter(
      (r) =>
        r.lastTradeTime !== null &&
        r.lastTradeTime >= cutoff &&
        r.totalPosition > 0
    )
    .sort((a, b) => b.totalPosition - a.totalPosition)
    .slice(0, 20);

  return NextResponse.json({
    traders: top,
    generatedAt: Date.now(),
    sampledAddresses: addrs.length,
    activeOutcomes: active.length,
  });
}
