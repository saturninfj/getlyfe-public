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
  title: "Wallet security — Docs",
  description:
    "Best practices for keeping your get lyfe wallet safe: PIN, email account, device hygiene, phishing.",
};

export default function WalletSecurityPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Wallet security best practices"
        audience="Newbie"
        intro="Self-custody means you carry the risk. Here's the short list of habits that prevent 99% of wallet loss scenarios."
      />

      <VideoPlaceholder title="Wallet security in 5 habits" youtubeId="hsLHzGNxiAk" />

      <DocSection title="1. Protect your email">
        <p>
          Your get lyfe wallet recovers via the email or Google account you
          signed up with. Whoever controls that account controls the wallet
          recovery path.
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Enable 2FA on your email.</strong> Use an authenticator
            app (Aegis, 1Password, Authy), not SMS. SIM swap attacks are
            real.
          </li>
          <li>
            <strong>Strong, unique password.</strong> Use a password
            manager. Reused passwords get popped in breaches.
          </li>
          <li>
            <strong>Watch login alerts.</strong> Most providers email you on
            new device logins. Read them.
          </li>
        </ul>
      </DocSection>

      <DocSection title="2. Protect your PIN">
        <p>
          The 6-digit PIN encrypts your agent key locally. It&apos;s not a
          recovery seed — losing it just means re-signing the agent — but
          treat it like your phone passcode anyway:
        </p>
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>Don&apos;t reuse it from other accounts</li>
          <li>Don&apos;t share it</li>
          <li>
            Don&apos;t type it into a get lyfe browser tab on someone
            else&apos;s machine
          </li>
        </ul>
      </DocSection>

      <DocSection title="3. Bookmark the real URL">
        <p>
          Always navigate to{" "}
          <a
            href="https://getlyfe.xyz"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--mint)] underline"
          >
            getlyfe.xyz
          </a>{" "}
          from your own bookmark — not from a search ad, not from a Discord
          DM link, not from an email. Phishing clones are the #1 attack on
          trading wallets.
        </p>
      </DocSection>

      <Callout type="important" title="Nobody from get lyfe will DM you">
        Real support happens in public Discord channels. If someone DMs you
        claiming to be &ldquo;get lyfe support&rdquo;, asking for your PIN,
        seed, or to click a link — they&apos;re a scammer. Report and
        block.
      </Callout>

      <DocSection title="4. Device hygiene">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            Keep your browser updated — old Chrome/Safari versions ship with
            patched-but-unpatched vulnerabilities
          </li>
          <li>
            Don&apos;t install random browser extensions, especially ones
            that ask for &ldquo;access to all data on all sites&rdquo;
          </li>
          <li>
            Lock your device when you walk away. Even a 30-second window is
            enough for a casual snoop to drain a logged-in session
          </li>
        </ul>
      </DocSection>

      <DocSection title="5. Revoke when in doubt">
        <p>
          If you ever suspect anything weird — strange login email, lost
          device with your session active, you typed your PIN into a tab
          you&apos;re no longer sure was real:
        </p>
        <ol className="space-y-2 list-decimal pl-5 marker:text-[var(--mint)]">
          <li>
            Log into get lyfe from a clean device and{" "}
            <strong>revoke the agent</strong> (Settings → Trading)
          </li>
          <li>
            <strong>Change your email password</strong> and rotate 2FA
          </li>
          <li>
            Move funds: withdraw USDC to a fresh Arbitrum wallet you set up
            from scratch
          </li>
        </ol>
      </DocSection>

      <Callout type="tip">
        For larger balances ($10k+), consider connecting an external
        hardware wallet (Ledger, Trezor) via WalletConnect instead of using
        the embedded Privy wallet. Same get lyfe UX, but with a physical
        signing device.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/hl-agent", label: "HL agent (revoke + scope)" },
          { href: "/docs/self-custody", label: "Self-custody explained" },
          { href: "/docs/troubleshooting", label: "Common issues + fixes" },
        ]}
      />
    </DocBody>
  );
}
