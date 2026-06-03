import type { Metadata } from "next";
import {
  DocBody,
  DocPageHeader,
  DocSection,
  RelatedLinks,
} from "@/components/docs/page-shell";
import { VideoPlaceholder } from "@/components/docs/video-placeholder";
import { Step, Steps } from "@/components/docs/step";
import { Callout } from "@/components/docs/callout";

export const metadata: Metadata = {
  title: "Prediction markets — Docs",
  description:
    "How to trade outcome-style prediction markets on get lyfe: YES/NO shares, pricing, settlement.",
};

export default function PredictPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Prediction markets"
        audience="Newbie"
        intro="Bet on real-world outcomes — elections, BTC price targets, sports, anything binary. Shares pay $1 if YES, $0 if NO. Price = market-implied probability."
      />

      <VideoPlaceholder title="How prediction markets work on get lyfe" youtubeId="hZcV8eYH2tk" />

      <DocSection title="The basic idea">
        <p>
          Every prediction market resolves to either <strong>YES</strong>{" "}
          (the event happened) or <strong>NO</strong> (it didn&apos;t).
          Shares pay $1 each on the winning side, $0 on the losing side.
        </p>
        <p>
          The current price tells you the implied probability:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            YES at $0.62 → market thinks there&apos;s a 62% chance the event
            happens
          </li>
          <li>
            YES at $0.18 → market thinks there&apos;s an 18% chance
          </li>
          <li>
            If you buy YES at $0.62 and the event happens, you make $0.38
            per share. If it doesn&apos;t, you lose $0.62 per share.
          </li>
        </ul>
      </DocSection>

      <DocSection title="Placing a bet">
        <Steps>
          <Step n={1}>
            Browse markets from the home page or <strong>/markets</strong>.
            Filter by category (elections, crypto, sports, etc.).
          </Step>
          <Step n={2}>
            Tap a market. You see the resolution criteria, current YES/NO
            prices, the price chart, and the active bettors.
          </Step>
          <Step n={3}>
            Pick <strong>YES</strong> or <strong>NO</strong> based on your
            view.
          </Step>
          <Step n={4}>
            Enter <strong>$ amount</strong>. The form shows how many shares
            that buys at the current price and your max payout.
          </Step>
          <Step n={5}>
            Tap <strong>Buy</strong>. If your account has only USDC, get
            lyfe auto-swaps USDC → USDH and submits the order in one flow
            (see{" "}
            <a
              href="/docs/usdc-usdh-swap"
              className="text-[var(--mint)] underline"
            >
              USDC ↔ USDH swap
            </a>
            ).
          </Step>
          <Step n={6}>
            Your shares show up in <strong>Portfolio → Positions</strong>.
            You can sell them back before resolution at any time at the
            then-current market price.
          </Step>
        </Steps>
      </DocSection>

      <Callout type="tip" title="Exit early">
        You don&apos;t have to hold to resolution. If the price moves in
        your favor before settlement, sell out for the gain. Some traders
        scalp prediction markets entirely — buy at $0.40, sell at $0.55,
        never wait for the actual event.
      </Callout>

      <DocSection title="Settlement">
        <p>
          When the event resolves, winning shares auto-convert to $1 each in
          USDH; losing shares go to $0. Settlement is automatic — no claim
          step. The credit lands within minutes of resolution.
        </p>
        <p>
          Resolution sources are listed on each market page (e.g. AP race
          calls, Coingecko BTC price at timestamp, official sports
          scoreboards). Disputes are handled by the underlying Hyperliquid
          spot market governance.
        </p>
      </DocSection>

      <Callout type="warn" title="Liquidity matters">
        Some markets are thin — large buys can move price 5-10% on the way
        in. Check the orderbook depth before sizing up. Stick to the
        featured markets on the home page for the best liquidity.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/usdc-usdh-swap", label: "USDC ↔ USDH auto-routing" },
          { href: "/docs/trading/lite", label: "Lite mode (perps)" },
          { href: "/docs/glossary", label: "Glossary" },
        ]}
      />
    </DocBody>
  );
}
