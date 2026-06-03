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
  title: "Unified Account — Docs",
  description:
    "What Hyperliquid's Unified Account does, when to enable it, and the gotchas (especially around withdrawals).",
};

export default function UnifiedAccountPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Unified Account"
        audience="Advanced"
        intro="Unified Account pools your spot and perp balances into one margin pile. Convenient for active traders, but with some gotchas you should know before flipping it on."
      />

      <VideoPlaceholder title="Unified Account: what it does + when to use it" youtubeId="F7Urmrn8nnk" />

      <DocSection title="The default: split accounts">
        <p>
          By default, your Hyperliquid account has two separate buckets:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Perp account</strong> — holds USDC margin for perp
            positions
          </li>
          <li>
            <strong>Spot account</strong> — holds USDC and USDH (and any
            other Hyperliquid spot tokens) for spot trades and prediction
            markets
          </li>
        </ul>
        <p>
          They&apos;re independent. Moving funds between them is a fast
          internal transfer, but it&apos;s an explicit action.
        </p>
      </DocSection>

      <DocSection title="With Unified Account on">
        <p>
          Hyperliquid treats the two buckets as <strong>one combined pool</strong>{" "}
          for margin purposes. Benefits:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            Your spot holdings (USDC, USDH, spot tokens) can count toward
            perp margin
          </li>
          <li>No internal transfers needed between products</li>
          <li>
            Cross-product strategies (e.g. hedging a spot bag with a perp
            short) become simpler to size
          </li>
        </ul>
      </DocSection>

      <Callout type="important" title="Withdrawal gotcha">
        With Unified Account active, withdrawals behave differently. If you
        have spot tokens (USDH, prediction market shares, other spot
        balances) commingled with perp margin, you may not be able to
        withdraw the full USDC balance until the spot side is converted or
        positions closed. <strong>If withdrawal fails unexpectedly, disable
        Unified Account first, then retry.</strong>
      </Callout>

      <DocSection title="When to enable it">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>You actively trade both perps and prediction markets</li>
          <li>You hold spot positions you want to use as collateral</li>
          <li>You&apos;re comfortable managing combined margin</li>
        </ul>
      </DocSection>

      <DocSection title="When to leave it off">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>You only trade one product type</li>
          <li>You want simple, clean withdrawals</li>
          <li>You&apos;re still learning how Hyperliquid margins work</li>
        </ul>
      </DocSection>

      <DocSection title="How to toggle">
        <p>
          Open <strong>Settings → Account</strong> and flip <strong>Unified
          Account</strong>. Takes effect immediately on Hyperliquid. You can
          turn it back off any time — there&apos;s no migration step, just a
          re-classification of how your balances are margined.
        </p>
      </DocSection>

      <Callout type="tip">
        If you don&apos;t know whether you need this, leave it off. The
        split-account default is fine for 95% of users and avoids the
        withdrawal edge cases.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/withdraw", label: "Withdraw USDC" },
          { href: "/docs/usdc-usdh-swap", label: "USDC ↔ USDH swap" },
          { href: "/docs/troubleshooting", label: "Common issues + fixes" },
        ]}
      />
    </DocBody>
  );
}
