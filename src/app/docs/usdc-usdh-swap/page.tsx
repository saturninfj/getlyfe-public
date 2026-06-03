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
  title: "USDC ↔ USDH swap — Docs",
  description:
    "Why USDC and USDH exist on Hyperliquid, and how get lyfe auto-routes between them.",
};

export default function UsdcUsdhSwapPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="USDC ↔ USDH swap"
        audience="Advanced"
        intro="Hyperliquid uses two stablecoins: USDC for perps, USDH for spot. get lyfe auto-swaps between them so you don't have to think about it — but here's what's happening under the hood."
      />

      <VideoPlaceholder title="USDC vs USDH on Hyperliquid (3 min explainer)" youtubeId="uMnO92s4dMA" />

      <DocSection title="The two stablecoins">
        <ul className="space-y-3 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>USDC</strong> — Circle&apos;s stablecoin, bridged into
            Hyperliquid&apos;s perp engine. Used as collateral for all
            perpetual futures positions. This is also what you deposit and
            withdraw on Arbitrum.
          </li>
          <li>
            <strong>USDH</strong> — Hyperliquid&apos;s native stablecoin,
            used for spot trading on Hyperliquid&apos;s spot DEX. Prediction
            market shares trade against USDH. 1:1 peg to USDC via on-chain
            mint/redeem.
          </li>
        </ul>
      </DocSection>

      <DocSection title="Why two?">
        <p>
          Architectural choice from Hyperliquid: the perp engine and the spot
          DEX are separate matching systems. The perp side runs on USDC
          collateral; the spot side runs on USDH (so Hyperliquid can earn
          yield on the USDC backing without affecting perp margin).
        </p>
        <p>
          For end users this is annoying — you have to manually swap to do
          anything cross-product. So get lyfe automates it.
        </p>
      </DocSection>

      <DocSection title="How get lyfe routes automatically">
        <p>
          When you click <strong>Buy YES</strong> on a prediction market with
          only USDC in your account, the platform:
        </p>
        <ol className="space-y-2 list-decimal pl-5 marker:text-[var(--mint)]">
          <li>Calculates the exact USDH shortfall</li>
          <li>Submits a USDC → USDH spot swap to cover it</li>
          <li>
            Submits the prediction market buy in the same flow, with both
            actions signed by the agent
          </li>
        </ol>
        <p>
          Reverse direction works the same way — open a BTC perp with only
          USDH and the platform swaps USDH → USDC just-in-time. Single
          click, single confirmation.
        </p>
      </DocSection>

      <Callout type="info" title="Swap cost">
        Swaps happen on Hyperliquid&apos;s native AMM with very tight spreads
        (typically &lt;0.01%) and no get lyfe markup. The cost is negligible
        unless you&apos;re moving 6-figure size.
      </Callout>

      <DocSection title="Manual swap (if you want it)">
        <p>
          You can swap manually from <strong>Portfolio → Swap</strong>. Useful
          for:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Pre-funding USDH before a big prediction market trade</li>
          <li>
            Moving back to USDC before withdrawal (withdrawals require USDC)
          </li>
          <li>Testing balances</li>
        </ul>
        <p>
          For 99% of users, the auto-route handles it and you can ignore the
          swap panel entirely.
        </p>
      </DocSection>

      <Callout type="warn" title="USDH is not USDC">
        Don&apos;t try to withdraw USDH to an external address — it
        won&apos;t bridge to Arbitrum. Always swap to USDC first.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/deposit", label: "Deposit USDC" },
          { href: "/docs/withdraw", label: "Withdraw USDC" },
          {
            href: "/docs/trading/predict",
            label: "Prediction markets (where USDH gets used)",
          },
        ]}
      />
    </DocBody>
  );
}
