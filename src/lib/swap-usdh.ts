/**
 * Internal USDC ↔ USDH swap helper. Used by outcome-lite-panel to inline
 * the swap inside the BUY flow so users with USDC but no USDH don't have
 * to navigate to /portfolio?tab=swap first.
 *
 * Mirrors src/components/swap-panel.tsx semantics 1:1:
 * - HL spot pair "@230" (USDH/USDC), asset id 10230
 * - Base token (USDH) is the order size; quote is USDC
 * - usdc→usdh = BUY (limitPx slightly above ask)
 * - Tight 50 bps slippage cap (stable pair)
 * - IOC TIF — must fill immediately or cancel
 */
import { fetchL2Book, bookBestAsk, bookBestBid, spotAssetId } from "@/lib/hl-api";

const USDH_USDC_PAIR_INDEX = 230;
const ASSET_ID = spotAssetId(USDH_USDC_PAIR_INDEX); // 10230
const USDH_COIN = "@230";
const SLIP_BPS = 50;

export type SwapResult =
  | { ok: true; oid?: number; filled?: number }
  | { ok: false; error: string };

/** Sell `usdhAmount` USDH for USDC. Used by perp entry to top up the USDC
 *  margin pool when a user holds USDH but tries to open a perp position.
 *  Mirror of `buyUsdhWithUsdc` (same pair, opposite side). */
export async function sellUsdhForUsdc({
  privateKey,
  accountAddress,
  usdhAmount,
}: {
  privateKey: string;
  accountAddress: string;
  usdhAmount: number;
}): Promise<SwapResult> {
  if (!Number.isFinite(usdhAmount) || usdhAmount <= 0) {
    return { ok: false, error: "Swap size must be > 0" };
  }
  let refPx: number | null = null;
  try {
    const book = await fetchL2Book(USDH_COIN);
    refPx = bookBestBid(book) ?? bookBestAsk(book);
  } catch (e) {
    return { ok: false, error: `Book fetch failed: ${(e as Error).message}` };
  }
  if (!refPx || refPx <= 0) {
    return { ok: false, error: "USDH/USDC book empty — try again in a moment" };
  }
  const limitPx = Number((refPx * (1 - SLIP_BPS / 10000)).toFixed(4));
  const size = Number(usdhAmount.toFixed(2));

  try {
    const r = await fetch("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        privateKey,
        accountAddress,
        asset: ASSET_ID,
        isBuy: false, // SELL USDH → receive USDC
        size,
        limitPx,
        tif: "Ioc",
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      return { ok: false, error: data.error || "Swap order rejected" };
    }
    const status = data.result?.response?.data?.statuses?.[0];
    if (status?.error) {
      return { ok: false, error: status.error };
    }
    const oid = status?.resting?.oid ?? status?.filled?.oid;
    const filled = status?.filled ? Number(status.filled.totalSz) : undefined;
    return { ok: true, oid, filled };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Buy `targetUsdh` USDH paying with USDC. Returns once HL confirms.
 *  Caller passes the agent's signing private key (already unlocked). */
export async function buyUsdhWithUsdc({
  privateKey,
  accountAddress,
  targetUsdh,
}: {
  privateKey: string;
  accountAddress: string;
  targetUsdh: number;
}): Promise<SwapResult> {
  if (!Number.isFinite(targetUsdh) || targetUsdh <= 0) {
    return { ok: false, error: "Swap size must be > 0" };
  }
  let refPx: number | null = null;
  try {
    const book = await fetchL2Book(USDH_COIN);
    refPx = bookBestAsk(book) ?? bookBestBid(book);
  } catch (e) {
    return { ok: false, error: `Book fetch failed: ${(e as Error).message}` };
  }
  if (!refPx || refPx <= 0) {
    return { ok: false, error: "USDH/USDC book empty — try again in a moment" };
  }
  const limitPx = Number((refPx * (1 + SLIP_BPS / 10000)).toFixed(4));
  // Round target to USDH's 2 decimal places.
  const size = Number(targetUsdh.toFixed(2));

  try {
    const r = await fetch("/api/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        privateKey,
        accountAddress,
        asset: ASSET_ID,
        isBuy: true,
        size,
        limitPx,
        tif: "Ioc",
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      return { ok: false, error: data.error || "Swap order rejected" };
    }
    const status = data.result?.response?.data?.statuses?.[0];
    if (status?.error) {
      return { ok: false, error: status.error };
    }
    const oid = status?.resting?.oid ?? status?.filled?.oid;
    const filled = status?.filled ? Number(status.filled.totalSz) : undefined;
    return { ok: true, oid, filled };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
