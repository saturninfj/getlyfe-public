"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useHlAgent } from "@/lib/use-hl-agent";
import { useTheme } from "@/components/theme-provider";
import { PortfolioOverview } from "@/components/portfolio-overview";
import { DepositClient } from "@/components/deposit-client";
import { WithdrawClient } from "@/components/withdraw-client";
import { SwapPanel } from "@/components/swap-panel";
import { SendClient } from "@/components/send-client";
import { OnboardingNudge } from "@/components/onboarding-nudge";

type Tab = "overview" | "deposit" | "withdraw" | "swap" | "send";

// Swap is intentionally absent from the visible nav after HL killed USDH
// (May 2026 — USDC is now the only quote asset). The tab handler still
// resolves so /portfolio?tab=swap deep-links keep working for users with
// legacy USDH dust to unwrap; the nudge in PortfolioOverview is the only
// surface that promotes it.
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "deposit", label: "Deposit" },
  { id: "withdraw", label: "Withdraw" },
  { id: "send", label: "Send" },
];

// Superset of TABS that also includes hidden "swap" — accepted by URL
// sync so legacy USDH-unwrap deep-links still resolve.
const ALL_TAB_IDS: Tab[] = ["overview", "deposit", "withdraw", "swap", "send"];

export function PortfolioClient() {
  const { address, isConnected, isAuthHydrating } = useHlAgent();
  const { mode } = useTheme();
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<Tab>("overview");

  // Sync from URL ?tab=... Accepts "swap" too even though it's hidden
  // from the visible nav (legacy USDH unwrap deep-link from the overview
  // nudge).
  useEffect(() => {
    const t = search.get("tab") as Tab | null;
    if (t && ALL_TAB_IDS.includes(t)) setTab(t);
  }, [search]);

  function go(id: Tab) {
    setTab(id);
    const params = new URLSearchParams(search.toString());
    if (id === "overview") params.delete("tab");
    else params.set("tab", id);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  if (!isConnected || !address) {
    // While wagmi is still reconnecting from persisted session, render a
    // neutral skeleton instead of the "Connect wallet" CTA. Otherwise the
    // unauthenticated state flashes for ~0.5–2s on every refresh before the
    // session restores. Gin 2026-05-27 hit this on home + portfolio.
    if (isAuthHydrating) {
      return (
        <div className="space-y-4">
          <Header mode={mode} />
          <div className="term-card rounded-md p-10 text-center">
            <div className="h-4 w-40 bg-secondary/60 rounded mx-auto animate-pulse" />
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <Header mode={mode} />
        <div className="term-card rounded-md p-10 text-center space-y-3">
          <div className="text-base text-muted-foreground">
            Connect your wallet to access portfolio.
          </div>
          <Link
            href="/settings"
            className="inline-block btn-mint rounded-md px-5 py-2 text-xs uppercase tracking-[0.2em]"
          >
            Connect wallet
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Header mode={mode} address={address as string} />
      <OnboardingNudge />
      <TabBar tab={tab} onChange={go} />

      <div className="pt-1">
        {tab === "overview" && <PortfolioOverview onDeposit={() => go("deposit")} />}
        {tab === "deposit" && <DepositClient />}
        {tab === "withdraw" && <WithdrawClient />}
        {tab === "swap" && (
          <div className="max-w-xl">
            <SwapPanel />
          </div>
        )}
        {tab === "send" && <SendClient />}
      </div>
    </div>
  );
}

function Header({ mode, address }: { mode: "lite" | "pro"; address?: string }) {
  return (
    <div className="flex items-baseline justify-between flex-wrap gap-2">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Portfolio</h1>
        {/* Pro shows the verbose subtitle; Lite skips it to save vertical space. */}
        {mode === "pro" && (
          <p className="text-xs text-muted-foreground mt-1">
            Hyperliquid account hub — positions, deposits, withdrawals.
          </p>
        )}
      </div>
      {address && (
        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
          {address.slice(0, 6)}…{address.slice(-4)}
        </div>
      )}
    </div>
  );
}

function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <div className="border-b border-border flex gap-1 overflow-x-auto -mx-1 px-1">
      {TABS.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`px-4 py-2.5 text-[11px] uppercase tracking-[0.2em] transition whitespace-nowrap border-b-2 ${
            tab === t.id
              ? "border-[var(--mint)] text-[var(--mint)]"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
