"use client";

import { useEffect, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { usePrivy, useExportWallet, useWallets } from "@privy-io/react-auth";
import { useHlAgent } from "@/lib/use-hl-agent";
import { agentTag, clearAllAgents } from "@/lib/hl-agent";
import { USING_PRIVY } from "@/lib/auth-mode";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Check, Lock, Wallet, TrendingUp, BarChart3, Briefcase, ArrowRight, Sparkles } from "lucide-react";
import { SetupProgress } from "@/components/setup-progress";
import { ReferralSection } from "@/components/referral-section";
import { AgentPinSettings } from "@/components/agent-pin-settings";
import { DexAbstractionSettings } from "@/components/dex-abstraction-settings";
import { UnifiedAccountSettings } from "@/components/unified-account-settings";

const HL_API = "https://api.hyperliquid.xyz/info";

export default function SettingsPage() {
  // Use HL identity (smart wallet when Privy + smart wallets, else EOA)
  // for the actual connection state. isConnected from useHlAgent already
  // reflects either path.
  const { address, agent, busy, error, approve, reset, ready, isConnected } =
    useHlAgent();
  const [usdcBalance, setUsdcBalance] = useState<number | null>(null);
  const [usdhBalance, setUsdhBalance] = useState<number | null>(null);

  // Fetch HL spot balances for connected wallet. Under Unified Account,
  // spot is the canonical USDC pool — perp clearinghouse mirrors the same
  // money, so we no longer surface it separately.
  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        const r = await fetch(HL_API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "spotClearinghouseState",
            user: (address as string).toLowerCase(),
          }),
        });
        const d = await r.json();
        if (!alive) return;
        const usdc = d.balances?.find(
          (b: { coin: string; total: string }) => b.coin === "USDC"
        );
        const usdh = d.balances?.find(
          (b: { coin: string; total: string }) => b.coin === "USDH"
        );
        setUsdcBalance(usdc ? Number(usdc.total) : 0);
        setUsdhBalance(usdh ? Number(usdh.total) : 0);
      } catch {}
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  const totalUsdc = usdcBalance ?? 0;
  const hasFunds = totalUsdc > 0.01;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)] mb-1">
          Setup
        </div>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
          Connect to trade
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          Sign in with your wallet, approve a trading agent, and you&apos;re
          ready.
        </p>
      </div>

      <SetupProgress />

      {/* Step 1: Connect wallet — Privy or RainbowKit depending on mode */}
      <Step
        n="01"
        title={USING_PRIVY ? "Login" : "Connect wallet"}
        done={isConnected}
        body={
          <div className="flex items-center gap-3 flex-wrap">
            {USING_PRIVY ? <PrivyConnectStep /> : <ConnectButton showBalance={false} chainStatus="icon" />}
            {address && (
              <span className="text-xs font-mono text-muted-foreground">
                {agentTag(address)}
              </span>
            )}
          </div>
        }
      />

      {/* Step 2: Approve agent */}
      <Step
        n="02"
        title="Approve trading agent"
        disabled={!isConnected}
        done={Boolean(agent?.approved)}
        body={
          !isConnected ? (
            <p className="text-xs text-muted-foreground">
              Connect wallet first.
            </p>
          ) : agent?.approved ? (
            <div className="space-y-2">
              <p className="text-xs text-[var(--mint)] flex items-center gap-2">
                <Check className="size-3" /> Agent approved ·{" "}
                <span className="font-mono">{agentTag(agent.address)}</span>
              </p>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Reset agent? You'll need to approve a new one before trading."
                    )
                  )
                    reset();
                }}
                className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-[var(--crimson)]"
              >
                Reset agent
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                One signature → agent signs every future trade without popups.
                Agent can trade but{" "}
                <strong className="text-foreground">cannot withdraw funds.</strong>
              </p>
              <button
                onClick={approve}
                disabled={busy}
                className="btn-mint rounded-md px-5 py-2 text-xs uppercase tracking-[0.15em] disabled:opacity-50"
              >
                {busy ? "Signing…" : "Approve agent"}
              </button>
              {error && (
                <Alert className="border-[var(--crimson)]/30 bg-[var(--crimson)]/5">
                  <AlertDescription className="text-xs text-[var(--crimson)]">
                    {error}
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )
        }
      />

      {/* Step 3: Fund. (Builder authorization moved inline — auto-triggered
          on first trade so the setup wizard stays simple.) */}
      <Step
        n="03"
        title="Fund your account"
        disabled={!ready}
        done={hasFunds}
        body={
          !isConnected ? (
            <p className="text-xs text-muted-foreground">
              Connect wallet first.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-muted-foreground">USDC</span>
                <span>
                  $
                  {usdcBalance !== null
                    ? usdcBalance.toFixed(2)
                    : "…"}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-muted-foreground">USDH</span>
                <span>
                  $
                  {usdhBalance !== null
                    ? usdhBalance.toFixed(2)
                    : "…"}
                </span>
              </div>
              {!hasFunds && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    No USDC in your Hyperliquid account yet. Bridge USDC from
                    Arbitrum (or any chain via Across) — min $5, settles in
                    seconds.
                  </p>
                  <a
                    href="/portfolio?tab=deposit"
                    className="btn-mint inline-flex items-center gap-2 rounded-md px-5 py-2 text-xs uppercase tracking-[0.15em]"
                  >
                    Deposit USDC →
                  </a>
                </div>
              )}
            </div>
          )
        }
      />

      {/* Celebration: prominent CTA tiles when setup is complete. */}
      {ready && hasFunds && (
        <div className="term-card rounded-2xl p-6 space-y-4 border-[var(--mint)]/50 bg-gradient-to-br from-[var(--mint)]/8 to-transparent">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-[var(--mint)]/15 border border-[var(--mint)]/40 text-[var(--mint)] flex items-center justify-center">
              <Sparkles className="size-5" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] font-mono">
                All set
              </div>
              <div className="text-lg font-semibold">Ready to trade</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Link
              href="/perps"
              className="rounded-xl p-4 flex flex-col items-center gap-2 bg-[var(--mint)]/10 border border-[var(--mint)]/30 hover:bg-[var(--mint)]/15 transition-colors"
            >
              <TrendingUp className="size-5 text-[var(--mint)]" />
              <span className="text-[10px] uppercase tracking-[0.15em] font-semibold">Perps</span>
            </Link>
            <Link
              href="/markets"
              className="rounded-xl p-4 flex flex-col items-center gap-2 bg-secondary border border-border hover:border-[var(--mint)]/40 transition-colors"
            >
              <BarChart3 className="size-5 text-[var(--mint)]" />
              <span className="text-[10px] uppercase tracking-[0.15em] font-semibold">Outcomes</span>
            </Link>
            <Link
              href="/portfolio"
              className="rounded-xl p-4 flex flex-col items-center gap-2 bg-secondary border border-border hover:border-[var(--mint)]/40 transition-colors"
            >
              <Briefcase className="size-5 text-[var(--mint)]" />
              <span className="text-[10px] uppercase tracking-[0.15em] font-semibold">Portfolio</span>
            </Link>
          </div>
          <Link
            href="/perps"
            className="btn-mint w-full inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 text-sm uppercase tracking-[0.15em]"
          >
            Open perps <ArrowRight className="size-4" />
          </Link>
        </div>
      )}

      <AgentPinSettings />

      <UnifiedAccountSettings />

      <DexAbstractionSettings />

      <ReferralSection />

      {USING_PRIVY && <ExportKeyStep />}

      <p className="text-[10px] text-muted-foreground/60 leading-relaxed text-center">
        Agent private key is generated in your browser, stored in localStorage,
        and never sent to get lyfe servers — only signatures are. Resetting
        agent wipes the local key; re-approve to trade again.
      </p>
    </div>
  );
}

