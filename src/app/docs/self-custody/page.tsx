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
  title: "Self-custody explained — Docs",
  description:
    "Why get lyfe is non-custodial: how Privy embedded wallets and HL agents keep your funds yours.",
};

export default function SelfCustodyPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Self-custody explained"
        audience="Newbie"
        intro="Self-custody means you control the keys to your funds. Here's what that means on get lyfe and what the trade-offs are."
      />

      <VideoPlaceholder title="Self-custody on get lyfe (the 2-minute version)" youtubeId="AcZZ4WsZLsY" />

      <DocSection title="Custody, defined">
        <p>
          When you put money on Binance, Binance holds it. They have the keys.
          You have an IOU. If they freeze your account, lose the funds, or
          get hacked, you lose access. That&apos;s <strong>custodial</strong>.
        </p>
        <p>
          When you put money on MetaMask, you hold the keys. No company can
          freeze you, but if you lose your seed phrase, the funds are gone
          forever. That&apos;s <strong>self-custodial</strong>.
        </p>
        <p>
          get lyfe uses <strong>email-recoverable self-custody</strong> via
          Privy: the keys are yours, but recovery goes through your email or
          Google login instead of a seed phrase you have to write down.
        </p>
      </DocSection>

      <DocSection title="The two keys that matter">
        <ul className="space-y-3 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Embedded wallet key.</strong> Encrypted client-side and
            split across Privy&apos;s infrastructure + your authenticated
            session. Holds your USDC. Recoverable via the email/social you
            signed up with.
          </li>
          <li>
            <strong>Agent key.</strong> A separate, scoped signing key with a
            180-day expiry and a hard cap of 0.05% builder fee per trade.
            Encrypted locally with your 6-digit PIN. Used to sign every
            Hyperliquid order so you don&apos;t have to approve each one.
          </li>
        </ul>
        <p>
          Neither key ever sits on our servers in plaintext. get lyfe
          can&apos;t move your funds — only you, your wallet, and (within
          the agent&apos;s narrow scope) the agent can.
        </p>
      </DocSection>

      <Callout type="important" title="What we can&apos;t do">
        We <strong>cannot</strong> withdraw from your wallet. We{" "}
        <strong>cannot</strong> trade outside the agent&apos;s scope. We{" "}
        <strong>cannot</strong> freeze your account. If get lyfe disappears
        tomorrow, your funds are still on-chain and accessible via Hyperliquid
        directly.
      </Callout>

      <DocSection title="What we can do">
        <p>
          We control the frontend code path. That&apos;s a real trust surface:
          if our code is buggy or compromised, it could route your trades
          poorly within the agent&apos;s constraints. We mitigate this with
          open-source-style{" "}
          <strong>Get Lyfe Improvement Proposals (GIPs)</strong> reviewed
          publicly in Discord before each production push.
        </p>
        <p>
          The agent is also capped — max 0.05% builder fee, expires in 180
          days, only signs Hyperliquid actions (not wallet withdrawals). The
          blast radius of a worst-case bug is small.
        </p>
      </DocSection>

      <DocSection title="How to verify it yourself">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            Check your wallet on{" "}
            <a
              href="https://arbiscan.io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--mint)] underline"
            >
              Arbiscan
            </a>
            : your USDC balance is right there, no get-lyfe contract in the
            middle.
          </li>
          <li>
            Check your Hyperliquid account at{" "}
            <a
              href="https://app.hyperliquid.xyz"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--mint)] underline"
            >
              app.hyperliquid.xyz
            </a>{" "}
            using the same wallet address — same positions, same balance.
          </li>
          <li>
            Revoke the agent any time from <strong>Settings</strong>. Your
            funds stay; only the auto-routing stops.
          </li>
        </ul>
      </DocSection>

      <RelatedLinks
        links={[
          { href: "/docs/hl-agent", label: "How the HL agent works" },
          { href: "/docs/wallet-security", label: "Wallet security best practices" },
          { href: "/docs/sign-up", label: "Sign up walkthrough" },
        ]}
      />
    </DocBody>
  );
}
