import { Suspense } from "react";
import { fetchMarketViews } from "@/lib/hl-api";
import { MarketsListSwitch } from "@/components/landing/markets-list-switch";
import { HeroBento } from "@/components/landing/hero-bento";
import { StatsBand } from "@/components/landing/stats-band";
import { HowItWorks } from "@/components/landing/how-it-works";
import { OnboardingNudge } from "@/components/onboarding-nudge";
import { RevealOnScroll } from "@/components/reveal-on-scroll";
import type { Metadata } from "next";

// Self-referencing canonical for the homepage (title/description inherited
// from the root layout). Stops ?ref= / ?t= variants diluting the brand URL.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  const views = await fetchMarketViews();
  const active = views.filter((m) => {
    const exp = m.spec.expiryDate;
    return !exp || exp.getTime() > Date.now();
  });

  return (
    <div className="space-y-14 pb-20">
      <OnboardingNudge />

      <HeroBento />

      <RevealOnScroll>
        <StatsBand activeMarkets={active.length} />
      </RevealOnScroll>

      <RevealOnScroll>
        <HowItWorks />
      </RevealOnScroll>

      <section className="space-y-5">
        <Suspense fallback={<MarketsLoading />}>
          <MarketsListSwitch markets={active} />
        </Suspense>
      </section>
    </div>
  );
}

function MarketsLoading() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="term-card rounded-xl p-6 h-48 animate-pulse"
        />
      ))}
    </div>
  );
}
