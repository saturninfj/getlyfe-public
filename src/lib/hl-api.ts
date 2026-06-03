// Hyperliquid API client. All read endpoints. No keys required.

export const HL_API_BASE = "https://api.hyperliquid.xyz";

export type SideSpec = { name: string };

export type OutcomeMarket = {
  outcome: number;
  name: string; // "Recurring" or arbitrary
  description: string; // pipe-delimited "class:priceBinary|underlying:BTC|expiry:20260504-0600|targetPrice:78213|period:1d"
  sideSpecs: SideSpec[]; // [{name:"Yes"},{name:"No"}]
};

export type Question = {
  question: number;
  name: string;
  description: string; // e.g. "class:priceBucket|underlying:BTC|expiry:...|priceThresholds:78716,81929|period:1d"
  fallbackOutcome: number;
  namedOutcomes: number[];
  settledNamedOutcomes: number[];
};

export type OutcomeMetaResponse = {
  outcomes: OutcomeMarket[];
  questions: Question[];
};

export type MarketSpec = {
  class?: string;
  underlying?: string;
  expiry?: string;
  expiryDate?: Date;
  targetPrice?: number; // priceBinary
  priceThresholds?: number[]; // priceBucket
  period?: string;
  raw: Record<string, string>;
};

export type ParsedMarket = OutcomeMarket & {
  spec: MarketSpec;
};

/** Unified market view — either binary (YES/NO) or multi-outcome (n buckets). */
export type MarketView = {
  id: string; // unique id: "binary:45" or "question:8"
  kind: "binary" | "multi";
  name: string;
  description: string;
  spec: MarketSpec;
  /** For binary: single outcome. For multi: the question's named outcomes (+ optional fallback). */
  outcomes: MarketOutcomeRef[];
  fallbackOutcome?: MarketOutcomeRef;
  questionId?: number;
};

export type MarketOutcomeRef = {
  outcome: number; // outcome ID (used to derive asset)
  label: string; // human readable: "Yes" / "No" / "Below $78,716" / "$78,716 – $81,929" / etc.
  sideSpecs: SideSpec[]; // for binary: 2 sides. For multi outcomes: usually still 2 (Yes/No per outcome)
};

export function parseDescription(description: string): MarketSpec {
  const raw: Record<string, string> = {};
  for (const part of description.split("|")) {
    const idx = part.indexOf(":");
    if (idx === -1) continue;
    raw[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  let expiryDate: Date | undefined;
  if (raw.expiry) {
    // format: YYYYMMDD-HHMM (UTC)
    const m = raw.expiry.match(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})$/);
    if (m) {
      expiryDate = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
    }
  }
  const priceThresholds = raw.priceThresholds
    ? raw.priceThresholds.split(",").map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n))
    : undefined;
  return {
    class: raw.class,
    underlying: raw.underlying,
    expiry: raw.expiry,
    expiryDate,
    targetPrice: raw.targetPrice ? Number(raw.targetPrice) : undefined,
    priceThresholds,
    period: raw.period,
    raw,
  };
}

export function enrichMarket(m: OutcomeMarket): ParsedMarket {
  return { ...m, spec: parseDescription(m.description) };
}

/** Format USD compact, keep precision: 78716 -> "$78.7k", 1500 -> "$1.5k" */
function fmtUsdCompact(n: number): string {
  if (n >= 1_000_000) {
    return `$${(n / 1_000_000).toFixed(2)}m`;
  }
  if (n >= 1000) {
    // Always 1 decimal for k — accurate to $100
    return `$${(n / 1000).toFixed(1)}k`;
  }
  return `$${n.toFixed(0)}`;
}

/** Build human label for a priceBucket outcome index given thresholds. */
function bucketLabel(index: number, thresholds: number[], underlying = ""): string {
  if (thresholds.length === 0) return `Bucket ${index}`;
  const sorted = [...thresholds].sort((a, b) => a - b);
  if (index === 0) return `Below ${fmtUsdCompact(sorted[0])}`;
  if (index === sorted.length) return `Above ${fmtUsdCompact(sorted[sorted.length - 1])}`;
  return `${fmtUsdCompact(sorted[index - 1])} – ${fmtUsdCompact(sorted[index])}`;
}

/**
 * Combine outcomes + questions into unified MarketView list.
 * - Outcomes referenced by a question's namedOutcomes/fallbackOutcome are folded into that question's MarketView (kind=multi).
 * - Standalone binary outcomes (priceBinary etc) become kind=binary.
 */
