"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, useSignTypedData } from "wagmi";
import { Input } from "@/components/ui/input";
import { fetchSpotState, fetchClearinghouseState } from "@/lib/hl-api";

// HL withdraw3: user signs EIP-712 with their OWN wallet (agent cannot withdraw).
// Signed action POSTs to api.hyperliquid.xyz/exchange.
// HL deducts $1 fee, ~5 min L1 finality, payout on Arbitrum.

const WITHDRAW_FEE_USD = 1;
const MIN_WITHDRAW = 5;

const POLL_MS = 3000;
const MAX_POLLS = 120; // ~6 min

const HL_DOMAIN = {
  name: "HyperliquidSignTransaction",
  version: "1",
  chainId: 42161,
  verifyingContract: "0x0000000000000000000000000000000000000000" as const,
};

const WITHDRAW_TYPES = {
  "HyperliquidTransaction:Withdraw": [
    { name: "hyperliquidChain", type: "string" },
    { name: "destination", type: "string" },
    { name: "amount", type: "string" },
    { name: "time", type: "uint64" },
  ],
} as const;

export function WithdrawClient() {
  const { address, isConnected } = useAccount();
  const { signTypedDataAsync } = useSignTypedData();

  const [spotUsdc, setSpotUsdc] = useState<number | null>(null);
  const [perpWithdrawable, setPerpWithdrawable] = useState<number | null>(null);
  const [amount, setAmount] = useState("10");
  const [dest, setDest] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const [pollCount, setPollCount] = useState(0);
  const [polling, setPolling] = useState(false);
  const [snapshotBefore, setSnapshotBefore] = useState<number | null>(null);

  // Default destination = own wallet
  useEffect(() => {
    if (address && !dest) setDest(address);
  }, [address, dest]);

  // Live HL balances
  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        const [spot, chs] = await Promise.all([
          fetchSpotState(address as string).catch(() => null),
          fetchClearinghouseState(address as string).catch(() => null),
        ]);
        if (!alive) return;
        const usdc = spot?.balances.find((b) => b.coin === "USDC");
        setSpotUsdc(usdc ? Number(usdc.total) : 0);
        setPerpWithdrawable(chs ? Number(chs.withdrawable) : 0);
      } catch {}
    }
    load();
    const t = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  // Combined available = Spot USDC + Perp withdrawable. HL withdraw3 pulls from
  // combined balance when Unified Account active; if split account, HL handles
  // routing transparently (returns clearer error if insufficient in target pool).
  const combinedAvailable = (spotUsdc ?? 0) + (perpWithdrawable ?? 0);

  // Poll loop after submission — watch combined balance drop
  useEffect(() => {
    if (!polling || snapshotBefore === null) return;
    let count = 0;
    const t = setInterval(() => {
      count++;
      setPollCount(count);
      if (snapshotBefore - combinedAvailable >= Number(amount) - 0.01) {
        setPolling(false);
        clearInterval(t);
      } else if (count >= MAX_POLLS) {
        setPolling(false);
        clearInterval(t);
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [polling, snapshotBefore, combinedAvailable, amount]);

  const amountNum = Number(amount) || 0;
  const max = combinedAvailable;
  const netReceive = Math.max(0, amountNum - WITHDRAW_FEE_USD);

  async function handleWithdraw() {
    setResult(null);
    if (!address) return;
    if (amountNum < MIN_WITHDRAW) {
      setResult({ kind: "err", msg: `Minimum withdraw is $${MIN_WITHDRAW}` });
      return;
    }
    if (amountNum > max) {
      setResult({ kind: "err", msg: `Exceeds withdrawable ($${max.toFixed(2)})` });
      return;
    }
    if (!/^0x[a-fA-F0-9]{40}$/.test(dest)) {
      setResult({ kind: "err", msg: "Destination must be a valid 0x address" });
      return;
    }

    setSubmitting(true);
    try {
      const time = Date.now();
      const message = {
        hyperliquidChain: "Mainnet",
        destination: dest.toLowerCase(),
        amount: amountNum.toString(),
        time: BigInt(time),
      };

      const signature = await signTypedDataAsync({
        domain: HL_DOMAIN,
        types: WITHDRAW_TYPES,
        primaryType: "HyperliquidTransaction:Withdraw",
        message,
      });

      // Split sig
      const sig = signature.slice(2);
      const r = "0x" + sig.slice(0, 64);
      const s = "0x" + sig.slice(64, 128);
      const v = parseInt(sig.slice(128, 130), 16);

      const action = {
        type: "withdraw3",
        hyperliquidChain: "Mainnet",
        signatureChainId: "0xa4b1",
        amount: amountNum.toString(),
        time,
        destination: dest.toLowerCase(),
      };

      const res = await fetch("https://api.hyperliquid.xyz/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          nonce: time,
          signature: { r, s, v },
        }),
      });
      const data = await res.json();

      if (data.status === "ok") {
        setSnapshotBefore(combinedAvailable);
        setPolling(true);
        setPollCount(0);
        setResult({
          kind: "ok",
          msg: `✓ Withdraw queued. Will arrive on Arbitrum at ${dest.slice(0, 6)}…${dest.slice(-4)} in ~5 min.`,
        });
      } else {
        // Helpful hint when funds in Spot but Unified not active
        const rawMsg = data.response || JSON.stringify(data).slice(0, 200);
        const insufficientHint =
          /insufficient|withdrawable/i.test(rawMsg) &&
          (spotUsdc ?? 0) > 0 &&
          (perpWithdrawable ?? 0) < amountNum
            ? "\n\nKemungkinan funds lu masih di Spot tapi Unified Account belum aktif. Aktifin di /settings → Account mode → Activate Unified Account, supaya withdraw bisa tarik dari combined balance."
            : "";
        setResult({ kind: "err", msg: rawMsg + insufficientHint });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
          Withdraw USDC
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Move USDC from Hyperliquid to Arbitrum. Min $5 · Fee $1 · ~5 min finality.
        </p>
      </div>

      {!isConnected ? (
        <div className="term-card rounded-md p-8 text-center space-y-3">
          <div className="text-base text-muted-foreground">
            Connect your wallet to withdraw.
          </div>
          <Link
            href="/settings"
            className="inline-block btn-mint rounded-md px-5 py-2 text-xs uppercase tracking-[0.2em]"
          >
            Connect wallet
          </Link>
        </div>
      ) : (
        <>
          {/* Single Unified Account balance card. Earlier showed spot /
              perp / combined as 3 separate cards — confusing because under
              Unified the user shouldn't have to know which pool funds sit
              in. HL routes between them on demand; from the user's view
              there's just one number that's withdrawable to Arbitrum. */}
          <div className="term-card rounded-md p-6 text-center space-y-1">
            <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              Withdrawable
            </div>
            <div className="text-4xl font-semibold text-[var(--mint)] tabular-nums font-mono">
              ${combinedAvailable.toFixed(2)}
            </div>
            <div className="text-[10px] text-muted-foreground/70">
              USDC · ready to bridge back to Arbitrum
            </div>
          </div>

          <div className="term-card rounded-md p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                <span>Amount · USDC</span>
                <button
                  onClick={() => setAmount((max - WITHDRAW_FEE_USD).toFixed(2))}
                  className="text-[var(--mint)] hover:underline"
                  disabled={!max}
                >
                  Max {max.toFixed(2)}
                </button>
              </div>
              <Input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono text-2xl text-center h-14 bg-background border-border"
                placeholder="10.00"
              />
            </div>

            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Destination address (Arbitrum)
              </div>
              <Input
                value={dest}
                onChange={(e) => setDest(e.target.value)}
                className="font-mono text-xs bg-background border-border"
                placeholder="0x…"
              />
              {address && dest.toLowerCase() === address.toLowerCase() && (
                <div className="text-[10px] text-muted-foreground/70">
                  Sending to your own wallet (default)
                </div>
              )}
            </div>

            <div className="rounded-md border border-border bg-background/50 p-3 space-y-1.5 text-xs font-mono">
              <Row k="You withdraw" v={`$${amountNum.toFixed(2)}`} />
              <Row k="Network fee" v={`-$${WITHDRAW_FEE_USD.toFixed(2)}`} />
              <Row k="You receive" v={`$${netReceive.toFixed(2)}`} highlight />
            </div>

            <button
              onClick={handleWithdraw}
              disabled={
                !amountNum ||
                amountNum < MIN_WITHDRAW ||
                amountNum > max ||
                submitting ||
                polling
              }
              className="btn-mint w-full rounded-md py-3.5 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting
                ? "Sign in wallet…"
                : polling
                  ? `Waiting for L1 finality… ${pollCount}/${MAX_POLLS}`
                  : `Withdraw ${amountNum || "—"} USDC`}
            </button>

            {result && (
              <div
                className={`text-xs font-mono p-2 rounded break-all ${
                  result.kind === "ok"
                    ? "bg-[var(--mint)]/10 text-[var(--mint)]"
                    : "bg-[var(--crimson)]/10 text-[var(--crimson)]"
                }`}
              >
                {result.msg}
              </div>
            )}
          </div>

          <details className="text-[11px] text-muted-foreground/80">
            <summary className="cursor-pointer hover:text-foreground">
              How does this work?
            </summary>
            <div className="mt-2 space-y-1.5 leading-relaxed pl-2 border-l border-border">
              <p>
                You sign an EIP-712 withdrawal authorization with your
                wallet. The signature is sent to Hyperliquid&apos;s
                <span className="font-mono"> /exchange</span> endpoint.
              </p>
              <p>
                After ~5 minutes of L1 finality, HL releases the USDC on
                Arbitrum One to your destination address. A flat $1 fee is
                deducted on the HL side.
              </p>
              <p>
                Important: your trading agent <em>cannot</em> withdraw. Only
                your main wallet signature is accepted for withdrawals.
              </p>
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function Row({ k, v, highlight }: { k: string; v: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{k}</span>
      <span className={highlight ? "text-foreground font-semibold" : "text-foreground/80"}>
        {v}
      </span>
    </div>
  );
}
