import { ImageResponse } from "next/og";
import {
  CARD_TEMPLATE_W as TEMPLATE_W,
  CARD_TEMPLATE_H as TEMPLATE_H,
  CARD_BOX as BOX,
  CARD_INK as INK,
  CARD_INK_DIM as INK_DIM,
  CARD_FONT,
  deriveCardFields,
} from "@/lib/share-card";

// get lyfe P&L share card — single Pokémon-TCG holo template (Trump vs bear)
// for ALL formats/cards (win + loss). PnL % colored green/red; the USD $ amount
// is intentionally NOT shown. Pixel font = Nintendo DS BIOS.
//
// Query params:
//   pct    — percentage (signed, e.g. "124" or "-12.5")   [hero number]
//   asset  — coin symbol ("BTC", "xyz:NVDA", "+780", ...)
//   side   — "LONG" | "SHORT" | "YES" | "NO"
//   lev    — leverage int (perps only); omit for outcomes
//   entry  — entry price (optional)
//   exit   — exit / mark price (optional)
//   handle — referral handle (optional)
//   live   — "1" if position still open (MARK vs EXIT label); else closed
//   ctx    — "trade" | "rank" | "lifetime"
//   fmt    — "card" 1080x1440 (default) | "og" 1200x630 | "square" 1080x1080 | "story" 1080x1920
//   pnl    — accepted for backward-compat but UNUSED (USD value removed per Gin)

export const runtime = "edge";

// KV cache helpers — store rendered PNG in Vercel KV so CDN busts (version bumps,
// new deploys) don't cause cold Satori re-renders (~2-5s). KV hit = <50ms.
// Key = sha256(canonical params) so cv/t/tracking params don't affect cache key.
async function kvKey(params: Record<string, string>): Promise<string> {
  const canonical = ["pct","asset","side","lev","entry","exit","handle","ctx","live","fmt"]
    .map(k => `${k}=${params[k] ?? ""}`)
    .join("&");
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,"0")).join("");
  return `pnlcard:${hex.slice(0,32)}`;
}

async function kvGet(key: string): Promise<string | null> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    const r = await fetch(`${url}/get/${key}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const j = await r.json() as { result?: string | null };
    return j.result ?? null;
  } catch { return null; }
}

async function kvSet(key: string, b64: string): Promise<void> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return;
  try {
    // TTL 30 days
    await fetch(`${url}/set/${key}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([b64, "EX", 2592000]),
    });
  } catch { /* non-fatal */ }
}

const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable",
  "Content-Type": "image/png",
};

export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const fmt = (searchParams.get("fmt") ?? "card") as "card" | "og" | "square" | "story";

  // KV cache check — serve from KV if hit, skip cold Satori render
  const cacheParams: Record<string, string> = {};
  for (const k of ["pct","asset","side","lev","entry","exit","handle","ctx","live","fmt"])
    cacheParams[k] = searchParams.get(k) ?? "";
  const cacheKey = await kvKey(cacheParams);
  const cached = await kvGet(cacheKey);
  if (cached) {
    const bytes = Uint8Array.from(atob(cached), c => c.charCodeAt(0));
    return new Response(bytes, { headers: CACHE_HEADERS });
  }
  const width = fmt === "og" ? 1200 : 1080;
  const height =
    fmt === "og" ? 630 : fmt === "story" ? 1920 : fmt === "square" ? 1080 : 1440;

  const pct = Number(searchParams.get("pct") ?? 0);
  const asset = searchParams.get("asset") ?? "BTC";
  const side = (searchParams.get("side") ?? "LONG").toUpperCase();
  const lev = searchParams.get("lev");
  const entry = searchParams.get("entry");
  const exit = searchParams.get("exit");
  const handle = searchParams.get("handle");
  const ctx = searchParams.get("ctx") ?? "trade";
  const isLive = searchParams.get("live") === "1";

  const { move, pctText, pctColor, entryExit, refLine } = deriveCardFields({
    pct,
    asset,
    side,
    lev,
    entry,
    exit,
    handle,
    ctx,
    isLive,
  });

  // Fit the portrait template (contain) centered on a dark canvas for every
  // format; place text inside the cream box mapped into the contained rect.
  const scale = Math.min(width / TEMPLATE_W, height / TEMPLATE_H);
  const cw = TEMPLATE_W * scale;
  const ch = TEMPLATE_H * scale;
  const cx = (width - cw) / 2;
  const cy = (height - ch) / 2;
  const bx = cx + BOX.x0 * cw;
  const by = cy + BOX.y0 * ch;
  const bw = (BOX.x1 - BOX.x0) * cw;
  const bh = (BOX.y1 - BOX.y0) * ch;

  const big = Math.round(cw * CARD_FONT.big); // PnL %
  const mid = Math.round(cw * CARD_FONT.mid); // move
  const sm = Math.round(cw * CARD_FONT.sm); // entry/exit + ref

  const fontData = await fetch(
    new URL("/fonts/Nintendo-DS-BIOS.ttf", origin),
  ).then((r) => r.arrayBuffer());

  // Render then cache in KV for subsequent requests (CDN + KV = double cache)
  const imgResponse = new ImageResponse(
    (
      <div
        style={{
          width: `${width}px`,
          height: `${height}px`,
          display: "flex",
          position: "relative",
          background: "#0a0a0a",
          fontFamily: '"DSBIOS"',
        }}
      >
        {/* Template card (contain, centered) */}
        <div
          style={{
            position: "absolute",
            left: `${cx}px`,
            top: `${cy}px`,
            width: `${cw}px`,
            height: `${ch}px`,
            backgroundImage: `url("${origin}/share/bg-card.png")`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            display: "flex",
          }}
        />
        {/* PnL info inside the cream box */}
        <div
          style={{
            position: "absolute",
            left: `${bx}px`,
            top: `${by}px`,
            width: `${bw}px`,
            height: `${bh}px`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: `${Math.round(bh * 0.05)}px`,
            padding: `0 ${Math.round(bw * 0.05)}px`,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: mid, color: INK, display: "flex" }}>{move}</div>
          <div style={{ fontSize: big, color: pctColor, lineHeight: 1, display: "flex" }}>
            {pctText}
          </div>
          {entryExit && (
            <div style={{ fontSize: sm, color: INK_DIM, display: "flex" }}>{entryExit}</div>
          )}
          <div style={{ fontSize: sm, color: INK, display: "flex" }}>{refLine}</div>
        </div>
      </div>
    ),
    {
      width,
      height,
      fonts: [{ name: "DSBIOS", data: fontData, weight: 400, style: "normal" }],
      headers: CACHE_HEADERS,
    },
  );

  // Write to KV in background (non-blocking) so next request hits KV not Satori
  imgResponse.clone().arrayBuffer().then(buf => {
    const b64 = btoa(String.fromCharCode(...new Uint8Array(buf)));
    return kvSet(cacheKey, b64);
  }).catch(() => {});

  return imgResponse;
}
