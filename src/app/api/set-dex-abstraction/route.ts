import { NextResponse } from "next/server";

// Forwarder for userDexAbstraction — signed by user's main wallet, toggles
// HIP-3 DEX abstraction so native HL collateral auto-routes to xyz/etc
// trades. Without this, a user with funds only in native HL gets
// "Insufficient margin" when trying to LONG xyz:HOOD / xyz:CBRS / etc
// because HIP-3 dexes maintain separate USDC subaccounts.

export const runtime = "nodejs";

type Body = {
  action: {
    type: "userDexAbstraction";
    hyperliquidChain: string;
    signatureChainId: string;
    user: string;
    enabled: boolean;
    nonce: number;
  };
  signature: { r: string; s: string; v: number };
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!body.action || !body.signature) {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  const payload = {
    action: body.action,
    nonce: body.action.nonce,
    signature: body.signature,
  };

  try {
    const r = await fetch("https://api.hyperliquid.xyz/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (data.status === "ok") return NextResponse.json({ ok: true, hl: data });
    return NextResponse.json(
      { error: data.response || JSON.stringify(data) },
      { status: 400 },
    );
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "HL request failed" },
      { status: 500 },
    );
  }
}
