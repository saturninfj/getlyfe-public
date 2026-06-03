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
  title: "Troubleshooting — Docs",
  description:
    "Fixes for the most common get lyfe issues: failed deposits, stuck withdrawals, agent errors, login problems.",
};

export default function TroubleshootingPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Troubleshooting"
        audience="Both"
        intro="The most common issues and what to do about each. If your problem isn't here, hop into Discord — fastest path to a real human."
      />

      <VideoPlaceholder title="Top 5 issues + fixes" youtubeId="tMbksHR88E0" />

      <DocSection title="Deposit didn&apos;t show up">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Check the chain.</strong> Deposits must be on{" "}
            <strong>Arbitrum One</strong>. If you sent on Ethereum mainnet,
            Base, or another chain, you&apos;ll need to bridge manually.
          </li>
          <li>
            <strong>Check the token.</strong> Must be <strong>native
            USDC</strong>, not USDC.e or USDT. Swap to native USDC on a DEX
            (Camelot, Uniswap on Arbitrum) before retrying.
          </li>
          <li>
            <strong>Wait 60 seconds + refresh.</strong> Most deposits hit
            in 30s, edge cases up to a minute.
          </li>
          <li>
            If still missing, share the <strong>tx hash</strong> in
            Discord.
          </li>
        </ul>
      </DocSection>

      <DocSection title="Withdrawal stuck">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Wait 15 minutes.</strong> Hyperliquid batches
            withdrawals; first one in a batch can take longer.
          </li>
          <li>
            <strong>Disable Unified Account</strong> if it&apos;s on (
            <a
              href="/docs/unified-account"
              className="text-[var(--mint)] underline"
            >
              docs
            </a>
            ). With spot tokens commingled, withdrawals can stall.
          </li>
          <li>
            Confirm the destination is a valid Arbitrum address. Wrong
            chain = funds stuck (recoverable via support, but slow).
          </li>
        </ul>
      </DocSection>

      <DocSection title="&ldquo;Agent expired&rdquo; or &ldquo;invalid agent&rdquo;">
        <p>
          The 180-day agent has lapsed (or been revoked elsewhere). Fix:
          place a trade — you&apos;ll be auto-prompted to re-sign. Single
          signature, fresh 180-day window.
        </p>
        <p>
          If the prompt doesn&apos;t appear: hard refresh (Cmd+Shift+R) or
          clear site data and re-login.
        </p>
      </DocSection>

      <DocSection title="&ldquo;Insufficient margin&rdquo; on an open">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            You have less free USDC than the order requires. Close other
            positions or reduce the size.
          </li>
          <li>
            If you have USDH (e.g. from prediction markets), swap to USDC
            via <strong>Portfolio → Swap</strong>.
          </li>
          <li>
            Check if you&apos;re on the right account scope — Unified
            Account changes how margin counts.
          </li>
        </ul>
      </DocSection>

      <DocSection title="Login loop / can&apos;t sign in">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Clear cookies for getlyfe.xyz and reload</li>
          <li>Try incognito mode — rules out broken extensions</li>
          <li>Switch browsers (Chrome ↔ Safari)</li>
          <li>
            If using email login: check spam for the Privy verification
            code email
          </li>
          <li>
            Still stuck? Share screenshots in Discord; mention your email
            domain so we can check Privy logs
          </li>
        </ul>
      </DocSection>

      <DocSection title="Order rejected: &ldquo;reduce-only violation&rdquo;">
        <p>
          You flagged the order reduce-only but the size is larger than
          your existing position (or in the wrong direction). Reduce the
          size to ≤ your current position size, or uncheck reduce-only if
          you actually want to flip direction.
        </p>
      </DocSection>

      <DocSection title="TP/SL didn&apos;t fire">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            Confirm the trigger price was actually hit on Hyperliquid&apos;s
            mark price, not just the index. Stops trigger on mark.
          </li>
          <li>
            For stop-limit orders, check the limit price — if it was set
            too tight, the trigger fired but no fill happened.
          </li>
          <li>
            If using <strong>brackets on an order that never opened</strong>,
            the brackets don&apos;t exist yet. They only attach after the
            entry fills.
          </li>
        </ul>
      </DocSection>

      <Callout type="tip" title="Fastest support path">
        Drop the issue in{" "}
        <a
          href="https://discord.gg/YwRhJtXESx"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--mint)] underline"
        >
          Discord
        </a>{" "}
        with: (1) what you tried, (2) what happened, (3) screenshots or tx
        hash. Median response is &lt;30 min during waking hours.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/hl-agent", label: "HL agent renewal" },
          { href: "/docs/unified-account", label: "Unified Account" },
          { href: "/docs/wallet-security", label: "Wallet security" },
        ]}
      />
    </DocBody>
  );
}