export function buildMarketViews(
  outcomes: ParsedMarket[],
  questions: Question[]
): MarketView[] {
  const outcomeMap = new Map<number, ParsedMarket>();
  for (const o of outcomes) outcomeMap.set(o.outcome, o);

  // Track which outcome IDs are consumed by a question
  const consumed = new Set<number>();

  const views: MarketView[] = [];

  // First: build multi-outcome views from questions
  for (const q of questions) {
    const spec = parseDescription(q.description);
    const named = q.namedOutcomes
      .map((id) => outcomeMap.get(id))
      .filter((x): x is ParsedMarket => !!x);
    const fallback = outcomeMap.get(q.fallbackOutcome);

    named.forEach((o) => consumed.add(o.outcome));
    if (fallback) consumed.add(fallback.outcome);

    const thresholds = spec.priceThresholds || [];
    const outcomes: MarketOutcomeRef[] = named.map((o) => {
      // Use index from description if present, otherwise rely on array position
      const idxRaw = o.spec.raw?.index;
      const idx = idxRaw !== undefined ? parseInt(idxRaw, 10) : -1;
      const label = idx >= 0 && thresholds.length > 0
        ? bucketLabel(idx, thresholds, spec.underlying)
        : o.name || `Outcome ${o.outcome}`;
      return { outcome: o.outcome, label, sideSpecs: o.sideSpecs };
    });

    // Build a question title
    let title = q.name;
    if (spec.class === "priceBucket" && spec.underlying && thresholds.length > 0) {
      title = `${spec.underlying} price range`;
    }

    views.push({
      id: `question:${q.question}`,
      kind: "multi",
      name: title,
      description: q.description,
      spec,
      outcomes,
      fallbackOutcome: fallback
        ? {
            outcome: fallback.outcome,
            label: "Other (fallback)",
            sideSpecs: fallback.sideSpecs,
          }
        : undefined,
      questionId: q.question,
    });
  }

  // Second: standalone binary outcomes (not consumed)
  for (const o of outcomes) {
    if (consumed.has(o.outcome)) continue;
    // Skip outcomes whose description is "other" — those are unused fallbacks
    if (o.description === "other") continue;
    // Skip outcomes with "index:N" pattern — those are children of questions
    if (/^index:\d+/.test(o.description)) continue;

    let title = o.name;
    if (o.spec.class === "priceBinary" && o.spec.underlying && o.spec.targetPrice) {
      title = `${o.spec.underlying} ≥ ${fmtUsdCompact(o.spec.targetPrice)}`;
    }

    views.push({
      id: `binary:${o.outcome}`,
      kind: "binary",
      name: title,
      description: o.description,
      spec: o.spec,
      outcomes: [
        {
          outcome: o.outcome,
          label: title,
          sideSpecs: o.sideSpecs,
        },
      ],
    });
  }

  return views;
}

// Asset id encoding: 10*outcome + side. Coin name is "#<encoding>".
//
// Per HL HIP-4 spec, the binary outcome's sideSpecs are ordered as:
//   sideSpecs[0] = "Yes"  →  encoding bit = 0
//   sideSpecs[1] = "No"   →  encoding bit = 1
//
// We accept "YES" | "NO" (or 0/1 bit directly) to keep callers explicit.

export type OutcomeSide = "YES" | "NO";

function sideBit(side: OutcomeSide | 0 | 1): 0 | 1 {
  if (side === "YES" || side === 0) return 0;
  return 1;
}

export function outcomeCoin(outcome: number, side: OutcomeSide | 0 | 1): string {
  return `#${10 * outcome + sideBit(side)}`;
}

export function outcomeAssetId(outcome: number, side: OutcomeSide | 0 | 1): number {
  return 100_000_000 + 10 * outcome + sideBit(side);
}

