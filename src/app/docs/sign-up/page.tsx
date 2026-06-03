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
  title: "How to sign up — Docs",
  description:
    "Sign up for get lyfe in 60 seconds: email login, embedded wallet, 6-digit PIN, and your first deposit.",
};

export default function SignUpPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="How to sign up"
        audience="Newbie"
        intro="60-second walkthrough from zero to first deposit. No seed phrase, no extension, no KYC."
      />

      <VideoPlaceholder title="Sign up + your first deposit (90 seconds)" youtubeId="FpbwAVG-5b8" />

      <DocSection title="What you need">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>An email address or Google account</li>
          <li>
            Some <strong>USDC on Arbitrum</strong> to deposit (you can buy
            this on any major exchange and withdraw to your get lyfe wallet)
          </li>
          <li>~2 minutes</li>
        </ul>
      </DocSection>

      <DocSection title="Step by step">
        <Steps>
          <Step n={1}>
            Open{" "}
            <a
              href="https://getlyfe.xyz"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--mint)] underline"
            >
              getlyfe.xyz
            </a>{" "}
            and click <strong>Connect</strong> in the top right.
          </Step>
          <Step n={2}>
            Choose <strong>Login with email</strong> or <strong>Google</strong>
            . Privy emails you a 6-digit code (or completes Google OAuth) and
            spins up an embedded wallet bound to your account.
          </Step>
          <Step n={3}>
            Set a <strong>6-digit PIN</strong>. This encrypts the trading
            agent key locally — even our servers can&apos;t spend your funds
            without it.
          </Step>
          <Step n={4}>
            Sign the <strong>agent approval</strong> when prompted. This is a
            one-time signature that lets get lyfe route your orders to
            Hyperliquid. It expires after 180 days and you can revoke it any
            time.
          </Step>
          <Step n={5}>
            Deposit USDC from Arbitrum (see the{" "}
            <a href="/docs/deposit" className="text-[var(--mint)] underline">
              deposit guide
            </a>
            ) and trade.
          </Step>
        </Steps>
      </DocSection>

      <Callout type="important" title="Save your PIN">
        Your 6-digit PIN encrypts the agent key locally. If you forget it,
        you&apos;ll re-sign the agent on next login — no funds lost, but mild
        annoyance. Treat it like a phone passcode.
      </Callout>

      <DocSection title="What happens behind the scenes">
        <p>
          When you sign up, three things get provisioned automatically:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>An embedded wallet</strong> (via Privy) — your main
            address. Holds your USDC. Key is encrypted client-side, recoverable
            via your email/Google login.
          </li>
          <li>
            <strong>A trading agent</strong> — a separate scoped key that
            signs Hyperliquid orders on your behalf. Capped to a 0.05% max
            builder fee, expires after 180 days.
          </li>
          <li>
            <strong>A Hyperliquid account</strong> — initialized on first
            deposit. This is where your perp margin and spot balances live.
          </li>
        </ul>
      </DocSection>

      <Callout type="tip">
        On mobile? get lyfe is a PWA — &ldquo;Add to Home Screen&rdquo; from
        Safari or Chrome to get a near-native app experience.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/deposit", label: "Deposit USDC from Arbitrum" },
          { href: "/docs/self-custody", label: "Self-custody explained" },
          { href: "/docs/hl-agent", label: "How the HL agent works" },
        ]}
      />
    </DocBody>
  );
}
