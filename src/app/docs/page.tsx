import type { Metadata } from "next";
import Link from "next/link";
import {
  Sparkles,
  Wallet,
  TrendingUp,
  ShieldCheck,
  Trophy,
  ArrowRight,
} from "lucide-react";
import { Callout } from "@/components/docs/callout";

export const metadata: Metadata = {
  title: "Docs — get lyfe",
  description:
    "Everything you need to start trading on get lyfe: onboarding, deposits, fees, self-custody, trading modes, and rewards.",
};

type SectionDef = {
  title: string;
  blurb: string;
  Icon: typeof Sparkles;
  links: { href: string; label: string }[];
};

const SECTIONS: SectionDef[] = [
  {
    title: "Getting Started",
    blurb: "What get lyfe is and how to get on it in 60 seconds.",
    Icon: Sparkles,
    links: [
      { href: "/docs/what-is-get-lyfe", label: "What is get lyfe?" },
      { href: "/docs/sign-up", label: "How to sign up" },
      { href: "/docs/self-custody", label: "Self-custody explained" },
      { href: "/docs/glossary", label: "Glossary" },
    ],
  },
  {
    title: "Money Flow",
    blurb: "Move USDC in and out, and how the spot/perp wallets connect.",
    Icon: Wallet,
    links: [
      { href: "/docs/deposit", label: "Deposit USDC from Arbitrum" },
      { href: "/docs/withdraw", label: "Withdraw USDC to Arbitrum" },
      { href: "/docs/usdc-usdh-swap", label: "USDC ↔ USDH swap" },
      { href: "/docs/unified-account", label: "Unified Account" },
    ],
  },
  {
    title: "Trading",
    blurb: "Perps, predictions, and the difference between Lite and Pro.",
    Icon: TrendingUp,
    links: [
      { href: "/docs/trading/lite", label: "Lite mode" },
      { href: "/docs/trading/pro", label: "Pro mode" },
      { href: "/docs/trading/predict", label: "Prediction markets" },
      { href: "/docs/trading/builder-fee", label: "Builder fee" },
    ],
  },
  {
    title: "Advanced",
    blurb: "Under the hood: agents, security, and troubleshooting.",
    Icon: ShieldCheck,
    links: [
      { href: "/docs/hl-agent", label: "HL agent system" },
      { href: "/docs/wallet-security", label: "Wallet security" },
      { href: "/docs/troubleshooting", label: "Troubleshooting" },
    ],
  },
  {
    title: "Rewards",
    blurb: "Earn from referrals and climb the leaderboard.",
    Icon: Trophy,
    links: [
      { href: "/docs/referral", label: "Referral program" },
      { href: "/docs/leaderboard", label: "Leaderboard mechanics" },
    ],
  },
];

export default function DocsIndexPage() {
  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)]">
          Documentation
        </div>
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
          get lyfe docs
        </h1>
        <p className="text-base text-muted-foreground leading-relaxed">
          The full manual: how get lyfe works, how to onboard, how to trade,
          and how to earn. Newbie-friendly where it should be, technical where
          it matters.
        </p>
      </header>

      <Callout type="tip" title="What's new">
        Docs were rebuilt as a multi-page guide. Brand new sections on{" "}
        <Link href="/docs/hl-agent" className="text-[var(--mint)] underline">
          HL agents
        </Link>
        ,{" "}
        <Link
          href="/docs/unified-account"
          className="text-[var(--mint)] underline"
        >
          Unified Account
        </Link>
        , and{" "}
        <Link
          href="/docs/trading/builder-fee"
          className="text-[var(--mint)] underline"
        >
          builder fee
        </Link>{" "}
        explainers.
      </Callout>

      <div className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((section) => {
          const Icon = section.Icon;
          return (
            <div
              key={section.title}
              className="group rounded-xl border border-border bg-card/40 p-5 transition-colors hover:border-[var(--mint)]/40"
            >
              <div className="mb-4 flex items-start gap-3">
                <div className="flex size-9 items-center justify-center rounded-lg bg-[var(--mint)]/10 ring-1 ring-[var(--mint)]/30">
                  <Icon className="size-4 text-[var(--mint)]" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold tracking-tight">
                    {section.title}
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {section.blurb}
                  </p>
                </div>
              </div>
              <ul className="space-y-1.5">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group/link flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-[var(--mint)]/5 hover:text-[var(--mint)]"
                    >
                      <span>{link.label}</span>
                      <ArrowRight
                        className="size-3.5 opacity-0 transition-all group-hover/link:opacity-100 group-hover/link:translate-x-0.5"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <section className="rounded-xl border border-border bg-card/30 p-5 text-sm leading-relaxed text-muted-foreground">
        Can&apos;t find what you need? Active support runs through our{" "}
        <Link
          href="https://discord.gg/YwRhJtXESx"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--mint)] underline"
        >
          Discord
        </Link>
        . Bug reports, feature requests, and trading questions all welcome.
      </section>
    </div>
  );
}
