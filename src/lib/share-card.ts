// Single source of truth for the P&L share-card layout + field logic.
// Imported by BOTH the edge OG route (src/app/api/share/pnl/route.tsx) and
// the client-side canvas renderer (src/lib/render-pnl-card.ts) so the
// server unfurl image and the in-app preview/download stay pixel-identical.
//
// DS BIOS is a pixel font (ASCII only) — use "x" / "->" not "×" / "→".

// Cache-key version for the server-rendered share images. The edge route
// sets `immutable, s-maxage=1yr`, so the CDN never revalidates a given URL.
// Bumping this changes every image URL → forces a fresh render across the
// CDN (and triggers social platforms to re-crawl the new og:image). Bump
// whenever the template or layout changes.
export const CARD_VERSION = "2";

export const CARD_TEMPLATE_W = 896;
export const CARD_TEMPLATE_H = 1200;

// Cream content box as a fraction of the template card (where text goes).
// y1 expanded from 0.858 → 0.900 to fit 4 lines (move + pct + entryExit + ref)
// without cropping when a closed position adds the entry/exit price line.
export const CARD_BOX = { x0: 0.167, y0: 0.658, x1: 0.837, y1: 0.900 };

export const CARD_INK = "#241a0a"; // dark brown ink, reads on the cream/holo box
export const CARD_INK_DIM = "#6b5836";
export const CARD_WIN = "#0f7d3a";
export const CARD_LOSS = "#bf2419";

// Font sizes as a fraction of the rendered card WIDTH.
export const CARD_FONT = { big: 0.125, mid: 0.052, sm: 0.034 };

export function assetDisplay(asset: string, ctx: string): string {
  if (ctx === "rank") return "RANK";
  if (ctx === "lifetime") return "LIFETIME";
  const a = asset.toUpperCase();
  if (a.includes(":")) return a.split(":").pop() ?? "?";
  return a;
}

export function priceFmt(v: string | number): string {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return String(v);
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: n >= 1000 ? 0 : 4 })}`;
}

export type CardInput = {
  pct: number;
  asset: string;
  side?: string;
  lev?: number | string | null;
  entry?: number | string | null;
  exit?: number | string | null;
  handle?: string | null;
  ctx?: string;
  isLive?: boolean;
};

export type CardFields = {
  move: string;
  pctText: string;
  pctColor: string;
  entryExit: string;
  refLine: string;
};

export function deriveCardFields(i: CardInput): CardFields {
  const ctx = i.ctx ?? "trade";
  const side = (i.side ?? "LONG").toUpperCase();
  const isProfit = i.pct >= 0;
  const ticker = assetDisplay(i.asset, ctx);
  const lev = i.lev != null && i.lev !== "" ? i.lev : null;
  const move =
    ctx === "rank" || ctx === "lifetime"
      ? ticker
      : `${side} ${ticker}${lev ? ` x${lev}` : ""}`;
  const hasEntry = i.entry != null && i.entry !== "";
  const hasExit = i.exit != null && i.exit !== "";
  const entryExit =
    hasEntry && hasExit
      ? `ENTRY ${priceFmt(i.entry!)} -> ${i.isLive ? "MARK" : "EXIT"} ${priceFmt(i.exit!)}`
      : hasEntry
        ? `ENTRY ${priceFmt(i.entry!)}`
        : "";
  return {
    move,
    pctText: `${isProfit ? "+" : ""}${i.pct.toFixed(2)}%`,
    pctColor: isProfit ? CARD_WIN : CARD_LOSS,
    entryExit,
    refLine: i.handle ? `getlyfe.xyz/?ref=${i.handle}` : "getlyfe.xyz",
  };
}
