"use client";

import { useEffect, useState } from "react";

/**
 * Sliding-limit safety for new traders.
 *
 * Rules:
 *  - Day 1-7 from first connect: max $100/trade, slippage cap 1%
 *  - Day 8+: max $1000/trade, slippage cap 2%
 *  - After 10 successful trades: option to skip pre-trade confirmation (Pro mode)
 *
 * State persisted in localStorage per wallet/email address.
 */

const KEY_FIRST_USE = "rt:safety:firstUse";
const KEY_TRADE_COUNT = "rt:safety:tradeCount";
const KEY_SKIP_CONFIRM = "rt:safety:skipConfirm";

export interface SafetyLimits {
  maxTradeUsd: number;
  slippageCapBps: number; // basis points (100 = 1%)
  level: "rookie" | "veteran" | "pro";
  canSkipConfirm: boolean;
  skipConfirmActive: boolean; // user opted in
  tradeCount: number;
  daysSinceFirstUse: number;
}

function getFirstUseMs(account: string): number {
  if (typeof window === "undefined") return Date.now();
  const stored = window.localStorage.getItem(`${KEY_FIRST_USE}:${account}`);
  if (stored) return parseInt(stored, 10);
  const now = Date.now();
  window.localStorage.setItem(`${KEY_FIRST_USE}:${account}`, String(now));
  return now;
}

function getTradeCount(account: string): number {
  if (typeof window === "undefined") return 0;
  const stored = window.localStorage.getItem(`${KEY_TRADE_COUNT}:${account}`);
  return stored ? parseInt(stored, 10) : 0;
}

function getSkipConfirm(account: string): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(`${KEY_SKIP_CONFIRM}:${account}`) === "1";
}

export function computeLimits(account: string | null | undefined): SafetyLimits {
  if (!account) {
    return {
      maxTradeUsd: 100,
      slippageCapBps: 100,
      level: "rookie",
      canSkipConfirm: false,
      skipConfirmActive: false,
      tradeCount: 0,
      daysSinceFirstUse: 0,
    };
  }
  const firstUse = getFirstUseMs(account);
  const tradeCount = getTradeCount(account);
  const days = (Date.now() - firstUse) / (1000 * 60 * 60 * 24);
  const skipConfirmActive = getSkipConfirm(account);

  let level: "rookie" | "veteran" | "pro" = "rookie";
  let maxTradeUsd = 100;
  let slippageCapBps = 100; // 1%

  if (days >= 7) {
    level = "veteran";
    maxTradeUsd = 1000;
    slippageCapBps = 200; // 2%
  }
  if (tradeCount >= 10 && days >= 7) {
    level = "pro";
    maxTradeUsd = 10_000;
    slippageCapBps = 300; // 3%
  }

  return {
    maxTradeUsd,
    slippageCapBps,
    level,
    canSkipConfirm: tradeCount >= 10 && days >= 7,
    skipConfirmActive: skipConfirmActive,
    tradeCount,
    daysSinceFirstUse: days,
  };
}

export function incrementTradeCount(account: string): void {
  if (typeof window === "undefined") return;
  const cur = getTradeCount(account);
  window.localStorage.setItem(
    `${KEY_TRADE_COUNT}:${account}`,
    String(cur + 1)
  );
}

export function setSkipConfirm(account: string, on: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    `${KEY_SKIP_CONFIRM}:${account}`,
    on ? "1" : "0"
  );
}

export function useSafetyLimits(account: string | null | undefined): SafetyLimits {
  const [limits, setLimits] = useState<SafetyLimits>(() => computeLimits(account));

  useEffect(() => {
    setLimits(computeLimits(account));
  }, [account]);

  return limits;
}

/**
 * Compute final trade safety check.
 * Returns reason string if trade should be blocked, null if OK.
 */
export function validateTrade(
  costUsd: number,
  slippageBps: number,
  limits: SafetyLimits
): string | null {
  if (costUsd > limits.maxTradeUsd) {
    return `Trade size $${costUsd.toFixed(2)} exceeds your current limit of $${limits.maxTradeUsd}. ${
      limits.level === "rookie"
        ? "Limit unlocks after 7 days."
        : "Complete 10 trades + 7 days to unlock pro mode."
    }`;
  }
  if (slippageBps > limits.slippageCapBps) {
    return `Slippage ${(slippageBps / 100).toFixed(2)}% exceeds cap of ${(limits.slippageCapBps / 100).toFixed(1)}%. Reduce trade size or wait for tighter spreads.`;
  }
  return null;
}

export const PLATFORM_FEE_BPS = 50; // 0.5%

export function computeBreakdown(
  costUsd: number,
  pricePerShare: number,
  side: "YES" | "NO"
) {
  const shares = costUsd / pricePerShare;
  const platformFee = (costUsd * PLATFORM_FEE_BPS) / 10_000;
  const hlFee = costUsd * 0.0005; // ~0.05% taker
  const totalCost = costUsd + platformFee + hlFee;
  const maxWin = shares; // $1 per winning share
  const maxLoss = totalCost;
  return {
    shares,
    platformFee,
    hlFee,
    totalCost,
    maxWin,
    maxLoss,
    netProfit: maxWin - totalCost,
    side,
  };
}
