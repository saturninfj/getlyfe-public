import { NextResponse } from "next/server";
import { computePoints, summarizeFills, fmtPoints } from "@/lib/points";

export const runtime = "nodejs";
export const revalidate = 60;

// Compute points for a wallet from HL userFills.
// GET /api/points?address=0x...
export async function GET(req: Request) {
  const url = new URL(req.url);
  const address = url.searchParams.get("address");
  if (!address || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return NextResponse.json({ error: "invalid address" }, { status: 400 });
  }

  try {
    const r = await fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "userFills",
        user: address.toLowerCase(),
      }),
    });
    const fills = (await r.json()) as { px: string; sz: string; time: number }[];
    const summary = summarizeFills(Array.isArray(fills) ? fills : []);
    const points = computePoints(summary);
    return NextResponse.json({
      address: address.toLowerCase(),
      summary,
      points,
      formatted: {
        base: fmtPoints(points.basePoints),
        total: fmtPoints(points.multipliedPoints),
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "fetch failed" },
      { status: 500 }
    );
  }
}
