import { NextResponse } from "next/server";
import {
  getReferralUser,
  getReferralEarnings,
  getReferrerOf,
  REFERRAL_EARN_PCT,
} from "@/lib/referral";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const address = (url.searchParams.get("address") || "").toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(address)) {
    return NextResponse.json({ error: "invalid address" }, { status: 400 });
  }
  const [user, earnings, referrer] = await Promise.all([
    getReferralUser(address),
    getReferralEarnings(address),
    getReferrerOf(address),
  ]);
  return NextResponse.json({
    user, // { handle, createdAt } or null
    earnings, // { earned, claimed, available }
    referrer, // referrer address or null
    pct: REFERRAL_EARN_PCT,
  });
}
