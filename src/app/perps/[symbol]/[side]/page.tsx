import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  fetchPerpMetaAndCtxs,
  fetchBuilderPerpMetaAndCtxs,
  shortSymbol,
} from "@/lib/hl-api";
import { PerpEntryClient } from "@/components/perps/perp-entry-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string; side: string }>;
}): Promise<Metadata> {
  const { symbol: rawSymbol, side } = await params;
  if (side !== "long" && side !== "short") return {};
  const symbolDecoded = decodeURIComponent(rawSymbol);
  const displaySym = shortSymbol(symbolDecoded);
  const sideLabel = side === "long" ? "Long" : "Short";
  const title = `${sideLabel} ${displaySym} · get lyfe`;
  const description = `Open a ${side} position on ${displaySym} perp via get lyfe. Hyperliquid order routing, 0.02% builder fee, no KYC.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `/perps/${encodeURIComponent(symbolDecoded)}/${side}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PerpEntryPage({
  params,
}: {
  params: Promise<{ symbol: string; side: string }>;
}) {
  const { symbol: rawSymbol, side } = await params;
  if (side !== "long" && side !== "short") notFound();

  const symbolDecoded = decodeURIComponent(rawSymbol);
  const colonIdx = symbolDecoded.indexOf(":");
  const dex = colonIdx > 0 ? symbolDecoded.slice(0, colonIdx) : null;
  const isBuilder = dex !== null;

  const [meta, ctxs] = isBuilder
    ? await fetchBuilderPerpMetaAndCtxs(dex)
    : await fetchPerpMetaAndCtxs();

  const idx = meta.universe.findIndex((u) => u.name === symbolDecoded);
  if (idx < 0) notFound();
  const u = meta.universe[idx];
  const c = ctxs[idx];

  return (
    <PerpEntryClient
      fullName={u.name}
      symbol={shortSymbol(u.name)}
      isBuilder={isBuilder}
      maxLeverage={u.maxLeverage}
      szDecimals={u.szDecimals}
      onlyIsolated={!!u.onlyIsolated}
      markPx={Number(c.markPx)}
      side={side}
    />
  );
}
