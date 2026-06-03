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
  title: "Builder fee — Docs",
  description:
    "What the get lyfe builder fee is, how it compares to other venues, and how it interacts with maker rebates.",
};

export default function BuilderFeePage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Builder fee"
        audience="Advanced"
        intro="get lyfe charges 0.05% on every trade. Here's exactly what that means, why it's structured this way, and how it stacks with Hyperliquid's native fees."
      />

      <VideoPlaceholder title="How the builder fee works (3 min)" />

      <DocSection title="The number">
        <p>
          get lyfe charges a <strong>0.05% builder fee</strong> on every
          trade (5 basis points of notional). For a $100 perp order,
          that&apos;s <strong>$0.05</strong>. For a $10,000 order, $5.
        </p>
        <p>
          The fee is deducted automatically by Hyperliquid at order
          execution. No separate billing, no invoice, no claim. It shows up
          in your trade history as a line item.
        </p>
      </DocSection>

      <DocSection title="Why a builder fee exists">
        <p>
          Hyperliquid has a permissionless &ldquo;builder code&rdquo; system:
          any frontend or aggregator can register a code and earn a small
          fee on the orders they route. This is how on-chain venues
          monetize without holding custody, like the on-chain equivalent of
          a brokerage commission.
        </p>
        <p>
          The fee is capped on the agent key (max 0.05%, hardcoded in the
          signing scope). We literally <em>cannot</em> charge more even if
          we wanted to. That&apos;s a feature — it makes the cost
          predictable and uncheatable.
        </p>
      </DocSection>

      <DocSection title="How it stacks">
        <p>
          Hyperliquid itself charges <strong>maker / taker fees</strong> on
          top of the builder fee:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Taker</strong> (market order or marketable limit) — pays
            Hyperliquid&apos;s taker fee (~0.025% for most users)
          </li>
          <li>
            <strong>Maker</strong> (passive limit order that adds liquidity)
            — earns a rebate from Hyperliquid (~−0.002% — yes, negative,
            meaning you get paid)
          </li>
        </ul>
        <p>
          So total cost on a market order ≈ <strong>0.05% (builder) +
          0.025% (HL taker) = 0.075%</strong>. On a maker order ≈{" "}
          <strong>0.05% (builder) − 0.002% (HL rebate) = 0.048%</strong> net.
        </p>
      </DocSection>

      <DocSection title="How it compares">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Binance perp taker: 0.075% (no rebate at retail tier)</li>
          <li>Bybit perp taker: 0.055%</li>
          <li>Phantom swap: ~0.5%</li>
          <li>Polymarket: ~2% spread</li>
          <li>
            <strong>get lyfe taker: 0.075% total</strong>, but{" "}
            <strong>maker: 0.048% net</strong>
          </li>
        </ul>
        <p>
          For active limit-order traders, get lyfe is genuinely competitive
          with CEX maker tiers. For market-takers, it&apos;s in the same
          ballpark as Bybit.
        </p>
      </DocSection>

      <Callout type="tip" title="Referral discount">
        Signed up through someone&apos;s referral link? <strong>10% of the
        builder fee</strong> they generate flows back to that referrer.
        Doesn&apos;t change what you pay — it&apos;s revenue share out of
        our cut. See the{" "}
        <a href="/docs/referral" className="text-[var(--mint)] underline">
          referral doc
        </a>
        .
      </Callout>

      <DocSection title="When you don&apos;t pay it">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Deposits and withdrawals — no builder fee</li>
          <li>
            USDC ↔ USDH swaps via Hyperliquid spot — no builder fee (only
            Hyperliquid&apos;s spot fee, which is tiny)
          </li>
          <li>
            Agent re-authorization, settings changes, anything that
            isn&apos;t a market trade
          </li>
        </ul>
      </DocSection>

      <RelatedLinks
        links={[
          { href: "/docs/referral", label: "Referral program" },
          { href: "/docs/trading/pro", label: "Pro mode (maker orders)" },
          { href: "/docs/hl-agent", label: "How the HL agent caps the fee" },
        ]}
      />
    </DocBody>
  );
}
