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
  title: "Withdraw USDC — Docs",
  description:
    "How to withdraw USDC from get lyfe back to Arbitrum (or bridge onward).",
};

export default function WithdrawPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Withdraw USDC to Arbitrum"
        audience="Newbie"
        intro="Pull funds back out to your Arbitrum wallet (or anywhere else). Min $5, settles in ~5 minutes, $1 Hyperliquid network fee."
      />

      <VideoPlaceholder title="How to withdraw USDC (2 min)" youtubeId="ewztiNEE2BM" />

      <DocSection title="Before you start">
        <p>
          You need <strong>no open positions</strong> consuming the funds you
          want to withdraw. If you have margin tied up, close or reduce
          positions first so the USDC is free.
        </p>
        <p>
          You also need the destination address handy. By default, withdrawals
          go to your <strong>get lyfe embedded wallet on Arbitrum</strong>{" "}
          (same address you deposited from). You can override the destination
          if you want to send straight to an exchange or another wallet.
        </p>
      </DocSection>

      <DocSection title="Step by step">
        <Steps>
          <Step n={1}>
            Open <strong>Portfolio</strong> and click <strong>Withdraw</strong>.
          </Step>
          <Step n={2}>
            Enter the <strong>amount</strong>. The form shows your available
            balance (free margin, not tied up in open positions).
          </Step>
          <Step n={3}>
            Check the <strong>destination</strong>. Defaults to your get lyfe
            wallet on Arbitrum. Click <strong>Change</strong> to send
            elsewhere (paste any Arbitrum-compatible address).
          </Step>
          <Step n={4}>
            Review the fee. Hyperliquid charges a flat <strong>$1</strong>{" "}
            network fee per withdrawal. get lyfe adds nothing on top.
          </Step>
          <Step n={5}>
            Click <strong>Confirm Withdrawal</strong>. The agent signs it —
            no popup, no extra signature.
          </Step>
          <Step n={6}>
            Wait ~5 minutes. Hyperliquid batches withdrawals on a short
            cycle. Once processed, the USDC appears at your destination on
            Arbitrum.
          </Step>
        </Steps>
      </DocSection>

      <Callout type="warn" title="Withdraw goes to Arbitrum only">
        Withdrawals from Hyperliquid land on <strong>Arbitrum</strong>. If
        you want the funds on another chain (Ethereum, Base, Solana, an
        exchange), you&apos;ll need to bridge after withdrawal — use Across,
        Stargate, or a CEX deposit address that accepts Arbitrum USDC.
      </Callout>

      <DocSection title="Stuck withdrawal?">
        <p>
          If a withdrawal sits longer than 15 minutes:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            Check <strong>Hyperliquid status</strong> — rare outages can
            delay batches.
          </li>
          <li>
            Confirm your destination address is correct and supports
            Arbitrum.
          </li>
          <li>
            If using <strong>Unified Account</strong>, withdrawals can behave
            differently — see the{" "}
            <a
              href="/docs/unified-account"
              className="text-[var(--mint)] underline"
            >
              Unified Account doc
            </a>
            .
          </li>
          <li>
            Drop the withdrawal ID in{" "}
            <a
              href="https://discord.gg/YwRhJtXESx"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--mint)] underline"
            >
              Discord
            </a>
            ; we can check the batch status.
          </li>
        </ul>
      </DocSection>

      <RelatedLinks
        links={[
          { href: "/docs/deposit", label: "Deposit USDC from Arbitrum" },
          { href: "/docs/unified-account", label: "Unified Account caveats" },
          { href: "/docs/troubleshooting", label: "Common issues + fixes" },
        ]}
      />
    </DocBody>
  );
}
