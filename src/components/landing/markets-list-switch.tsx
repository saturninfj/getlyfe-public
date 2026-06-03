"use client";

import { useTheme } from "@/components/theme-provider";
import { MarketsExplorer } from "@/components/markets-explorer";
import { MarketsLite } from "@/components/landing/markets-lite";
import type { MarketView } from "@/lib/hl-api";

/** Mode-aware switch — Pro shows the dense MarketsExplorer (search + filter
 *  + grid), Lite shows the phantom-style narrow card stream. */
export function MarketsListSwitch({ markets }: { markets: MarketView[] }) {
  const { mode } = useTheme();
  if (mode === "lite") return <MarketsLite markets={markets} />;
  return <MarketsExplorer markets={markets} />;
}
