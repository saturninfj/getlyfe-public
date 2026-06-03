"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, Shield, X, Zap, Lock } from "lucide-react";
import { useHlAgent } from "@/lib/use-hl-agent";
import { useSetupProgress } from "@/lib/use-setup-progress";

/**
 * 3-step first-run onboarding modal. Fires once per address on first
 * authenticated load.
 *
 *   Step 1 — Why: short pitch + 3 brand badges (No KYC / 0.05% / Self-custody)
 *   Step 2 — Setup: live progress from useSetupProgress (Connect / Agent /
 *            Funds). AutoSign in app-shell drives the actual signatures
 *            in parallel; this step just visualizes.
 *   Step 3 — First trade: CTA to /perps/BTC. User picks size + side
 *            themselves on the perp page.
 *
 * Dismissible at any step. Completion + dismissal write
 * `getlyfe.onboardingDone:<addr>=1` so future sessions skip the modal.
 */

const KEY_PREFIX = "getlyfe.onboardingDone:";

export function OnboardingWizard() {
  const { isConnected, address } = useHlAgent();
  const { steps: setupSteps, complete: setupComplete } = useSetupProgress();
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  // Decide whether to surface on each (address, isConnected) change. Only
  // pop for connected addresses that:
  //   1. haven't completed onboarding before (no flag), AND
  //   2. don't already have any HL activity (otherwise the wizard's
  //      "One-time setup" step gets stuck on Agent/Funds spinners even
  //      though the user is clearly approved — Gin 2026-05-27 hit this
  //      on his existing prod wallet after the P70 deploy.)
  //
  // Probe HL spot + perp state ONCE on mount. If there's any USDC, any
  // open position, or any account value → existing user, silently mark
  // onboarding done and skip the modal entirely.
  useEffect(() => {
    if (!isConnected || !address) {
      setOpen(false);
      return;
    }
    if (typeof window === "undefined") return;
    const key = `${KEY_PREFIX}${address.toLowerCase()}`;
    if (localStorage.getItem(key) === "1") {
      setOpen(false);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const [spot, perp] = await Promise.all([
          fetch("https://api.hyperliquid.xyz/info", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "spotClearinghouseState",
              user: address.toLowerCase(),
            }),
          }).then((r) => r.json()),
          fetch("https://api.hyperliquid.xyz/info", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "clearinghouseState",
              user: address.toLowerCase(),
            }),
          }).then((r) => r.json()),
        ]);
        if (!alive) return;
        const usdc = Number(
          (spot?.balances ?? []).find(
            (b: { coin: string; total: string }) => b.coin === "USDC",
          )?.total ?? 0,
        );
        const accountValue = Number(perp?.marginSummary?.accountValue ?? 0);
        const hasPositions = Array.isArray(perp?.assetPositions)
          && perp.assetPositions.length > 0;
        const isExistingUser = usdc > 0.01 || accountValue > 0.01 || hasPositions;
        if (isExistingUser) {
          try {
            localStorage.setItem(key, "1");
          } catch {}
          setOpen(false);
          return;
        }
        setOpen(true);
        setStep(0);
      } catch {
        // Network blip — surface the modal anyway. Skip button still works.
        setOpen(true);
        setStep(0);
      }
    })();
    return () => {
      alive = false;
    };
  }, [isConnected, address]);

  function complete() {
    if (typeof window !== "undefined" && address) {
      try {
        localStorage.setItem(
          `${KEY_PREFIX}${address.toLowerCase()}`,
          "1",
        );
      } catch {}
    }
    setOpen(false);
  }

  function next() {
    setStep((s) => Math.min(s + 1, 2));
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      style={{ background: "rgba(5, 0, 20, 0.75)", backdropFilter: "blur(8px)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) complete();
      }}
    >
      <div className="w-full max-w-md term-card rounded-2xl p-6 relative">
        <button
          type="button"
          aria-label="Skip onboarding"
          onClick={complete}
          className="absolute top-3 right-3 size-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary flex items-center justify-center"
        >
          <X className="size-4" />
        </button>

        {/* Step indicator dots */}
        <div className="flex items-center gap-1.5 mb-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i <= step ? "bg-[var(--mint)]" : "bg-secondary"
              }`}
            />
          ))}
        </div>

        {step === 0 && <WhyPanel onNext={next} />}
        {step === 1 && (
          <SetupPanel
            setupSteps={setupSteps}
            setupComplete={setupComplete}
            onNext={next}
          />
        )}
        {step === 2 && (
          <FirstTradePanel
            onDone={() => {
              complete();
              router.push("/perps/BTC");
            }}
            onSkip={complete}
          />
        )}
      </div>
    </div>
  );
}

function WhyPanel({ onNext }: { onNext: () => void }) {
  return (
    <>
      <h2 className="text-xl font-semibold tracking-tight">
        Welcome to get lyfe
      </h2>
      <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
        Trade stocks, gold, crypto. Bet on real events. Powered by
        Hyperliquid — no KYC, no middleman.
      </p>
      <div className="mt-5 space-y-2.5">
        <Badge icon={<Shield className="size-4" />} text="No KYC, no ID" />
        <Badge icon={<Zap className="size-4" />} text="0.05% builder fee, no spread" />
        <Badge icon={<Lock className="size-4" />} text="Self-custody — your keys, your funds" />
      </div>
      <button
        onClick={onNext}
        className="mt-6 w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[var(--mint)] text-[var(--primary-foreground)] text-sm font-semibold tracking-tight hover:opacity-90 transition-opacity"
      >
        Get started <ArrowRight className="size-4" />
      </button>
    </>
  );
}

function SetupPanel({
  setupSteps,
  setupComplete,
  onNext,
}: {
  setupSteps: { id: string; label: string; done: boolean }[];
  setupComplete: boolean;
  onNext: () => void;
}) {
  return (
    <>
      <h2 className="text-xl font-semibold tracking-tight">
        One-time setup
      </h2>
      <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
        Approve the trading agent + deposit. One signature, done forever.
        Signing your wallet right now in the background.
      </p>
      <div className="mt-5 space-y-2.5">
        {setupSteps.map((s) => (
          <div
            key={s.id}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-border bg-card/50"
          >
            {s.done ? (
              <div className="size-7 rounded-full bg-[var(--mint)]/20 text-[var(--mint)] flex items-center justify-center shrink-0">
                <Check className="size-4" />
              </div>
            ) : (
              <div className="size-7 rounded-full bg-secondary text-muted-foreground flex items-center justify-center shrink-0">
                <Loader2 className="size-4 animate-spin" />
              </div>
            )}
            <div className="text-sm font-medium">{s.label}</div>
          </div>
        ))}
      </div>
      <button
        onClick={onNext}
        disabled={!setupComplete}
        className="mt-6 w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[var(--mint)] text-[var(--primary-foreground)] text-sm font-semibold tracking-tight hover:opacity-90 transition-opacity disabled:opacity-50"
      >
        {setupComplete ? (
          <>
            Continue <ArrowRight className="size-4" />
          </>
        ) : (
          "Setting up…"
        )}
      </button>
      {!setupComplete && (
        <button
          onClick={onNext}
          className="mt-2 w-full text-xs text-muted-foreground hover:text-foreground"
        >
          Skip — I'll finish setup later
        </button>
      )}
    </>
  );
}

function FirstTradePanel({
  onDone,
  onSkip,
}: {
  onDone: () => void;
  onSkip: () => void;
}) {
  return (
    <>
      <h2 className="text-xl font-semibold tracking-tight">
        Place your first trade
      </h2>
      <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
        Start small — $5 BTC long takes 10 seconds. You can close
        anytime, no minimum hold.
      </p>
      <div className="mt-5 p-4 rounded-lg border border-[var(--mint)]/30 bg-[var(--mint)]/5">
        <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] font-mono">
          Suggested first trade
        </div>
        <div className="font-mono text-2xl font-semibold mt-1">
          $5 LONG BTC
        </div>
        <div className="text-xs text-muted-foreground mt-1">
          ~10× leverage · fees ~$0.0025 · liq stays comfortable
        </div>
      </div>
      <button
        onClick={onDone}
        className="mt-5 w-full inline-flex items-center justify-center gap-2 h-11 rounded-lg bg-[var(--mint)] text-[var(--primary-foreground)] text-sm font-semibold tracking-tight hover:opacity-90 transition-opacity"
      >
        Open BTC trade <ArrowRight className="size-4" />
      </button>
      <button
        onClick={onSkip}
        className="mt-2 w-full text-xs text-muted-foreground hover:text-foreground"
      >
        Explore on my own
      </button>
    </>
  );
}

function Badge({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-lg border border-border bg-card/50">
      <div className="size-7 rounded-full bg-[var(--mint)]/20 text-[var(--mint)] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="text-sm">{text}</div>
    </div>
  );
}
