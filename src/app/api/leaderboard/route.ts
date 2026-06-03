import { NextResponse } from "next/server";
import { getLeaderboard } from "@/lib/trade-log";
import { limit, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rl = await limit("leaderboard", req);
  if (!rl.ok) return tooMany(rl.retryAfter);
  const rows = await getLeaderboard();
  return NextResponse.json({ rows });
}
