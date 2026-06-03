import type { Metadata } from "next";
import { fetchMarketViews } from "@/lib/hl-api";
import { MarketsListSwitch } from "@/components/landing/markets-list-switch";

export const metadata: Metadata = {
  title: "Prediction Markets — Bet on BTC, Elections & More · get lyfe",
  description:
    "Trade binary and multi-outcome prediction markets on Hyperliquid. Bet on whether BTC hits $100k, who wins the election, and more. No ID, self-custody.",
  alternates: { canonical: "/markets" },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MarketsPage() {
  const views = await fetchMarketViews();
  const active = views.filter((m) => {
    const exp = m.spec.expiryDate;
    return !exp || exp.getTime() > Date.now();
  });

  return (
    <div className="space-y-8 pb-12">
      <div className="space-y-3">
        <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)]">
          All active predictions
        </div>
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
          Predict
        </h1>
        <p className="text-sm text-muted-foreground">
          {active.length} live predictions on Hyperliquid · binary +
          multi-outcome · refreshed every 10s
        </p>
      </div>

      <MarketsListSwitch markets={active} />
    </div>
  );
}
