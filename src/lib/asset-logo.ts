/**
 * Resolve an asset ticker → ordered list of candidate logo URLs.
 *
 * AssetLogo tries them in order; on each onError it advances to the next.
 *
 * Source chain:
 *  1. Hyperliquid native CDN: https://app.hyperliquid.xyz/coins/<TICKER>.svg
 *     Covers every native HL perp (BTC, ETH, SOL, HYPE, ZEC, PEPE, ...).
 *  2. cryptologos.cc (slug map for the same canonical name set, in case
 *     HL CDN ever drops a coin).
 *  3. logo.dev/ticker/<TICKER> — for HIP-3 builder dex (xyz:NVDA, xyz:AAPL).
 *     Optional API token via NEXT_PUBLIC_LOGO_DEV_TOKEN.
 *  4. Empty list → AssetLogo renders deterministic gradient avatar with
 *     ticker initial.
 */

/** Hand-curated slug map for the most likely Hyperliquid perp universe.
 *  Add new tickers as they appear in HL meta. Anything not in the map
 *  falls back to the generated gradient avatar. */
const CRYPTO_SLUGS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  ARB: "arbitrum",
  OP: "optimism",
  AVAX: "avalanche",
  DOGE: "dogecoin",
  MATIC: "polygon",
  LINK: "chainlink",
  DOT: "polkadot",
  BNB: "bnb",
  ADA: "cardano",
  XRP: "xrp",
  LTC: "litecoin",
  ATOM: "cosmos",
  TRX: "tron",
  TON: "toncoin",
  NEAR: "near-protocol",
  APT: "aptos",
  SUI: "sui",
  INJ: "injective",
  TIA: "celestia",
  STRK: "starknet",
  WLD: "worldcoin",
  PEPE: "pepe",
  WIF: "dogwifhat",
  BONK: "bonk1",
  FLOKI: "floki",
  SHIB: "shiba-inu",
  ENA: "ethena-usde",
  JUP: "jupiter-exchange-solana",
  PYTH: "pyth-network",
  JTO: "jito-governance",
  ORDI: "ordinals",
  SEI: "sei",
  RUNE: "thorchain",
  KAS: "kaspa",
  ALGO: "algorand",
  FTM: "fantom",
  ICP: "internet-computer",
  HBAR: "hedera",
  STX: "stacks",
  AAVE: "aave",
  UNI: "uniswap",
  CRV: "curve-dao-token",
  COMP: "compound",
  MKR: "maker",
  SUSHI: "sushiswap",
  LDO: "lido-dao",
  // HL native
  HYPE: "hyperliquid", // may 404; gradient fallback covers it
};

/** Manual overrides for stocks/commodities/indices that logo.dev/ticker
 *  doesn't cover (private companies, futures contract codes, custom
 *  indices). Add ticker → public SVG URL here as we find them.
 *  Wikimedia Commons is the most reliable free source. */
const STOCK_LOGO_OVERRIDES: Record<string, string> = {
  NVDA: "https://upload.wikimedia.org/wikipedia/commons/2/21/Nvidia_logo.svg",
  SPCX: "https://upload.wikimedia.org/wikipedia/commons/d/de/SpaceX-Logo.svg",
  TSLA: "https://upload.wikimedia.org/wikipedia/commons/b/bd/Tesla_Motors.svg",
  AAPL: "https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg",
  GOOGL: "https://upload.wikimedia.org/wikipedia/commons/2/2f/Google_2015_logo.svg",
  META: "https://upload.wikimedia.org/wikipedia/commons/7/7b/Meta_Platforms_Inc._logo.svg",
  MSFT: "https://upload.wikimedia.org/wikipedia/commons/9/96/Microsoft_logo_%282012%29.svg",
  AMZN: "https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg",
  COIN: "https://upload.wikimedia.org/wikipedia/commons/1/1a/Coinbase.svg",
  PLTR: "https://upload.wikimedia.org/wikipedia/commons/e/e2/Palantir_Technologies_logo.svg",
  HOOD: "https://upload.wikimedia.org/wikipedia/commons/c/c9/Robinhood_%28company%29_logo.svg",
  INTC: "https://upload.wikimedia.org/wikipedia/commons/7/7d/Intel_logo_%282006-2020%29.svg",
};

/** Hyperliquid prefixes some perps with "k" for thousand-units (kPEPE, kBONK).
 *  Strip prefix when mapping to the underlying logo. */
function canonicalTicker(raw: string): string {
  const upper = raw.toUpperCase();
  if (upper.startsWith("K") && upper.length > 1 && /^[A-Z]+$/.test(upper.slice(1))) {
    // kPEPE → PEPE, kBONK → BONK. Keep "K", "KAS" untouched.
    if (upper.length >= 4) return upper.slice(1);
  }
  return upper;
}

/** Ordered list of candidate URLs to try. AssetLogo walks them on each
 *  load error; final fallback is the generated gradient avatar. */
export function getAssetLogoUrls(rawTicker: string, isBuilder = false): string[] {
  if (!rawTicker) return [];
  const ticker = canonicalTicker(rawTicker);
  const urls: string[] = [];

  // HIP-3 builder dex (xyz:NVDA, xyz:GOLD, ...). Strip dex prefix.
  if (isBuilder || rawTicker.includes(":")) {
    const stockTicker = rawTicker.split(":").pop()?.toUpperCase() ?? ticker;
    // Manual override first (Wikimedia SVGs for known stocks/companies).
    const override = STOCK_LOGO_OVERRIDES[stockTicker];
    if (override) urls.push(override);
    // logo.dev/ticker fallback (works for public US stock tickers).
    const token = process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN;
    const qs = token ? `?token=${token}` : "";
    urls.push(`https://img.logo.dev/ticker/${stockTicker}${qs}`);
    return urls;
  }

  // 1. Hyperliquid native CDN — broadest crypto coverage by far.
  urls.push(`https://app.hyperliquid.xyz/coins/${ticker}.svg`);

  // 2. cryptologos.cc — only when we have a curated slug.
  const slug = CRYPTO_SLUGS[ticker];
  if (slug) {
    urls.push(`https://cryptologos.cc/logos/${slug}-${ticker.toLowerCase()}-logo.svg?v=040`);
  }

  return urls;
}

/** @deprecated Single-URL form kept for callers that don't need fallback chains. */
export function getAssetLogoUrl(rawTicker: string, isBuilder = false): string | null {
  return getAssetLogoUrls(rawTicker, isBuilder)[0] ?? null;
}

/** Deterministic hue 0-359 from ticker — used by the gradient avatar fallback
 *  so the same coin always gets the same gradient. */
export function tickerHue(ticker: string): number {
  let h = 0;
  for (let i = 0; i < ticker.length; i++) {
    h = (h * 31 + ticker.charCodeAt(i)) >>> 0;
  }
  return h % 360;
}
