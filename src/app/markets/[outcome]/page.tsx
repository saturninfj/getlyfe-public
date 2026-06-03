import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchMarketViews, outcomeCoin } from "@/lib/hl-api";
import { OutcomeTradingClient } from "@/components/outcome-trading-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ outcome: string }>;
}): Promise<Metadata> {
  const { outcome: outcomeStr } = await params;
  const outcomeId = Number(outcomeStr);
  let title = "Prediction market · get lyfe";
  let description =
    "Bet on real events on Hyperliquid via get lyfe. No KYC, instant deposit.";
  // Self-canonical by default; multi-outcome legs point at the question page
  // so the N outcome URLs of one market don't compete as duplicates.
  let canonical = `/markets/${outcomeStr}`;
  if (Number.isFinite(outcomeId)) {
    try {
      const views = await fetchMarketViews();
      const view = views.find((v) =>
        v.outcomes.some((o) => o.outcome === outcomeId) ||
        (v.fallbackOutcome && v.fallbackOutcome.outcome === outcomeId)
      );
      if (view) {
        const matched =
          view.outcomes.find((o) => o.outcome === outcomeId) ||
          (view.fallbackOutcome?.outcome === outcomeId ? view.fallbackOutcome : null);
        let q: string;
        if (view.kind === "binary") {
          if (
            view.spec.class === "priceBinary" &&
            view.spec.underlying &&
            view.spec.targetPrice
          ) {
            q = `Will ${view.spec.underlying} settle at or above $${view.spec.targetPrice.toLocaleString()}?`;
          } else {
            q = view.name;
          }
        } else if (matched) {
          q = `${view.name} — ${matched.label}`;
        } else {
          q = view.name;
        }
        title = `${q} · get lyfe`;
        const expiry = view.spec.expiryDate;
        const expStr = expiry
          ? `Settles ${expiry.toUTCString().slice(5, 22)} UTC.`
          : "";
        description = `${q} ${expStr} Trade YES/NO on Hyperliquid via get lyfe.`.trim();
        if (view.kind !== "binary" && view.questionId != null) {
          canonical = `/markets/q/${view.questionId}`;
        }
      }
    } catch {
      // Use defaults on fetch failure.
    }
  }
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/markets/${outcomeStr}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function MarketDetailPage({
  params,
}: {
  params: Promise<{ outcome: string }>;
}) {
  const { outcome: outcomeStr } = await params;
  const outcomeId = Number(outcomeStr);
  if (!Number.isFinite(outcomeId)) notFound();

  const views = await fetchMarketViews();

  // Find which MarketView contains this outcome ID (binary or as part of multi-outcome)
  let view = views.find((v) =>
    v.outcomes.some((o) => o.outcome === outcomeId) ||
    (v.fallbackOutcome && v.fallbackOutcome.outcome === outcomeId)
  );

  if (!view) notFound();

  const matched =
    view.outcomes.find((o) => o.outcome === outcomeId) ||
    (view.fallbackOutcome?.outcome === outcomeId ? view.fallbackOutcome : null);
  if (!matched) notFound();

  const { spec } = view;

  // Build proper title
  let title: string;
  if (view.kind === "binary") {
    if (spec.class === "priceBinary" && spec.underlying && spec.targetPrice) {
      title = `Will ${spec.underlying} settle at or above $${spec.targetPrice.toLocaleString()}?`;
    } else {
      title = view.name;
    }
  } else {
    // Multi-outcome bucket: "BTC price range — $78.7k – $81.9k"
    title = `${view.name} — ${matched.label}`;
  }

  return (
    <OutcomeTradingClient
      outcome={matched.outcome}
      yesCoin={outcomeCoin(matched.outcome, "YES")}
      noCoin={outcomeCoin(matched.outcome, "NO")}
      // sideSpecs[0/1].name come straight from HL — typically "Yes"/"No"
      // but some outcomes carry custom names (UCL Winner = PSG/Arsenal).
      // Upper-case so the tile chips stay visually consistent regardless
      // of how HL casing happens to land.
      yesLabel={matched.sideSpecs?.[0]?.name?.toUpperCase()}
      noLabel={matched.sideSpecs?.[1]?.name?.toUpperCase()}
      title={title}
      underlying={spec.underlying}
      period={spec.period}
      expiryDate={spec.expiryDate}
      targetPrice={spec.targetPrice}
      priceThresholds={spec.priceThresholds}
      classLabel={spec.class}
      questionId={view.kind === "multi" ? view.questionId : undefined}
      parentName={view.kind === "multi" ? view.name : undefined}
      bucketLabel={view.kind === "multi" ? matched.label : undefined}
    />
  );
}