async function postInfo<T>(body: unknown): Promise<T> {
  const r = await fetch(`${HL_API_BASE}/info`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`HL info ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function fetchOutcomeMeta(): Promise<ParsedMarket[]> {
  const data = await postInfo<OutcomeMetaResponse>({ type: "outcomeMeta" });
  return data.outcomes.map(enrichMarket);
}

/** Fetch outcomes + questions and unify into MarketView[]. */
export async function fetchMarketViews(): Promise<MarketView[]> {
  const data = await postInfo<OutcomeMetaResponse>({ type: "outcomeMeta" });
  const parsed = data.outcomes.map(enrichMarket);
  return buildMarketViews(parsed, data.questions || []);
}

export type Level = { px: string; sz: string; n: number };
export type L2Book = { coin: string; time: number; levels: [Level[], Level[]] };

export async function fetchL2Book(coin: string, nSigFigs = 5): Promise<L2Book> {
  return postInfo<L2Book>({ type: "l2Book", coin, nSigFigs });
}

// Mid price helper
export function bookMid(b: L2Book): number | null {
  const bid = b.levels?.[0]?.[0]?.px;
  const ask = b.levels?.[1]?.[0]?.px;
  if (!bid || !ask) return null;
  return (Number(bid) + Number(ask)) / 2;
}

export function bookBestBid(b: L2Book): number | null {
  const px = b.levels?.[0]?.[0]?.px;
  return px ? Number(px) : null;
}

export function bookBestAsk(b: L2Book): number | null {
  const px = b.levels?.[1]?.[0]?.px;
  return px ? Number(px) : null;
}

export type PerpAssetCtx = {
  funding: string;
  openInterest: string;
  prevDayPx: string;
  dayNtlVlm: string;
  premium: string;
  oraclePx: string;
  markPx: string;
  midPx: string;
  impactPxs: [string, string];
  dayBaseVlm: string;
};

export async function fetchPerpMarkPrice(
  symbol: string
): Promise<number | null> {
  const data = await postInfo<
    [{ universe: { name: string }[] }, PerpAssetCtx[]]
  >({ type: "metaAndAssetCtxs" });
  const idx = data[0].universe.findIndex((u) => u.name === symbol);
  if (idx < 0) return null;
  const px = data[1][idx]?.markPx;
  return px ? Number(px) : null;
}

// ============================================================================
// PERP MARKETS (native HL + HIP-3 builder-deployed dexes like XYZ)
// ============================================================================

export type PerpUniverseAsset = {
  name: string;
  szDecimals: number;
  maxLeverage: number;
  onlyIsolated?: boolean;
};

export type PerpMeta = {
  universe: PerpUniverseAsset[];
};

// Native HL crypto perps (BTC, ETH, SOL, ...)
export async function fetchPerpMeta(): Promise<PerpMeta> {
  return postInfo<PerpMeta>({ type: "meta" });
}

// HIP-3 builder dex perps (e.g. dex="xyz" → xyz:NVDA, xyz:GOLD, etc.)
export async function fetchBuilderPerpMeta(dex: string): Promise<PerpMeta> {
  return postInfo<PerpMeta>({ type: "meta", dex });
}

export type PerpAssetContext = {
  funding: string;
  openInterest: string;
  prevDayPx: string;
  dayNtlVlm: string;
  premium: string;
  oraclePx: string;
  markPx: string;
  midPx: string | null;
  impactPxs: [string, string] | null;
  dayBaseVlm: string;
};

// Native HL: returns [meta, contexts[]]
export async function fetchPerpMetaAndCtxs(): Promise<[PerpMeta, PerpAssetContext[]]> {
  return postInfo<[PerpMeta, PerpAssetContext[]]>({ type: "metaAndAssetCtxs" });
}

// HIP-3 builder dex
export async function fetchBuilderPerpMetaAndCtxs(
  dex: string
): Promise<[PerpMeta, PerpAssetContext[]]> {
  return postInfo<[PerpMeta, PerpAssetContext[]]>({
    type: "metaAndAssetCtxs",
    dex,
  });
}

// Discover all HIP-3 perp dexes (slot 0 = null = native)
export type PerpDex = {
  name: string;
  fullName: string;
  deployer: string;
  feeRecipient: string;
};

export async function fetchPerpDexs(): Promise<(PerpDex | null)[]> {
  return postInfo<(PerpDex | null)[]>({ type: "perpDexs" });
}

// User clearinghouse state (for perp positions, margin)
export type PerpPosition = {
  coin: string;
  szi: string; // signed size; +long, -short
  entryPx: string;
  positionValue: string;
  unrealizedPnl: string;
  returnOnEquity: string;
  leverage: { type: "cross" | "isolated"; value: number; rawUsd?: string };
  liquidationPx: string | null;
  marginUsed: string;
  maxLeverage: number;
};

export type ClearinghouseState = {
  marginSummary: {
    accountValue: string;
    totalNtlPos: string;
    totalRawUsd: string;
    totalMarginUsed: string;
  };
  crossMarginSummary: {
    accountValue: string;
    totalNtlPos: string;
    totalRawUsd: string;
    totalMarginUsed: string;
  };
  withdrawable: string;
  assetPositions: { type: "oneWay"; position: PerpPosition }[];
};

export async function fetchClearinghouseState(
  user: string,
  dex?: string
): Promise<ClearinghouseState> {
  const body: Record<string, unknown> = {
    type: "clearinghouseState",
    user: user.toLowerCase(),
  };
  if (dex) body.dex = dex;
  return postInfo<ClearinghouseState>(body);
}

export type OpenOrder = {
  coin: string;
  side: "A" | "B"; // A = sell/ask, B = buy/bid
  limitPx: string;
  sz: string;
  oid: number;
  timestamp: number;
  triggerCondition: string;
  isTrigger: boolean;
  triggerPx: string;
  children: OpenOrder[];
  isPositionTpsl: boolean;
  reduceOnly: boolean;
  orderType: string; // "Limit" | "Stop Limit" | "Take Profit Limit" | "Stop Market" | "Take Profit Market"
  origSz: string;
  tif: "Gtc" | "Ioc" | "Alo" | null;
  cloid: string | null;
};

export async function fetchOpenOrders(
  user: string,
  dex?: string
): Promise<OpenOrder[]> {
  const body: Record<string, unknown> = {
    type: "frontendOpenOrders",
    user: user.toLowerCase(),
  };
  if (dex) body.dex = dex;
  return postInfo<OpenOrder[]>(body);
}

// Categorize perp asset (heuristic on symbol)
export type PerpCategory = "crypto" | "equity" | "index" | "commodity";

const COMMODITY_SYMS = new Set([
  "GOLD",
  "SILVER",
  "PLATINUM",
  "PALLADIUM",
  "COPPER",
  "BRENTOIL",
  "WTIOIL",
  "NATGAS",
  "ALUMINIUM",
]);
const INDEX_SYMS = new Set(["SP500", "XYZ100", "JP225", "KR200"]);

export function categorize(name: string): PerpCategory {
  const sym = name.includes(":") ? name.split(":")[1] : name;
  if (COMMODITY_SYMS.has(sym)) return "commodity";
  if (INDEX_SYMS.has(sym)) return "index";
  // XYZ-prefixed non-commodity/index = equity
  if (name.startsWith("xyz:")) return "equity";
  // Native HL = crypto
  return "crypto";
}

export function shortSymbol(name: string): string {
  return name.includes(":") ? name.split(":")[1] : name;
}

// Recent trades for a coin — includes user addresses
export type RecentTrade = {
  coin: string;
  side: "A" | "B";
  px: string;
  sz: string;
  time: number;
  hash: string;
  tid: number;
  users: [string, string];
};

export async function fetchRecentTrades(coin: string): Promise<RecentTrade[]> {
  return postInfo<RecentTrade[]>({ type: "recentTrades", coin });
}

// Spot meta — token list + universe of pairs
export type SpotToken = {
  name: string;
  index: number;
  szDecimals: number;
  weiDecimals: number;
  isCanonical?: boolean;
};

export type SpotPair = {
  name: string; // "PURR/USDC" or "@230"
  index: number;
  tokens: [number, number]; // [base idx, quote idx]
  isCanonical?: boolean;
};

export type SpotMetaResponse = {
  tokens: SpotToken[];
  universe: SpotPair[];
};

export async function fetchSpotMeta(): Promise<SpotMetaResponse> {
  return postInfo<SpotMetaResponse>({ type: "spotMeta" });
}

// HL spot asset id = 10000 + spot pair index
export function spotAssetId(spotIndex: number): number {
  return 10000 + spotIndex;
}

// Spot balances (incl. outcome token positions like +10, +11)
export type SpotBalance = {
  coin: string;
  token?: number;
  total: string;
  hold: string;
  entryNtl: string;
};

export type SpotClearinghouseState = {
  balances: SpotBalance[];
};

export async function fetchSpotState(
  user: string
): Promise<SpotClearinghouseState> {
  return postInfo<SpotClearinghouseState>({
    type: "spotClearinghouseState",
    user: user.toLowerCase(),
  });
}

// User fills (history)
export type UserFill = {
  coin: string;
  px: string;
  sz: string;
  side: "A" | "B";
  time: number;
  dir: string;
  closedPnl: string;
  oid: number;
  fee?: string;
};

export async function fetchUserFills(user: string): Promise<UserFill[]> {
  return postInfo<UserFill[]>({
    type: "userFills",
    user: user.toLowerCase(),
  });
}

// Recent candles (for chart)
export type Candle = {
  T: number; // close time ms
  c: string; // close
  h: string;
  l: string;
  n: number;
  o: string;
  s: string; // symbol
  t: number; // open time ms
  v: string;
};

export async function fetchCandles(
  coin: string,
  interval: "1m" | "5m" | "15m" | "1h" | "4h" | "1d" = "5m",
  lookbackMs = 24 * 60 * 60 * 1000
): Promise<Candle[]> {
  const endTime = Date.now();
  const startTime = endTime - lookbackMs;
  return postInfo<Candle[]>({
    type: "candleSnapshot",
    req: { coin, interval, startTime, endTime },
  });
}
