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
  title: "Deposit USDC — Docs",
  description:
    "How to deposit USDC from Arbitrum into get lyfe. Step-by-step with bridge options.",
};

export default function DepositPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Deposit USDC from Arbitrum"
        audience="Newbie"
        intro="USDC on Arbitrum is the standard deposit asset. Min $5, settles in 5–30 seconds, no deposit fee from get lyfe."
      />

      <VideoPlaceholder title="How to deposit USDC (2 min)" youtubeId="duwZcZTZkXY" />

      <DocSection title="Before you start">
        <p>
          You need <strong>USDC on Arbitrum</strong> in any wallet you control.
          If your USDC is on another chain (Ethereum mainnet, Base, etc.),
          you&apos;ll bridge it via Across — get lyfe&apos;s deposit flow has
          this built in.
        </p>
      </DocSection>

      <DocSection title="Step by step">
        <Steps>
          <Step n={1}>
            Log into get lyfe and open <strong>Portfolio</strong>.
          </Step>
          <Step n={2}>
            Click <strong>Deposit</strong>. The deposit panel opens with your
            wallet address pre-filled.
          </Step>
          <Step n={3}>
            Enter the <strong>amount</strong> in USDC. Minimum is $5. There
            is no maximum, but for first-time deposits we recommend $20–$50 to
            test the flow.
          </Step>
          <Step n={4}>
            Choose your source: <strong>Arbitrum (direct)</strong> if your
            USDC is already there, or <strong>Bridge from [chain]</strong> if
            it&apos;s on Ethereum, Base, Optimism, etc. The bridge uses
            Across, settles in ~1–3 minutes, costs $1–$3.
          </Step>
          <Step n={5}>
            Click <strong>Confirm</strong>. Sign the transaction in your
            wallet (if external) or approve in-app (if using the embedded
            wallet).
          </Step>
          <Step n={6}>
            Wait <strong>~30 seconds</strong> for the transfer to settle on
            Hyperliquid. Your balance shows up in the Portfolio header.
            That&apos;s it.
          </Step>
        </Steps>
      </DocSection>

      <Callout type="warn" title="USDC vs USDC.e">
        Make sure you&apos;re sending <strong>native USDC</strong> (the
        Circle-issued one), not <strong>USDC.e</strong> (the bridged legacy
        version). Symbols look identical on some wallet UIs but they&apos;re
        different tokens. If you accidentally send USDC.e, you&apos;ll need
        to swap it to USDC on a DEX (Uniswap, Camelot) before depositing.
      </Callout>

      <DocSection title="What if my deposit doesn&apos;t show up?">
        <p>
          99% of the time, deposits hit within 30 seconds. If yours
          doesn&apos;t:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Confirm the chain.</strong> If you sent on Ethereum
            mainnet instead of Arbitrum, the funds went to a different
            address. You&apos;ll need to import the address into a wallet
            that supports both chains and bridge them over.
          </li>
          <li>
            <strong>Confirm the token.</strong> USDC.e and USDT are not
            accepted — only native USDC.
          </li>
          <li>
            <strong>Check Arbiscan.</strong> Paste the tx hash; if it shows
            success, the funds are in the right place — refresh the
            Portfolio tab.
          </li>
          <li>
            <strong>Still stuck?</strong> Drop a message in{" "}
            <a
              href="https://discord.gg/YwRhJtXESx"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--mint)] underline"
            >
              Discord
            </a>{" "}
            with the tx hash.
          </li>
        </ul>
      </DocSection>

      <Callout type="tip">
        First deposit usually unlocks the <strong>HL agent</strong> auto-sign
        prompt. Accept it — you only need to do this once per 180 days.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/withdraw", label: "Withdraw USDC to Arbitrum" },
          { href: "/docs/usdc-usdh-swap", label: "USDC ↔ USDH swap" },
          { href: "/docs/trading/lite", label: "Open your first trade" },
        ]}
      />
    </DocBody>
  );
}
