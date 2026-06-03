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
  title: "What is get lyfe? — Docs",
  description:
    "Self-custody trading platform on Hyperliquid: perps, predictions, and spot in one app. Email login, no KYC.",
};

export default function WhatIsGetLyfePage() {
  return (
    <DocBody>
      <DocPageHeader
        title="What is get lyfe?"
        audience="Newbie"
        intro="A self-custody trading platform built on Hyperliquid — perpetual futures, prediction markets, and spot swaps from one app. Email login, no KYC, no funds parked with us."
      />

      <VideoPlaceholder title="get lyfe in 90 seconds — the elevator pitch" youtubeId="RfFq84_rOXM" />

      <DocSection title="The short version">
        <p>
          get lyfe is a frontend + smart routing layer wrapped around{" "}
          <strong>Hyperliquid</strong>, a high-performance on-chain exchange.
          You log in with email, get a wallet auto-provisioned, deposit USDC,
          and trade. Your keys stay yours.
        </p>
        <p>
          Think of it as &ldquo;Robinhood UX, on-chain plumbing.&rdquo; All
          the smoothness, none of the custody.
        </p>
      </DocSection>

      <DocSection title="What you can trade">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Perpetual futures</strong> — BTC, ETH, SOL, 100+ majors,
            plus US equity perps (NVDA, HOOD, COIN, MSTR), gold, oil, FX.
            Leverage up to 50&times;.
          </li>
          <li>
            <strong>Prediction markets</strong> — outcome-style markets: who
            wins the election, will BTC hit $100k by EoY, sports outcomes.
            Binary YES/NO shares.
          </li>
          <li>
            <strong>Spot swaps</strong> — USDC &harr; USDH and other
            Hyperliquid spot pairs. Mostly used as connective tissue between
            the other two.
          </li>
        </ul>
      </DocSection>

      <DocSection title="Why it&apos;s different">
        <p>
          Most crypto apps make you choose: easy UX with custody risk
          (Binance, Robinhood), or self-custody with painful UX (MetaMask +
          DEX aggregators). get lyfe takes the third path —{" "}
          <strong>self-custody with an email login</strong>, made possible by
          Privy&apos;s embedded wallets and Hyperliquid&apos;s server-side
          signing agents.
        </p>
        <p>
          You never write down a seed phrase. You never approve a transaction
          for each trade. Your funds never sit in a get-lyfe-controlled
          account. The trade-off: you trust the platform&apos;s code path,
          not its custody.
        </p>
      </DocSection>

      <Callout type="info" title="No KYC">
        get lyfe doesn&apos;t collect IDs, addresses, or proof of funds. The
        only data we touch is your email (for login) and your wallet activity
        (which is already public on-chain).
      </Callout>

      <DocSection title="Who it&apos;s for">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Crypto-native traders who want lower fees + leverage</li>
          <li>
            Retail bettors tired of Polymarket&apos;s 2% spreads and
            Robinhood&apos;s execution issues
          </li>
          <li>
            Anyone outside the US who can&apos;t access Hyperliquid
            comfortably otherwise
          </li>
        </ul>
      </DocSection>

      <RelatedLinks
        links={[
          { href: "/docs/sign-up", label: "How to sign up" },
          { href: "/docs/self-custody", label: "Self-custody explained" },
          { href: "/docs/trading/lite", label: "Lite mode (open your first trade)" },
        ]}
      />
    </DocBody>
  );
}
