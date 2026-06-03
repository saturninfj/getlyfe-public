import { NextResponse } from "next/server";
import { generateReferralCode, isValidHandle } from "@/lib/referral";
import { limit, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";

const HL_API = "https://api.hyperliquid.xyz/info";
const MIN_DEPOSIT_USD = 10;

async function fetchTotalUsdc(address: string): Promise<number> {
  try {
    const r = await fetch(HL_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "spotClearinghouseState",
        user: address.toLowerCase(),
      }),
    });
    if (!r.ok) return 0;
    const d = (await r.json()) as { balances?: Array<{ coin: string; total: string }> };
    const usdc = d.balances?.find((b) => b.coin === "USDC");
    return usdc ? Number(usdc.total) || 0 : 0;
  } catch {
    return 0;
  }
}

export async function POST(req: Request) {
  let body: { address?: string; handle?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const address = (body.address || "").toLowerCase();
  const handle = (body.handle || "").trim();
  if (!/^0x[a-f0-9]{40}$/.test(address)) {
    return NextResponse.json({ error: "invalid address" }, { status: 400 });
  }
  if (!isValidHandle(handle)) {
    return NextResponse.json(
      { error: "Handle must be 3–20 chars, alphanumeric / - / _" },
      { status: 400 }
    );
  }
  const rl = await limit("referral-generate", req, address);
  if (!rl.ok) return tooMany(rl.retryAfter);

  // Gate: must have ≥$10 USDC in spot. Server-side check so the client
  // can't bypass via JS.
  const usdc = await fetchTotalUsdc(address);
  if (usdc < MIN_DEPOSIT_USD) {
    return NextResponse.json(
      {
        error: `Need $${MIN_DEPOSIT_USD}+ USDC in your account to generate a referral code (current: $${usdc.toFixed(2)})`,
      },
      { status: 403 }
    );
  }

  const result = await generateReferralCode(address, handle);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, handle: handle.toLowerCase() });
}
