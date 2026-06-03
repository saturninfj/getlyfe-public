"use client";

import dynamic from "next/dynamic";
import { LiteBottomNav } from "@/components/lite-bottom-nav";
import { AgentPinProvider } from "@/components/agent-pin-context";

// Both depend on browser localStorage / window. Skip SSR to avoid hydration errors.
const Web3Provider = dynamic(
  () => import("@/components/web3-provider").then((m) => m.Web3Provider),
  { ssr: false }
);
const SiteNav = dynamic(
  () => import("@/components/site-nav").then((m) => m.SiteNav),
  { ssr: false }
);
// AutoSign reads useHlAgent which depends on the Web3Provider context, so
// it has to mount inside the provider tree — but also no-op until connect.
const AutoSign = dynamic(
  () => import("@/components/auto-sign").then((m) => m.AutoSign),
  { ssr: false }
);
// AutoLogin pops the Privy modal when URL has ?login=1 (set by tweet
// drafts from getlyfe-x-agent). Lives inside Web3Provider so usePrivy
// resolves correctly.
const AutoLogin = dynamic(
  () => import("@/components/auto-login").then((m) => m.AutoLogin),
  { ssr: false }
);
// First-run 3-step onboarding modal (P70). Lives inside Web3Provider so
// useHlAgent + useSetupProgress resolve.
const OnboardingWizard = dynamic(
  () => import("@/components/onboarding-wizard").then((m) => m.OnboardingWizard),
  { ssr: false }
);
// PIN modal needs window for crypto + localStorage. Skip SSR.
const AgentPinModal = dynamic(
  () => import("@/components/agent-pin-modal").then((m) => m.AgentPinModal),
  { ssr: false }
);

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Web3Provider>
      <AgentPinProvider>
        <SiteNav />
        <AutoSign />
        <AutoLogin />
        <OnboardingWizard />
        {children}
        <LiteBottomNav />
        <AgentPinModal />
      </AgentPinProvider>
    </Web3Provider>
  );
}
