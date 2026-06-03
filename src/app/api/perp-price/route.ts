import { NextResponse } from "next/server";
import { fetchPerpMetaAndCtxs, fetchBuilderPerpMetaAndCtxs } from "@/lib/hl-api";

export const runtime = "nodejs";
// Live price — never cache.
export const revalidate = 0;
export const dynamic = "force-dynamic";

// Live mark/prevDay price for a perp. Mirrors the SSR seed in
// /perps/[symbol]/page.tsx so the client poller stays consistent.
// GET /api/perp-price?symbol=<fullName>   (fullName may be "<dex>:TICKER" for HIP-3/builder perps)
export async function GET(req: Request) {
  const symbol = new URL(req.url).searchParams.get("symbol");
  if (!symbol) {
    return NextResponse.json({ error: "missing symbol" }, { status: 400 });
  }
  const colon = symbol.indexOf(":");
  const dex = colon > 0 ? symbol.slice(0, colon) : null;
  try {
    const [meta, ctxs] = dex
      ? await fetchBuilderPerpMetaAndCtxs(dex)
      : await fetchPerpMetaAndCtxs();
    const idx = meta.universe.findIndex((u) => u.name === symbol);
    if (idx < 0) {
      return NextResponse.json({ error: "symbol not found" }, { status: 404 });
    }
    const c = ctxs[idx];
    const markPx = Number(c?.markPx) || 0;
    const prevDayPx = Number(c?.prevDayPx) || markPx;
    return NextResponse.json(
      { symbol, markPx, prevDayPx },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
