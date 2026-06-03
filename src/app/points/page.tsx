import Link from "next/link";
import { ArrowRight, Zap, Users, Sparkles } from "lucide-react";
import { PointsClient } from "@/components/points-client";

export const dynamic = "force-dynamic";

export default function PointsPage() {
  return (
    <div className="space-y-16 py-8 max-w-5xl mx-auto">
      {/* Hero */}
      <section className="text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--mint)]/30 bg-[var(--mint)]/5 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-[var(--mint)]">
          <Sparkles className="size-3" /> Pre-token · Earn now, claim later
        </div>
        <h1 className="text-5xl md:text-6xl font-semibold leading-[0.95] tracking-tight">
          Trade. <span className="mint-text">Earn.</span> Claim
          <br />
          <span className="mint-text">$GETLYFE.</span>
        </h1>
        <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Every dollar you trade on get lyfe earns points toward the upcoming
          $GETLYFE token. Early users get OG multipliers. Refer friends, earn
          more.
        </p>
      </section>

      {/* Live points checker */}
      <PointsClient />

      {/* Earn rates */}
      <section className="space-y-6">
        <div className="text-center space-y-1">
          <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)]">
            How to earn
          </div>
          <h2 className="text-3xl font-semibold">Three streams</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          <Card
            icon={<Zap className="size-5 text-[var(--mint)]" />}
            title="Trade volume"
            value="1× per $1"
            body="Every USDC of notional traded on perps or outcomes earns 1 base point. Cross-product, instant credit."
          />
          <Card
            icon={<Users className="size-5 text-[var(--mint)]" />}
            title="Referral"
            value="+10%"
            body="Share your referral link. You earn 10% bonus points on every dollar your referees trade — for life."
          />
          <Card
            icon={<Sparkles className="size-5 text-[var(--mint)]" />}
            title="Tier multiplier"
            value="up to 3×"
            body="Joined before Jun 2026 → 3× OG. Before Sep 2026 → 2× Early. Locked in by your first trade timestamp."
          />
        </div>
      </section>

      {/* Tier table */}
      <section className="space-y-6">
        <div className="text-center space-y-1">
          <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)]">
            Tier multipliers
          </div>
          <h2 className="text-3xl font-semibold">First-trade locks your tier</h2>
        </div>
        <div className="term-card rounded-md overflow-hidden">
          <Tier name="OG" mult="10×" range="First 30 days from your first trade" highlight />
          <Tier name="Standard" mult="1×" range="After your OG window closes" />
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <h2 className="text-3xl font-semibold text-center">FAQ</h2>
        <div className="space-y-3">
          <Faq
            q="When does the $GETLYFE token launch?"
            a="Targeting Q4 2026. Distribution proportional to your accumulated points at snapshot. Final ratio TBD."
          />
          <Faq
            q="How are points calculated?"
            a="On-chain. We sum the notional value (price × size) of every fill on your wallet via the Hyperliquid info API, multiply by your tier (1×–3×), and add referral bonuses. Fully transparent — anyone can verify your points by querying userFills."
          />
          <Faq
            q="Do I need to claim or stake to earn?"
            a="No. Just trade. Points accrue passively. No lockup, no claim transaction during pre-token phase."
          />
          <Faq
            q="Can I lose points?"
            a="No. Closing positions, taking losses, getting liquidated — none of these reduce points. Volume is volume."
          />
          <Faq
            q="What about wash trading?"
            a="We reserve the right to filter out clear wash-trading patterns at snapshot time. Building real positions is the most reliable way to qualify."
          />
          <Faq
            q="Is there an airdrop for non-traders?"
            a="No. Points-based only. Every distribution will be earned by trading."
          />
        </div>
      </section>

      {/* CTA */}
      <section className="text-center space-y-5 py-10">
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">
          Start earning now.
        </h2>
        <div className="flex items-center justify-center gap-3">
          <Link
            href="/perps"
            className="btn-mint inline-flex items-center gap-2 rounded-md px-7 py-3 text-xs uppercase tracking-[0.15em]"
          >
            Trade perps <ArrowRight className="size-3.5" />
          </Link>
          <Link
            href="/markets"
            className="inline-flex items-center rounded-md border border-border px-7 py-3 text-xs uppercase tracking-[0.15em] hover:border-[var(--mint)]/60 hover:text-[var(--mint)] transition-colors"
          >
            Trade outcomes
          </Link>
        </div>
        <p className="text-[10px] text-muted-foreground/60 uppercase tracking-[0.2em]">
          No allocation guaranteed · Points subject to change · Not financial advice
        </p>
      </section>
    </div>
  );
}

function Card({
  icon,
  title,
  value,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  body: string;
}) {
  return (
    <div className="term-card hover-mint rounded-md p-5 space-y-3 transition-all">
      <div className="flex size-9 items-center justify-center rounded bg-[var(--mint)]/10 border border-[var(--mint)]/20">
        {icon}
      </div>
      <div>
        <div className="text-xs uppercase tracking-[0.15em] text-muted-foreground">
          {title}
        </div>
        <div className="text-2xl font-semibold mint-text font-mono">{value}</div>
      </div>
      <p className="text-xs text-muted-foreground leading-relaxed">{body}</p>
    </div>
  );
}

function Tier({
  name,
  mult,
  range,
  highlight,
}: {
  name: string;
  mult: string;
  range: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`grid grid-cols-[100px_100px_1fr] gap-4 px-5 py-4 border-b border-border/40 last:border-b-0 ${
        highlight ? "bg-[var(--mint)]/5" : ""
      }`}
    >
      <div
        className={`text-xs uppercase tracking-[0.2em] ${
          highlight ? "text-[var(--mint)]" : "text-muted-foreground"
        } font-semibold`}
      >
        {name}
      </div>
      <div className={`font-mono text-lg ${highlight ? "text-[var(--mint)]" : "text-foreground"}`}>
        {mult}
      </div>
      <div className="text-xs text-muted-foreground">{range}</div>
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <details className="term-card rounded-md p-4 group">
      <summary className="cursor-pointer flex items-center justify-between text-sm font-medium list-none">
        {q}
        <span className="text-muted-foreground group-open:rotate-180 transition-transform">▼</span>
      </summary>
      <p className="text-xs text-muted-foreground mt-3 leading-relaxed">{a}</p>
    </details>
  );
}
