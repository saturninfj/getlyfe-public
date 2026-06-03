"use client";

import { useEffect, useState } from "react";
import { useAccount, useSignTypedData } from "wagmi";
import { Input } from "@/components/ui/input";
import { fetchSpotState } from "@/lib/hl-api";

// HL usdSend: peer-to-peer USDC transfer between HL users.
// User signs EIP-712, posted to api.hyperliquid.xyz/exchange.

const SEND_TYPES = {
  "HyperliquidTransaction:UsdSend": [
    { name: "hyperliquidChain", type: "string" },
    { name: "destination", type: "string" },
    { name: "amount", type: "string" },
    { name: "time", type: "uint64" },
  ],
} as const;

const HL_DOMAIN = {
  name: "HyperliquidSignTransaction",
  version: "1",
  chainId: 42161,
  verifyingContract: "0x0000000000000000000000000000000000000000" as const,
};

export function SendClient() {
  const { address, isConnected } = useAccount();
  const { signTypedDataAsync } = useSignTypedData();
  const [usdc, setUsdc] = useState<number | null>(null);
  const [dest, setDest] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        const spot = await fetchSpotState(address as string);
        const u = spot.balances.find((b) => b.coin === "USDC");
        if (alive) setUsdc(u ? Number(u.total) : 0);
      } catch {}
    }
    load();
    const t = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  const amountNum = Number(amount) || 0;

  async function submit() {
    setResult(null);
    if (!address) return;
    if (!/^0x[a-fA-F0-9]{40}$/.test(dest)) {
      setResult({ kind: "err", msg: "Destination must be a valid 0x address" });
      return;
    }
    if (dest.toLowerCase() === address.toLowerCase()) {
      setResult({ kind: "err", msg: "Cannot send to your own address" });
      return;
    }
    if (!amountNum || amountNum <= 0) {
      setResult({ kind: "err", msg: "Amount must be > 0" });
      return;
    }
    if (usdc !== null && amountNum > usdc) {
      setResult({ kind: "err", msg: `Exceeds USDC balance (${usdc.toFixed(2)})` });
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
        types: SEND_TYPES,
        primaryType: "HyperliquidTransaction:UsdSend",
        message,
      });
      const sig = signature.slice(2);
      const r = "0x" + sig.slice(0, 64);
      const s = "0x" + sig.slice(64, 128);
      const v = parseInt(sig.slice(128, 130), 16);

      const action = {
        type: "usdSend",
        hyperliquidChain: "Mainnet",
        signatureChainId: "0xa4b1",
        amount: amountNum.toString(),
        time,
        destination: dest.toLowerCase(),
      };

      const res = await fetch("https://api.hyperliquid.xyz/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, nonce: time, signature: { r, s, v } }),
      });
      const data = await res.json();

      if (data.status === "ok") {
        setResult({
          kind: "ok",
          msg: `✓ Sent ${amountNum} USDC to ${dest.slice(0, 6)}…${dest.slice(-4)}`,
        });
        setAmount("");
      } else {
        setResult({
          kind: "err",
          msg: data.response || JSON.stringify(data).slice(0, 200),
        });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  if (!isConnected) {
    return (
      <div className="term-card rounded-md p-8 text-center text-sm text-muted-foreground">
        Connect your wallet to send USDC.
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-4">
      <div>
        <h3 className="text-base font-semibold">Send USDC</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Peer-to-peer transfer to another Hyperliquid user. Free, instant, on-chain.
        </p>
      </div>

      <div className="term-card rounded-md p-4">
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Available
        </div>
        <div className="font-mono text-xl tabular-nums text-[var(--mint)]">
          {usdc === null ? "…" : `$${usdc.toFixed(2)}`}
        </div>
      </div>

      <div className="term-card rounded-md p-5 space-y-4">
        <div className="space-y-2">
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Recipient address (HL)
          </div>
          <Input
            value={dest}
            onChange={(e) => setDest(e.target.value)}
            className="font-mono text-xs bg-background border-border"
            placeholder="0x…"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <span>Amount · USDC</span>
            <button
              onClick={() => usdc !== null && setAmount(usdc.toFixed(2))}
              className="text-[var(--mint)] hover:underline"
              disabled={!usdc}
            >
              Max {usdc?.toFixed(2) ?? "—"}
            </button>
          </div>
          <Input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="font-mono text-2xl text-center h-14 bg-background border-border"
            placeholder="0.00"
          />
        </div>

        <button
          onClick={submit}
          disabled={submitting || !amountNum || !dest}
          className="btn-mint w-full rounded-md py-3 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? "Sign in wallet…" : `Send ${amountNum || "—"} USDC`}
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
    </div>
  );
}
