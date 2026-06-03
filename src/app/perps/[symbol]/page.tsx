import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  fetchPerpMetaAndCtxs,
  fetchBuilderPerpMetaAndCtxs,
  shortSymbol,
  categorize,
} from "@/lib/hl-api";
import { PerpTradingClient } from "@/components/perps/perp-trading-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ symbol: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const { symbol: rawSymbol } = await params;
  const sp = await searchParams;
  const symbolDecoded = decodeURIComponent(rawSymbol);
  const displaySym = shortSymbol(symbolDecoded);
  let title = `Trade ${displaySym} perp · get lyfe`;
  let description = `Long or short ${displaySym} perp on Hyperliquid via get lyfe. No KYC, instant deposit, 0.02% builder fee.`;
  try {
    const colonIdx = symbolDecoded.indexOf(":");
    const dex = colonIdx > 0 ? symbolDecoded.slice(0, colonIdx) : null;
    const [meta, ctxs] = dex
      ? await fetchBuilderPerpMetaAndCtxs(dex)
      : await fetchPerpMetaAndCtxs();
    const idx = meta.universe.findIndex((u) => u.name === symbolDecoded);
    if (idx >= 0) {
      const c = ctxs[idx];
      const mark = Number(c.markPx) || 0;
      const prev = Number(c.prevDayPx) || mark;
      const ch = prev > 0 ? ((mark - prev) / prev) * 100 : 0;
      const fundingDaily = (Number(c.funding) || 0) * 24 * 100;
      const priceStr = mark >= 1
        ? `$${mark.toLocaleString("en-US", { maximumFractionDigits: mark >= 1000 ? 0 : 2 })}`
        : `$${mark.toLocaleString("en-US", { maximumFractionDigits: 6 })}`;
      title = `${displaySym} ${priceStr} · ${ch >= 0 ? "+" : ""}${ch.toFixed(2)}% · get lyfe`;
      description = `Trade ${displaySym} perp at ${priceStr} on Hyperliquid via get lyfe. Funding ${fundingDaily >= 0 ? "+" : ""}${fundingDaily.toFixed(3)}%/day. No KYC, instant deposit.`;
    }
  } catch {
    // Use defaults on fetch failure.
  }
  // Thread the `?t=` cache-bust from the page URL into the og:image URL.
  // X caches "this image URL = broken/working" separately from the page
  // URL — without per-tweet og:image uniqueness, a single early bad
  // scrape sticks for ~7d. The X agent always emits `?t=YYYYMMDDHHMM`,
  // so we mirror that into the og:image.
  const t = typeof sp.t === "string" ? sp.t : undefined;
  const encodedSym = encodeURIComponent(symbolDecoded);
  const ogImageUrl = t
    ? `/perps/${encodedSym}/opengraph-image?t=${encodeURIComponent(t)}`
    : `/perps/${encodedSym}/opengraph-image`;
  return {
    title,
    description,
    alternates: { canonical: `/perps/${encodedSym}` },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/perps/${encodedSym}${t ? `?t=${encodeURIComponent(t)}` : ""}`,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `Trade ${displaySym} perp on Hyperliquid via get lyfe`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function PerpDetail({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol: rawSymbol } = await params;
  const symbolDecoded = decodeURIComponent(rawSymbol);
  // Builder dex perps come as "<dex>:<TICKER>" — extract the dex prefix
  // dynamically so we support every HIP-3 dex (xyz, flx, vntl, hyna, km,
  // abcd, cash, para, …) without per-dex code.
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
    <PerpTradingClient
      fullName={u.name}
      symbol={shortSymbol(u.name)}
      isBuilder={isBuilder}
      category={categorize(u.name)}
      maxLeverage={u.maxLeverage}
      markPx={Number(c.markPx)}
      oraclePx={Number(c.oraclePx)}
      prevDayPx={Number(c.prevDayPx) || Number(c.markPx)}
      dayNtlVlm={Number(c.dayNtlVlm) || 0}
      openInterest={Number(c.openInterest) || 0}
      funding={Number(c.funding) || 0}
    />
  );
}
