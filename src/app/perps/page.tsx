import {
  fetchPerpMetaAndCtxs,
  fetchBuilderPerpMetaAndCtxs,
  fetchPerpDexs,
  categorize,
  shortSymbol,
  type PerpUniverseAsset,
  type PerpAssetContext,
  type PerpCategory,
} from "@/lib/hl-api";
import { PerpsListSwitch } from "@/components/perps/perps-list-switch";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Perps — Trade Crypto, Stocks & Gold on Hyperliquid · get lyfe",
  description:
    "Trade perpetual futures on crypto, stocks (NVDA, TSLA), gold and forex via Hyperliquid. Self-custody, no KYC, deep liquidity.",
  alternates: { canonical: "/perps" },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export type PerpRow = {
  fullName: string;       // e.g. "BTC" or "xyz:NVDA"
  symbol: string;         // e.g. "BTC" or "NVDA"
  category: PerpCategory;
  isBuilder: boolean;     // true = HIP-3 builder dex, false = native HL
  dex: string | null;     // null = native, else dex name (xyz/flx/vntl/...)
  dexFullName?: string;   // e.g. "XYZ", "Felix Exchange"
  maxLeverage: number;
  markPx: number;
  prevDayPx: number;
  dayNtlVlm: number;
  funding: number;
  openInterest: number;
};

export default async function PerpsPage() {
  // Only surface native Hyperliquid + tradexyz (xyz HIP-3 dex). The other
  // HIP-3 dexes (flx, vntl, hyna, km, abcd, cash, para) are kept off the
  // list to keep the universe focused on the two flagships.
  const dexs = await fetchPerpDexs().catch(() => [] as ({ name: string; fullName: string } | null)[]);
  const ALLOWED_DEXES = new Set(["xyz"]);
  const builderDexs: { name: string; fullName: string }[] = [];
  for (const d of dexs) {
    if (d && ALLOWED_DEXES.has(d.name)) builderDexs.push({ name: d.name, fullName: d.fullName });
  }

  const [native, ...builders] = await Promise.all([
    fetchPerpMetaAndCtxs().catch(() => null),
    ...builderDexs.map((d) =>
      fetchBuilderPerpMetaAndCtxs(d.name).catch(() => null)
    ),
  ]);

  const rows: PerpRow[] = [];
  if (native) rows.push(...combine(native[0].universe, native[1], null));
  builderDexs.forEach((dex, i) => {
    const data = builders[i];
    if (data) rows.push(...combine(data[0].universe, data[1], dex.name, dex.fullName));
  });

  // Sort by 24h volume desc by default
  rows.sort((a, b) => b.dayNtlVlm - a.dayNtlVlm);

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)]">
          The terminal
        </div>
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
          Perps · {rows.length.toLocaleString()} markets
        </h1>
      </div>

      <PerpsListSwitch rows={rows} />
    </div>
  );
}

function combine(
  universe: PerpUniverseAsset[],
  ctxs: PerpAssetContext[],
  dex: string | null,
  dexFullName?: string
): PerpRow[] {
  const out: PerpRow[] = [];
  for (let i = 0; i < universe.length; i++) {
    const u = universe[i];
    const c = ctxs[i];
    if (!u || !c) continue;
    const fullName = u.name; // builder dex names already include "<dex>:" prefix
    const symbol = shortSymbol(fullName);
    const markPx = Number(c.markPx);
    if (!Number.isFinite(markPx) || markPx <= 0) continue;
    out.push({
      fullName,
      symbol,
      category: categorize(fullName),
      isBuilder: dex !== null,
      dex,
      dexFullName,
      maxLeverage: u.maxLeverage,
      markPx,
      prevDayPx: Number(c.prevDayPx) || markPx,
      dayNtlVlm: Number(c.dayNtlVlm) || 0,
      funding: Number(c.funding) || 0,
      openInterest: Number(c.openInterest) || 0,
    });
  }
  return out;
}
