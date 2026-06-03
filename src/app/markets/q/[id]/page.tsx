import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import type { Metadata } from "next";
import { fetchMarketViews, type MarketOutcomeRef } from "@/lib/hl-api";
import { OutcomeBucketRow } from "@/components/outcome-bucket-row";
import { fmtCountdown } from "@/lib/format";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const questionId = parseInt(id, 10);
  let title = "Multi-outcome market · get lyfe";
  let description =
    "Bet across multiple price buckets on Hyperliquid via get lyfe. No KYC, instant deposit.";
  if (!Number.isNaN(questionId)) {
    try {
      const views = await fetchMarketViews();
      const market = views.find(
        (v) => v.kind === "multi" && v.questionId === questionId
      );
      if (market) {
        title = `${market.name} · get lyfe`;
        const expStr = market.spec.expiryDate
          ? `Settles ${market.spec.expiryDate.toUTCString().slice(5, 22)} UTC.`
          : "";
        description = `${market.name} — ${market.outcomes.length}-way market. ${expStr} Trade on Hyperliquid via get lyfe.`.trim();
      }
    } catch {
      // Use defaults on fetch failure.
    }
  }
  return {
    title,
    description,
    alternates: { canonical: `/markets/q/${id}` },
    openGraph: {
      title,
      description,
      type: "website",
      url: `/markets/q/${id}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function QuestionMarketPage({ params }: PageProps) {
  const { id } = await params;
  const questionId = parseInt(id, 10);
  if (Number.isNaN(questionId)) notFound();

  const views = await fetchMarketViews();
  const market = views.find(
    (v) => v.kind === "multi" && v.questionId === questionId
  );
  if (!market) notFound();

  return (
    <div className="space-y-6 pb-16 max-w-2xl mx-auto">
      <Link
        href="/markets"
        className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.15em] text-muted-foreground hover:text-[var(--mint)] transition-colors"
      >
        <ArrowLeft className="size-3.5" /> All markets
      </Link>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em]">
          {market.spec.underlying && (
            <span className="px-2 py-0.5 rounded border border-[var(--mint)]/30 bg-[var(--mint)]/5 text-[var(--mint)] font-semibold">
              {market.spec.underlying}
            </span>
          )}
          {market.spec.period && (
            <span className="px-2 py-0.5 rounded border border-border text-muted-foreground">
              {market.spec.period}
            </span>
          )}
          <span className="px-2 py-0.5 rounded border border-[var(--mint)]/30 bg-[var(--mint)]/5 text-[var(--mint)]/80 font-semibold">
            {market.outcomes.length}-way
          </span>
          <span className="ml-auto text-muted-foreground font-mono">
            {fmtCountdown(market.spec.expiryDate)}
          </span>
        </div>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
          {market.name}
        </h1>
        {market.spec.expiryDate && (
          <p className="text-xs text-muted-foreground">
            Settles{" "}
            {market.spec.expiryDate.toUTCString().slice(5, 22)} UTC
          </p>
        )}
      </div>

      <div className="space-y-2">
        {market.outcomes.map((o) => (
          <OutcomeBucketRow
            key={o.outcome}
            outcome={o}
            marketTitle={market.name}
          />
        ))}
      </div>

      {market.fallbackOutcome && (
        <div className="space-y-1">
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Fallback bucket
          </div>
          <OutcomeBucketRow
            outcome={market.fallbackOutcome}
            marketTitle={market.name}
            isFallback
          />
        </div>
      )}

      <div className="term-card rounded-xl p-4 flex items-start gap-3">
        <Info className="size-4 text-[var(--mint)] shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Multi-outcome markets pay $1/share to the winning bucket only.
          Exactly one outcome resolves YES; all others resolve NO. The fallback
          bucket catches edge cases where no named outcome applies.
        </p>
      </div>
    </div>
  );
}