function ExportKeyStep() {
  const { authenticated, user } = usePrivy();
  const { wallets } = useWallets();
  const { exportWallet } = useExportWallet();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!authenticated) return null;

  // Find the embedded Privy wallet (vs any externally connected one)
  const embedded = wallets.find((w) => w.walletClientType === "privy");
  const addr = embedded?.address ?? user?.wallet?.address;
  if (!addr) return null;

  async function handleExport() {
    setBusy(true);
    setErr(null);
    try {
      await exportWallet({ address: addr! });
    } catch (e) {
      setErr((e as Error).message || "Export cancelled");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-md border border-border bg-card/30 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Lock className="size-3.5 text-[var(--mint)]" />
        <h3 className="text-sm font-semibold">Export private key</h3>
      </div>
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Your wallet is non-custodial — even get lyfe & Privy can&apos;t access your funds.
        Export the key any time to take full self-custody (import to MetaMask,
        Rabby, etc.). Keep it secret.
      </p>
      <button
        onClick={handleExport}
        disabled={busy}
        className="rounded-md border border-[var(--mint)]/30 bg-[var(--mint)]/5 px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] hover:bg-[var(--mint)]/10 disabled:opacity-50 transition"
      >
        {busy ? "Opening…" : "Export key"}
      </button>
      {err && (
        <Alert className="border-[var(--crimson)]/30 bg-[var(--crimson)]/5">
          <AlertDescription className="text-xs text-[var(--crimson)]">
            {err}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

function PrivyConnectStep() {
  const { ready, authenticated, user, login, logout } = usePrivy();
  if (!ready) {
    return <span className="text-xs text-muted-foreground">Loading…</span>;
  }
  if (!authenticated) {
    return (
      <button
        onClick={login}
        className="btn-mint rounded-md px-5 py-2 text-xs uppercase tracking-[0.15em]"
      >
        Login with Google / Email
      </button>
    );
  }
  const email = user?.email?.address || user?.google?.email || "Account";
  return (
    <div className="flex items-center gap-3 text-xs">
      <Check className="size-3 text-[var(--mint)]" />
      <span className="text-[var(--mint)]">{email}</span>
      <button
        onClick={async () => {
          clearAllAgents();
          await logout();
        }}
        className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-[var(--crimson)]"
      >
        Logout
      </button>
    </div>
  );
}


function Step({
  n,
  title,
  body,
  done,
  disabled,
}: {
  n: string;
  title: string;
  body: React.ReactNode;
  done?: boolean;
  disabled?: boolean;
}) {
  return (
    <div
      className={`term-card rounded-2xl p-5 space-y-3 transition-opacity ${
        disabled ? "opacity-50" : ""
      } ${done ? "border-[var(--mint)]/40" : ""}`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`size-7 rounded-full flex items-center justify-center text-[10px] font-mono font-semibold shrink-0 ${
            done
              ? "bg-[var(--mint)]/15 text-[var(--mint)] border border-[var(--mint)]/40"
              : disabled
                ? "bg-secondary text-muted-foreground border border-border"
                : "bg-[var(--mint)] text-[var(--primary-foreground)]"
          }`}
        >
          {done ? <Check className="size-3.5" /> : n}
        </span>
        <h3 className="text-base font-semibold flex-1">{title}</h3>
        {disabled && !done && (
          <Lock className="size-4 text-muted-foreground shrink-0" />
        )}
      </div>
      <div className="pl-10">{body}</div>
    </div>
  );
}
