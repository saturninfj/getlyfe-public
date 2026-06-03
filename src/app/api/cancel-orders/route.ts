import { NextResponse } from "next/server";
import { ExchangeClient, HttpTransport, InfoClient } from "@nktkas/hyperliquid";
import { privateKeyToAccount } from "viem/accounts";
import { isHex } from "viem";
import { verifyAgentOwnership } from "@/lib/hl-agent-verify";
import { limit, tooMany } from "@/lib/ratelimit";

// Cancel one or more open orders. Resolves coin → asset id, batches the
// cancels into a single HL action.

export const runtime = "nodejs";

type CancelItem = {
  coin: string;
  oid: number;
  isBuilder?: boolean;
};

type Body = {
  privateKey: string;
  accountAddress: string;
  cancels: CancelItem[];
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
  if (!Array.isArray(body.cancels) || body.cancels.length === 0) {
    return NextResponse.json({ error: "no cancels supplied" }, { status: 400 });
  }
  const rl = await limit("cancel-orders", req, body.accountAddress);
  if (!rl.ok) return tooMany(rl.retryAfter);

  const wallet = privateKeyToAccount(body.privateKey as `0x${string}`);
  const verify = await verifyAgentOwnership(wallet.address, body.accountAddress);
  if (!verify.ok) {
    return NextResponse.json({ error: verify.error }, { status: verify.status });
  }
  const transport = new HttpTransport();
  const info = new InfoClient({ transport });
  const exchange = new ExchangeClient({
    wallet,
    transport,
    isTestnet: false,
  });

  // Resolve unique coin → assetId. Native HL uses idx, HIP-3 xyz uses 110000+idx.
  const nativeNeeded = body.cancels.some((c) => !c.isBuilder);
  const xyzNeeded = body.cancels.some((c) => c.isBuilder);
  let nativeMeta = null;
  let xyzMeta = null;
  try {
    if (nativeNeeded) nativeMeta = await info.meta();
    if (xyzNeeded) xyzMeta = await info.meta({ dex: "xyz" });
  } catch (e) {
    return NextResponse.json(
      { error: `meta lookup failed: ${(e as Error).message}` },
      { status: 500 }
    );
  }

  const resolved: { a: number; o: number }[] = [];
  for (const c of body.cancels) {
    const universe = c.isBuilder ? xyzMeta?.universe : nativeMeta?.universe;
    if (!universe) {
      return NextResponse.json(
        { error: `no universe for ${c.coin}` },
        { status: 500 }
      );
    }
    const idx = universe.findIndex((u) => u.name === c.coin);
    if (idx < 0) {
      return NextResponse.json(
        { error: `coin ${c.coin} not found` },
        { status: 400 }
      );
    }
    const a = c.isBuilder ? 110000 + idx : idx;
    resolved.push({ a, o: c.oid });
  }

  try {
    const result = await exchange.cancel({ cancels: resolved });
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "cancel failed" },
      { status: 500 }
    );
  }
}
