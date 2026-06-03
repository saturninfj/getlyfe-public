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
  title: "Referral program — Docs",
  description:
    "Earn 10% of the builder fee from anyone who signs up through your referral link. Automatic, on-chain, no claim.",
};

export default function ReferralPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Referral program"
        audience="Newbie"
        intro="Share your link, earn 10% of every builder fee your referrals generate — forever. Automatic, on-chain, no claim button."
      />

      <VideoPlaceholder title="How the referral program works" youtubeId="usyKhPEwLpY" />

      <DocSection title="The deal in one line">
        <p>
          Send someone your referral link. They sign up, they trade, you
          earn <strong>10% of the 0.05% builder fee</strong> they pay,
          credited per-trade in real time. Forever — no cliff, no expiry,
          no minimum payout.
        </p>
      </DocSection>

      <DocSection title="Worked example">
        <p>
          Your friend signs up via your link and trades $10,000 of BTC perps
          in their first month.
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Total builder fee they paid: $10,000 × 0.05% = <strong>$5</strong></li>
          <li>Your cut: $5 × 10% = <strong>$0.50</strong></li>
        </ul>
        <p>
          Small per-trader. But: stack 20 active traders, and that&apos;s
          $10/mo. Stack 200, that&apos;s $100/mo. Scales linearly with how
          many active traders you bring.
        </p>
      </DocSection>

      <DocSection title="How to share your link">
        <Steps>
          <Step n={1}>
            Open <strong>Portfolio → Referrals</strong> (or the{" "}
            <a href="/points" className="text-[var(--mint)] underline">
              Points
            </a>{" "}
            page).
          </Step>
          <Step n={2}>
            Copy your unique referral link. It looks like{" "}
            <code className="rounded bg-card px-1.5 py-0.5 font-mono text-xs">
              getlyfe.xyz/?ref=YOURCODE
            </code>
            .
          </Step>
          <Step n={3}>
            Share it — Twitter, Discord, group chat, in person. Every
            sign-up that comes through that link is permanently tied to
            your wallet.
          </Step>
          <Step n={4}>
            Track your earnings on the same page. Updates per trade, no
            delay.
          </Step>
        </Steps>
      </DocSection>

      <Callout type="tip" title="Pays out automatically">
        Referral fees credit straight to your wallet as USDC after each
        referee trade. No claim, no withdrawal step, no &ldquo;minimum to
        cash out.&rdquo;
      </Callout>

      <DocSection title="FAQ">
        <ul className="space-y-3 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Does my friend pay more for using my link?</strong> No.
            The 10% comes out of get lyfe&apos;s 0.05%, not their trade. They
            pay the exact same fee as everyone else.
          </li>
          <li>
            <strong>Can I refer myself?</strong> Self-referrals are
            detected and filtered. Don&apos;t bother trying.
          </li>
          <li>
            <strong>What if my referee never trades?</strong> You earn
            nothing on that referee. Earnings only fire on actual trade
            volume.
          </li>
          <li>
            <strong>Does it apply to spot swaps too?</strong> No — only on
            trades that pay the builder fee (perps + prediction markets).
            Pure spot swaps don&apos;t have a builder fee.
          </li>
          <li>
            <strong>Does it expire?</strong> No. Once attributed, the
            relationship is permanent.
          </li>
        </ul>
      </DocSection>

      <Callout type="info" title="Referral attribution is on-chain">
        Your referee&apos;s wallet is permanently linked to yours via an
        EIP-712 signature stored on Hyperliquid. We can&apos;t reassign
        attribution after the fact — even if someone asks. Makes the
        program tamper-proof, but means careful linking up front.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/trading/builder-fee", label: "Builder fee (where the 10% comes from)" },
          { href: "/docs/leaderboard", label: "Leaderboard mechanics" },
          { href: "/docs/sign-up", label: "How to sign up" },
        ]}
      />
    </DocBody>
  );
}
