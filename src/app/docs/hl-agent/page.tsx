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
  title: "HL agent system — Docs",
  description:
    "How Hyperliquid trading agents work, why they exist, their scope, expiry, and security model.",
};

export default function HlAgentPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="HL agent system"
        audience="Advanced"
        intro="The HL (Hyperliquid) agent is the scoped signing key that lets get lyfe place orders for you without prompting a wallet signature every trade. Here's the full mental model."
      />

      <VideoPlaceholder title="HL agents explained (5 min)" youtubeId="RgiKGi3c-Rs" />

      <DocSection title="The problem agents solve">
        <p>
          Every Hyperliquid action — placing an order, canceling, modifying
          a TP/SL — requires a signed message. If you had to approve each
          one in your wallet, trading would be miserable: 3 popups to open
          a position with brackets, 1 popup per cancel, 1 popup per adjust.
        </p>
        <p>
          Hyperliquid&apos;s solution: <strong>agents</strong>. You sign{" "}
          <em>once</em> to authorize a separate key to act on your behalf
          within a defined scope. After that, the agent signs orders
          server-side and you trade without interruption.
        </p>
      </DocSection>

      <DocSection title="What the agent can and can&apos;t do">
        <p>
          The agent is <strong>scoped</strong>. It can:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Place, cancel, and modify Hyperliquid orders</li>
          <li>Set TP/SL brackets</li>
          <li>Adjust leverage and isolated/cross margin settings</li>
          <li>Submit USDC ↔ USDH spot swaps</li>
          <li>
            Charge up to <strong>0.05% builder fee</strong> (hardcoded
            ceiling)
          </li>
        </ul>
        <p>
          It <strong>cannot</strong>:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Withdraw funds to any external address</li>
          <li>Transfer funds out of your Hyperliquid account</li>
          <li>Charge more than 0.05% builder fee</li>
          <li>Act after its 180-day expiry</li>
        </ul>
      </DocSection>

      <Callout type="important" title="Withdrawals stay yours">
        Withdrawals require your <strong>main wallet</strong> signature, not
        the agent&apos;s. Even if the agent key were leaked, the worst-case
        scenario is bad trades inside Hyperliquid — funds can&apos;t be
        siphoned to an attacker&apos;s wallet.
      </Callout>

      <DocSection title="Where the agent key lives">
        <p>
          Generated locally in your browser when you approve, encrypted
          with your 6-digit PIN (PBKDF2 + AES-GCM), and stored in browser
          storage. A copy of the encrypted blob lives on our backend so the
          agent works across devices when you log in elsewhere.
        </p>
        <p>
          We never see the plaintext key. Decryption only happens
          client-side, in memory, after you enter your PIN.
        </p>
      </DocSection>

      <DocSection title="Approval flow">
        <p>
          First time you trade (or after expiry), you&apos;ll see the{" "}
          <strong>approveAgent</strong> prompt. This is a single signature
          from your main wallet that tells Hyperliquid:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            &ldquo;This agent address [0x…] can act for me, with up to 0.05%
            builder fee, until [today + 180 days].&rdquo;
          </li>
        </ul>
        <p>
          Hyperliquid records this on-chain. From that moment forward, the
          agent signs your orders directly — no more popups.
        </p>
      </DocSection>

      <DocSection title="Expiry + renewal">
        <p>
          Every agent expires <strong>180 days</strong> after approval.
          When it does, the next trade prompts <strong>auto re-auth</strong>{" "}
          — a fresh approveAgent signature that issues a new key with a
          new 180-day window.
        </p>
        <p>
          This is a deliberate forcing function: rotating keys regularly
          limits the blast radius if a key were ever exposed. You get a
          notification ~7 days before expiry so it doesn&apos;t catch you
          mid-trade.
        </p>
      </DocSection>

      <DocSection title="Revoking the agent">
        <p>
          From <strong>Settings → Trading → HL Agent</strong>, click{" "}
          <strong>Revoke</strong>. This sends an on-chain revoke transaction
          (signed by your main wallet). After confirmation, the agent
          can&apos;t place any more orders until you re-approve.
        </p>
        <p>
          Use this if: you&apos;re switching devices and want a clean slate,
          you suspect anything weird, or you&apos;re stepping away from get
          lyfe for a while.
        </p>
      </DocSection>

      <Callout type="tip">
        You can have <strong>multiple agents</strong> across devices, all
        scoped to the same wallet. Hyperliquid allows this. Useful if you
        trade from desktop + mobile and want independent keys.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/self-custody", label: "Self-custody explained" },
          { href: "/docs/wallet-security", label: "Wallet security best practices" },
          { href: "/docs/trading/builder-fee", label: "Builder fee (the 0.05% cap)" },
        ]}
      />
    </DocBody>
  );
}
