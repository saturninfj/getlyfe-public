// POST /api/usd-class-transfer — agent-signed spot ↔ perp USDC transfer.
//
// When a Lite-mode trade needs perp margin but the user's USDC is sitting on
// the spot side (Unified Account not enabled or didn't auto-merge), we
// auto-bridge it server-side before placing the order. Agents can sign
// usdClassTransfer per HL spec.

import { NextResponse } from "next/server";
import { ExchangeClient, HttpTransport } from "@nktkas/hyperliquid";
import { privateKeyToAccount } from "viem/accounts";
import { isHex } from "viem";
import { verifyAgentOwnership } from "@/lib/hl-agent-verify";
import { limit, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";

type Body = {
  privateKey: string;
  accountAddress: string;
  amount: number; // USDC amount to transfer
  toPerp: boolean; // true = spot → perp, false = perp → spot
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!isHex(body.privateKey) || body.privateKey.length !== 66) {
    return NextResponse.json({ error: "invalid privateKey" }, { status: 400 });
  }
  if (!body.accountAddress || !Number.isFinite(body.amount) || body.amount <= 0) {
    return NextResponse.json({ error: "invalid params" }, { status: 400 });
  }

  const rl = await limit("usd-class-transfer", req, body.accountAddress);
  if (!rl.ok) return tooMany(rl.retryAfter);

  const wallet = privateKeyToAccount(body.privateKey as `0x${string}`);
  const verify = await verifyAgentOwnership(wallet.address, body.accountAddress);
  if (!verify.ok) {
    return NextResponse.json({ error: verify.error }, { status: verify.status });
  }

  try {
    const client = new ExchangeClient({
      wallet,
      transport: new HttpTransport(),
    });

    // HL accepts USDC amount as a decimal string with up to 6 dp.
    const amountStr = body.amount.toFixed(6);

    const res = await client.usdClassTransfer({
      amount: amountStr,
      toPerp: body.toPerp,
    });

    return NextResponse.json({ ok: true, hl: res });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "transfer failed" },
      { status: 500 }
    );
  }
}
