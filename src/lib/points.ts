// Points scheme — derived from KV trade log.
//
// Earn rates:
//   1 point per $1 USDC of notional traded (perps + outcomes)
//   Referral bonus: +10% of referee's lifetime points earned
//
// OG multiplier (per-user, not calendar):
//   First 30 days from a user's FIRST trade → 10× ('OG' tier)
//   After that → 1× ('Standard')
//
// Future: redeem 1 point = 1 GETLYFE token (planned 2026 Q4 launch).

export const POINTS_PER_USD = 1;
export const REFERRAL_BPS = 1000; // 10%
export const OG_MULTIPLIER = 10;
export const OG_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** Backwards-compat: PointsClient expects a tier+multiplier given the user's
 *  first-fill timestamp. Now uses per-user 30-day window instead of calendar. */
export function tierFor(joinTs: number | null, nowMs: number = Date.now()): {
  tier: "OG" | "Standard";
  multiplier: number;
} {
  if (joinTs === null) return { tier: "Standard", multiplier: 1 };
  if (nowMs - joinTs < OG_WINDOW_MS) {
    return { tier: "OG", multiplier: OG_MULTIPLIER };
  }
  return { tier: "Standard", multiplier: 1 };
}

/** True if a trade happening at `tradeTimeMs` falls inside the user's
 *  30-day OG window measured from their first trade. */
export function isInOgWindow(
  firstTradeMs: number,
  tradeTimeMs: number = Date.now()
): boolean {
  return tradeTimeMs - firstTradeMs < OG_WINDOW_MS;
}

/** Points earned by a single trade, respecting per-user OG window. */
export function pointsForTrade(
  notional: number,
  tradeTimeMs: number,
  firstTradeMs: number
): number {
  if (!Number.isFinite(notional) || notional <= 0) return 0;
  const multiplier = isInOgWindow(firstTradeMs, tradeTimeMs) ? OG_MULTIPLIER : 1;
  return notional * POINTS_PER_USD * multiplier;
}

/** Days remaining in OG window for a user — UI countdown helper. */
export function ogDaysRemaining(
  firstTradeMs: number,
  nowMs: number = Date.now()
): number {
  const elapsed = nowMs - firstTradeMs;
  if (elapsed >= OG_WINDOW_MS) return 0;
  return Math.ceil((OG_WINDOW_MS - elapsed) / (24 * 60 * 60 * 1000));
}

export type FillSummary = {
  notional: number; // sum of |px*sz| in USDC
  count: number;
  firstFillTime: number | null;
};

export function summarizeFills(
  fills: { px: string; sz: string; time: number }[]
): FillSummary {
  if (fills.length === 0) {
    return { notional: 0, count: 0, firstFillTime: null };
  }
  let notional = 0;
  let firstTime = Infinity;
  for (const f of fills) {
    const ntl = Math.abs(Number(f.px) * Number(f.sz));
    if (Number.isFinite(ntl)) notional += ntl;
    if (f.time < firstTime) firstTime = f.time;
  }
  return {
    notional,
    count: fills.length,
    firstFillTime: firstTime === Infinity ? null : firstTime,
  };
}

export type PointsBreakdown = {
  basePoints: number;
  multipliedPoints: number;
  multiplier: number;
  tier: "OG" | "Standard";
  notional: number;
  firstFillTime: number | null;
};

export function computePoints(summary: FillSummary): PointsBreakdown {
  const base = summary.notional * POINTS_PER_USD;
  const { tier, multiplier } = tierFor(summary.firstFillTime);
  return {
    basePoints: base,
    multipliedPoints: base * multiplier,
    multiplier,
    tier,
    notional: summary.notional,
    firstFillTime: summary.firstFillTime,
  };
}

export function fmtPoints(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return n.toFixed(0);
}
