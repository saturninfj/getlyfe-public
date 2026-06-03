// Feature flags — backed by Vercel Edge Config (server-side) with hardcoded
// defaults as fallback.
//
// Toggle dari Vercel dashboard tanpa redeploy:
//   Project → Settings → Edge Config → Items → set key=value
//
// Usage:
//   import { getFlag } from "@/lib/flags";
//   if (await getFlag("gaslessDepositEnabled")) { ... }
//
// Note: server-side only (Edge Config is RSC/route handler). Untuk client-side
// flags, lewatin via props dari server component atau buat /api/flags route.

import { get } from "@vercel/edge-config";

// Default values when Edge Config not set OR key absent.
// Edit DEFAULTS untuk control behavior fresh deploys.
const DEFAULTS = {
  gaslessDepositEnabled: true,      // EIP-3009 + Pimlico path. Off = fallback EOA-pay-gas.
  unifiedWithdrawEnabled: true,     // Combined Spot+Perp withdraw source.
  acrossDepositEnabled: true,       // Show Across.to cross-chain deposit card.
  preTradeModalEnabled: true,       // Safety pre-trade confirmation modal.
  newMarketsExplorerEnabled: true,  // New markets explorer UI vs legacy list.
  perpTradingEnabled: true,         // /perps routes accessible to users.
} as const;

export type FlagKey = keyof typeof DEFAULTS;
export type FlagValue<K extends FlagKey> = typeof DEFAULTS[K];

const EDGE_CONFIG_AVAILABLE = !!process.env.EDGE_CONFIG;

/**
 * Resolve a feature flag. Edge Config takes priority when configured;
 * falls back to hardcoded default on missing key / fetch error.
 */
export async function getFlag<K extends FlagKey>(key: K): Promise<FlagValue<K>> {
  if (EDGE_CONFIG_AVAILABLE) {
    try {
      const v = await get<FlagValue<K>>(key);
      if (v !== undefined && v !== null) return v;
    } catch {
      // swallow & fallback
    }
  }
  return DEFAULTS[key];
}

/** Sync version when you've already loaded all flags (e.g. via getAllFlags). */
export function defaultFlag<K extends FlagKey>(key: K): FlagValue<K> {
  return DEFAULTS[key];
}

/**
 * Batch fetch all flags. Cheaper than N round-trips for a page that needs many.
 */
export async function getAllFlags(): Promise<typeof DEFAULTS> {
  if (!EDGE_CONFIG_AVAILABLE) return DEFAULTS;
  try {
    const out: Record<string, unknown> = {};
    await Promise.all(
      (Object.keys(DEFAULTS) as FlagKey[]).map(async (k) => {
        const v = await get(k);
        out[k] = v !== undefined && v !== null ? v : DEFAULTS[k];
      }),
    );
    return out as typeof DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export { DEFAULTS as _flagDefaults };
