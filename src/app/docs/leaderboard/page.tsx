import type { Metadata } from "next";
import {
  DocBody,
  DocPageHeader,
  DocSection,
  RelatedLinks,
} from "@/components/docs/page-shell";
import { VideoPlaceholder } from "@/components/docs/video-placeholder";
import { Callout } from "@/components/docs/callout";

export const metadata: Metadata = {
  title: "Leaderboard — Docs",
  description:
    "How the get lyfe leaderboard scores traders: volume, PnL, ROI, and the seasonal point system.",
};

export default function LeaderboardPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Leaderboard mechanics"
        audience="Newbie"
        intro="Where you rank against everyone else on the platform. Scored by points — a blend of volume, realized PnL, and consistency. Seasons reset; rewards distribute at the end of each."
      />

      <VideoPlaceholder title="How the leaderboard scores you" youtubeId="X9zyHTqBQHo" />

      <DocSection title="What gets ranked">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Volume</strong> — total $ traded across all products
            (perps + prediction markets). Drives the bulk of the points.
          </li>
          <li>
            <strong>Realized PnL</strong> — closed-trade profits in USD.
            Loss days don&apos;t penalize you; profit days boost the
            multiplier.
          </li>
          <li>
            <strong>Consistency</strong> — days active during the season.
            Rewards regular activity over one-shot whale trades.
          </li>
          <li>
            <strong>Referral activity</strong> — small bonus for traders
            you brought in who are themselves active.
          </li>
        </ul>
      </DocSection>

      <DocSection title="Points formula (intuition)">
        <p>
          Roughly:
        </p>
        <pre className="rounded-lg border border-border bg-card/40 p-4 text-xs font-mono text-foreground/80 overflow-x-auto">
{`points = (volume_usd × volume_weight)
       + (max(0, realized_pnl) × pnl_weight)
       + (active_days × consistency_bonus)
       + (referee_volume × referral_weight)`}
        </pre>
        <p>
          Exact weights tune per season based on what the team wants to
          encourage (e.g. heavier PnL weight during a bull run, heavier
          consistency weight in chop). Live weights are shown on the{" "}
          <a href="/points" className="text-[var(--mint)] underline">
            Points
          </a>{" "}
          page.
        </p>
      </DocSection>

      <DocSection title="Seasons">
        <p>
          Seasons run <strong>~4–6 weeks</strong>. At the end of each, the
          top N traders split a reward pool (USDC). Lower brackets get
          smaller payouts but still get something — the curve is long.
        </p>
        <p>
          When a season closes, points reset to zero. New season opens
          with fresh rules + fresh pool.
        </p>
      </DocSection>

      <Callout type="tip" title="Volume is king but PnL matters">
        Pure volume farming (open/close back-to-back with no edge) works
        for points but eats fees. Median leaderboard climber is someone
        with real edge AND decent volume — both, not either.
      </Callout>

      <DocSection title="Anti-farming protections">
        <p>
          We watch for obvious gaming:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Wash trading</strong> (same wallet trading both sides of
            a market) doesn&apos;t score
          </li>
          <li>
            <strong>Self-referrals</strong> get filtered (see referral
            doc)
          </li>
          <li>
            <strong>Sybil clusters</strong> (many accounts linked by funding
            patterns) get flagged for manual review before season payout
          </li>
        </ul>
      </DocSection>

      <DocSection title="Where to see it">
        <p>
          Live leaderboard at{" "}
          <a href="/leaderboard" className="text-[var(--mint)] underline">
            /leaderboard
          </a>
          . Your personal rank + point breakdown at{" "}
          <a href="/points" className="text-[var(--mint)] underline">
            /points
          </a>
          .
        </p>
      </DocSection>

      <Callout type="info" title="Season payouts come from fees, not new tokens">
        Reward pools are funded by a portion of platform builder fees from
        the season. Real money, real USDC, no inflationary token games.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/referral", label: "Referral program" },
          { href: "/docs/trading/builder-fee", label: "Builder fee (funds the pool)" },
          { href: "/docs/trading/lite", label: "Lite mode (start earning points)" },
        ]}
      />
    </DocBody>
  );
}
