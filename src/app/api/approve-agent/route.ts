import { NextResponse } from "next/server";

// Forwarder for the approveAgent EIP-712-signed action. Client signs with
// main wallet (via wagmi), we POST to https://api.hyperliquid.xyz/exchange.

export const runtime = "nodejs";

type Body = {
  action: {
    type: "approveAgent";
    hyperliquidChain: string;
    signatureChainId: string;
    agentAddress: string;
    agentName: string;
    nonce: number;
  };
  signature: { r: string; s: string; v: number };
  mainAddress: string;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!body.action || !body.signature || !body.mainAddress) {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  // HL exchange payload structure for user-signed actions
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
    if (data.status === "ok") {
      return NextResponse.json({ ok: true, hl: data });
    }
    return NextResponse.json(
      { error: data.response || JSON.stringify(data) },
      { status: 400 }
    );
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "HL request failed" },
      { status: 500 }
    );
  }
}
