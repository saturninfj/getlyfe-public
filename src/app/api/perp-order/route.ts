import { NextResponse } from "next/server";
import { ExchangeClient, HttpTransport, InfoClient } from "@nktkas/hyperliquid";
import { privateKeyToAccount } from "viem/accounts";
import { isHex } from "viem";
import { logTrade } from "@/lib/trade-log";
import {
  getReferrerOf,
  creditReferralEarning,
  REFERRAL_EARN_PCT,
} from "@/lib/referral";
import { verifyAgentOwnership } from "@/lib/hl-agent-verify";
import { limit, tooMany } from "@/lib/ratelimit";
import { hlOrderAccepted } from "@/lib/hl-result";

// Perp order endpoint. Resolves coin name → asset id via HL info, optionally
// updates leverage + margin mode before placing the order.

export const runtime = "nodejs";

type Body = {
  privateKey: string;
  accountAddress: string;
  coin: string; // e.g. "BTC" or "xyz:NVDA"
  isBuilder: boolean;
  isBuy: boolean;
  size: number; // base asset size
  limitPx: number | null;
  leverage: number;
  marginMode: "cross" | "isolated";
  reduceOnly?: boolean;
  tpPx?: number | null;
  slPx?: number | null;
  // Time-in-force. Optional — server falls back to Ioc for market, Gtc for limit
  // if absent. "Alo" = add-liquidity-only (post-only, rejected if it would cross).
  tif?: "Gtc" | "Ioc" | "Alo";
  // For metrics logging only. Client knows the user's intended USD size at
  // submit time; server can't reliably derive it for market orders (px is
  // an aggressive IOC cap, not a real fill price). Optional — omit and
  // logging falls back to size × limitPx (limit) or 0 (market).
  notionalUsd?: number;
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
  if (!body.coin || body.size <= 0 || body.leverage < 1) {
    return NextResponse.json({ error: "invalid params" }, { status: 400 });
  }
  const rl = await limit("perp-order", req, body.accountAddress);
  if (!rl.ok) return tooMany(rl.retryAfter);

  const wallet = privateKeyToAccount(body.privateKey as `0x${string}`);
  // Confirm the agent actually belongs to the claimed main account before
  // attributing trade-log volume / crediting referrers to it.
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

  // Resolve asset id + szDecimals from coin name
  let assetId: number;
  let szDecimals: number;
  let onlyIsolated = false;
  let maxLeverage = 50;
  try {
    const meta = body.isBuilder
      ? await info.meta({ dex: "xyz" })
      : await info.meta();
    const idx = meta.universe.findIndex((u) => u.name === body.coin);
    if (idx < 0) {
      return NextResponse.json(
        { error: `coin ${body.coin} not found in universe` },
        { status: 400 }
      );
    }
    // For HIP-3 builder dex, HL uses 100_000 + dex_index*10_000 + idx convention.
    // For XYZ which is dex 1, asset id = 110_000 + idx. For native HL, asset id = idx.
    assetId = body.isBuilder ? 110000 + idx : idx;
    const asset = meta.universe[idx];
    szDecimals = asset.szDecimals;
    onlyIsolated = !!asset.onlyIsolated;
    maxLeverage = asset.maxLeverage ?? 50;
  } catch (e) {
    return NextResponse.json(
      { error: `meta lookup failed: ${(e as Error).message}` },
      { status: 500 }
    );
  }

  // Coerce margin mode + leverage to what HL will actually accept.
  // - Many HIP-3 assets (stocks like xyz:HOOD, xyz:PURRDAT, etc) are
  //   onlyIsolated=true / marginMode=noCross. Sending isCross:true → HL
  //   rejects. Force isolated regardless of what the client asked.
  // - Some assets cap leverage below the slider max — clamp to maxLeverage
  //   so the user doesn't see a generic 422.
  const effectiveMarginMode: "cross" | "isolated" = onlyIsolated
    ? "isolated"
    : body.marginMode;
  const effectiveLeverage = Math.min(body.leverage, maxLeverage);

  // Update leverage + margin mode. If the user already has an open position
  // in the asset with a different leverage / margin mode, HL rejects. Bail
  // and surface the conflict.
  try {
    await exchange.updateLeverage({
      asset: assetId,
      isCross: effectiveMarginMode === "cross",
      leverage: effectiveLeverage,
    });
  } catch (e) {
    const msg = (e as Error).message || "";
    const coercionNote =
      onlyIsolated && body.marginMode === "cross"
        ? ` (this asset requires isolated margin)`
        : "";
    return NextResponse.json(
      {
        error: `Can't set ${effectiveLeverage}× on ${body.coin}${coercionNote}: ${msg}. Close any existing ${body.coin} position first, then retry.`,
      },
      { status: 400 }
    );
  }

  // Builder fee config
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

  // HL price rule: prices may have up to 5 significant figures AND no more
  // than (MAX_DECIMALS − szDecimals) decimal places — where MAX_DECIMALS = 6
  // for perps. Integer prices are always allowed regardless of sig figs.
  function formatHlPrice(value: number): string {
    const maxDecimals = Math.max(0, 6 - szDecimals);
    const intDigits = Math.floor(Math.log10(Math.abs(value))) + 1;
    if (intDigits >= 5) {
      // ≥5 integer digits — round to integer (always valid)
      return Math.round(value).toString();
    }
    const allowedDecimals = Math.min(maxDecimals, 5 - intDigits);
    const factor = Math.pow(10, allowedDecimals);
    return (Math.round(value * factor) / factor).toFixed(allowedDecimals);
  }

  // Market order = aggressive IOC near mid; Limit = honor user price.
  // Cap = mid × 1.05 (buy) / 0.95 (sell): well inside HL's 95%-deviation
  // band AND keeps the limit close enough to mark that HL doesn't reserve
  // worst-case margin against the cap. 5% slippage is plenty to cross any
  // liquid orderbook on an IOC.
  const isMarket = body.limitPx === null;
  let px: string;
  if (isMarket) {
    let midStr: string | undefined;
    try {
      const mids = (await (body.isBuilder
        ? info.allMids({ dex: "xyz" })
        : info.allMids())) as Record<string, string>;
      midStr = mids[body.coin];
    } catch (e) {
      console.warn("allMids fetch failed:", (e as Error).message);
    }
    if (!midStr || !Number.isFinite(parseFloat(midStr))) {
      return NextResponse.json(
        { error: `no live mid for ${body.coin} — cannot derive market price` },
        { status: 500 }
      );
    }
    const mid = parseFloat(midStr);
    px = formatHlPrice(body.isBuy ? mid * 1.05 : mid * 0.95);
  } else {
    px = formatHlPrice(body.limitPx!);
  }
  // Market orders must be IOC (the aggressive px would never rest at limit).
  // Limit orders accept caller's TIF — default Gtc, allow Alo (post-only) or Ioc.
  const tif: "Gtc" | "Ioc" | "Alo" = isMarket
    ? "Ioc"
    : body.tif && ["Gtc", "Ioc", "Alo"].includes(body.tif)
      ? body.tif
      : "Gtc";
  // HL serde rejects (422) any size with more decimals than the asset's
  // szDecimals. Round down to the allowed precision; user gets at-most their
  // requested size, never a 422. Add a tiny epsilon to absorb float drift —
  // e.g. closing 100% of a 0.00014 position computes 0.000139999… in JS,
  // which would floor to 0.00013 and leave 0.00001 dust behind.
  const sizeFactor = Math.pow(10, szDecimals);
  const sizeRounded = Math.floor(body.size * sizeFactor + 1e-9) / sizeFactor;
  if (sizeRounded <= 0) {
    return NextResponse.json(
      {
        error: `size ${body.size} rounds to 0 at ${szDecimals} decimals (min size = ${1 / sizeFactor})`,
      },
      { status: 400 }
    );
  }
  const sizeStr = sizeRounded.toFixed(szDecimals);

  // Build orders: main + optional TP/SL trigger orders.
  // TP/SL fire after main fill, opposite side, reduceOnly. Linked via grouping.
  const hasTp = body.tpPx != null && body.tpPx > 0;
  const hasSl = body.slPx != null && body.slPx > 0;
  const willGroup = !body.reduceOnly && (hasTp || hasSl);

  type OrderSpec = {
    a: number;
    b: boolean;
    p: string;
    s: string;
    r: boolean;
    t: { limit: { tif: "Gtc" | "Ioc" | "Alo" } } | { trigger: { isMarket: boolean; triggerPx: string; tpsl: "tp" | "sl" } };
  };

  const orders: OrderSpec[] = [
    {
      a: assetId,
      b: body.isBuy,
      p: px,
      s: sizeStr,
      r: !!body.reduceOnly,
      t: { limit: { tif } },
    },
  ];

  if (willGroup && hasTp) {
    orders.push({
      a: assetId,
      b: !body.isBuy, // opposite side closes
      p: body.isBuy ? "0.0001" : "1000000000", // aggressive on close (market-style)
      s: sizeStr,
      r: true,
      t: { trigger: { isMarket: true, triggerPx: body.tpPx!.toString(), tpsl: "tp" } },
    });
  }
  if (willGroup && hasSl) {
    orders.push({
      a: assetId,
      b: !body.isBuy,
      p: body.isBuy ? "0.0001" : "1000000000",
      s: sizeStr,
      r: true,
      t: { trigger: { isMarket: true, triggerPx: body.slPx!.toString(), tpsl: "sl" } },
    });
  }

  const orderParams = {
    orders,
    grouping: willGroup ? "positionTpsl" : ("na" as const),
    builder,
  } as const;
  try {
    const result = await exchange.order(orderParams);
    // Gate volume/fee accounting on HL actually accepting the order. Without
    // this guard a per-leg HL error (returned as 200 with status: 'ok' but
    // statuses:[{error}]) would still bump trade-log volume + credit referral
    // earnings → admin metrics + leaderboard inflation.
    const accepted = hlOrderAccepted(result);
    const notional =
      typeof body.notionalUsd === "number" && Number.isFinite(body.notionalUsd)
        ? body.notionalUsd
        : !isMarket && body.limitPx
          ? body.size * body.limitPx
          : 0;
    const feeRate = builderFeeTenthsBps ? builderFeeTenthsBps / 100_000 : 0;
    const builderFee = notional * feeRate;
    if (accepted) {
      void logTrade({
        user: body.accountAddress.toLowerCase(),
        coin: body.coin,
        side: body.isBuy ? "buy" : "sell",
        notional,
        fee: builderFee,
        ts: Date.now(),
        kind: "perp",
      });
      // Referral credit: 10% of builder fee to whoever referred this user.
      void (async () => {
        try {
          const referrer = await getReferrerOf(body.accountAddress);
          if (referrer && builderFee > 0) {
            await creditReferralEarning(
              referrer,
              builderFee * REFERRAL_EARN_PCT,
            );
          }
        } catch {}
      })();
    }
    return NextResponse.json({
      ok: true,
      result,
      assetId,
      leverageApplied: effectiveLeverage,
      marginMode: effectiveMarginMode,
      marginModeCoerced:
        effectiveMarginMode !== body.marginMode ? "isolated-only asset" : null,
      tpAttached: willGroup && hasTp,
      slAttached: willGroup && hasSl,
    });
  } catch (e) {
    const msg = (e as Error).message || "order failed";
    // Log to server-side observability only — never leak internal params to
    // the client. Strip privateKey before logging just in case it ever lands
    // in a structured trace.
    console.error("[perp-order] HL error:", msg, {
      coin: body.coin,
      isBuilder: body.isBuilder,
      leverage: body.leverage,
      marginMode: body.marginMode,
      size: body.size,
      builderFeeTenthsBps,
    });

    // Actionable hint when a HIP-3 trade fails with insufficient margin —
    // most often the user just hasn't enabled DEX abstraction yet, and their
    // funds are sitting in native HL while xyz / vntl / etc maintain
    // separate USDC subaccounts.
    if (
      body.isBuilder &&
      /insufficient margin/i.test(msg)
    ) {
      return NextResponse.json(
        {
          error:
            `${msg}. ${body.coin} lives on a separate HIP-3 dex from native HL — ` +
            "enable DEX abstraction in Settings (one signature) so your funds " +
            "auto-route to xyz trades.",
          needsDexAbstraction: true,
        },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
