import { NextResponse } from "next/server";
import { ExchangeClient, HttpTransport } from "@nktkas/hyperliquid";
import { privateKeyToAccount } from "viem/accounts";
import { isHex } from "viem";
import { logTrade } from "@/lib/trade-log";
import { verifyAgentOwnership } from "@/lib/hl-agent-verify";
import { limit, tooMany } from "@/lib/ratelimit";
import { hlOrderAccepted } from "@/lib/hl-result";

// Trade execution endpoint. Receives the unlocked private key + order intent
// from the client and forwards to Hyperliquid. Server-side never persists keys
// — request lifetime only.

export const runtime = "nodejs"; // viem signing needs Node.js crypto

type OrderBody = {
  privateKey: string;
  accountAddress: string;
  asset: number; // HL asset id (100_000_000 + encoding for outcomes)
  isBuy: boolean;
  size: number; // shares
  limitPx?: number | null; // 0–1 for outcome tokens; null = aggressive market via tight IOC
  tif?: "Gtc" | "Ioc" | "Alo";
};

export async function POST(req: Request) {
  let body: OrderBody;
  try {
    body = (await req.json()) as OrderBody;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  if (!isHex(body.privateKey) || body.privateKey.length !== 66) {
    return NextResponse.json(
      { error: "privateKey must be 0x-prefixed 64 hex chars" },
      { status: 400 }
    );
  }
  if (!isHex(body.accountAddress) || body.accountAddress.length !== 42) {
    return NextResponse.json(
      { error: "accountAddress invalid" },
      { status: 400 }
    );
  }
  if (!Number.isFinite(body.size) || body.size <= 0) {
    return NextResponse.json({ error: "size must be > 0" }, { status: 400 });
  }
  const rl = await limit("outcome-order", req, body.accountAddress);
  if (!rl.ok) return tooMany(rl.retryAfter);

  const wallet = privateKeyToAccount(body.privateKey as `0x${string}`);
  const verify = await verifyAgentOwnership(wallet.address, body.accountAddress);
  if (!verify.ok) {
    return NextResponse.json({ error: verify.error }, { status: verify.status });
  }
  const transport = new HttpTransport(); // mainnet by default
  const exchange = new ExchangeClient({
    wallet,
    transport,
    isTestnet: false,
  });

  // For outcome tokens: market-style means cross the book aggressively.
  // - Buy IOC: limit at 0.99 → fills against best ask up to that price.
  // - Sell IOC: limit at 0.01 → fills against best bid down to that price.
  const aggressivePx = body.isBuy ? 0.99 : 0.01;
  const px = body.limitPx ?? aggressivePx;
  const tif = body.tif ?? (body.limitPx == null ? "Ioc" : "Gtc");

  // Builder fee: charged to user, paid to BUILDER_ADDRESS. Units are
  // tenths-of-basis-points (10 = 0.01% = 1 bps). 20 = 0.02%.
  const builderAddress = process.env.BUILDER_ADDRESS?.toLowerCase();
  const builderFeeTenthsBps = Number(
    process.env.BUILDER_FEE_TENTHS_BPS ?? "0"
  );
  const builder =
    builderAddress &&
    builderAddress.startsWith("0x") &&
    builderFeeTenthsBps > 0
      ? { b: builderAddress as `0x${string}`, f: builderFeeTenthsBps }
      : undefined;

  try {
    const result = await exchange.order({
      orders: [
        {
          a: body.asset,
          b: body.isBuy,
          p: px.toFixed(4),
          s: body.size.toString(),
          r: false,
          t: { limit: { tif } },
        },
      ],
      grouping: "na",
      builder,
    });
    // Only log to admin metrics when HL actually accepted at least one leg.
    // Per-leg HL errors come back as 200 with statuses:[{error}] — without
    // this gate they'd inflate volume + leaderboard.
    const accepted = hlOrderAccepted(result);
    const notional = body.size * px;
    const feeRate = builderFeeTenthsBps ? builderFeeTenthsBps / 100_000 : 0;
    if (accepted) {
      void logTrade({
        user: body.accountAddress.toLowerCase(),
        coin: `outcome:${body.asset}`,
        side: body.isBuy ? "buy" : "sell",
        notional,
        fee: notional * feeRate,
        ts: Date.now(),
        kind: "outcome",
      });
    }
    return NextResponse.json({ ok: true, result, builderFeeApplied: !!builder });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "order failed" },
      { status: 500 }
    );
  }
}
