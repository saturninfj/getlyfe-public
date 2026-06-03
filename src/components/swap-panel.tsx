"use client";

import { useEffect, useState } from "react";
import { ArrowDownUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useHlAgent, useBuilderFee } from "@/lib/use-hl-agent";
import { getAgent } from "@/lib/hl-agent";
import { useAgentPin } from "@/components/agent-pin-context";
import {
  fetchL2Book,
  fetchSpotState,
  spotAssetId,
  bookBestAsk,
  bookBestBid,
  type SpotBalance,
} from "@/lib/hl-api";

// USDC ↔ USDH swap via spot pair "@230" (USDH/USDC).
// Buy USDH: isBuy=true, pay USDC at best ask
// Sell USDH: isBuy=false, receive USDC at best bid

const USDH_USDC_PAIR_INDEX = 230;
const PAIR_COIN = "@230";
const ASSET_ID = spotAssetId(USDH_USDC_PAIR_INDEX); // 10230

type Direction = "usdc-to-usdh" | "usdh-to-usdc";

export function SwapPanel() {
  const { address, agent, ready, approve } = useHlAgent();
  const { approved: feeApproved, approveFee } = useBuilderFee();
  const { getSigningKey } = useAgentPin();
  const [dir, setDir] = useState<Direction>("usdc-to-usdh");
  const [amount, setAmount] = useState("100");
  const [bestAsk, setBestAsk] = useState<number | null>(null);
  const [bestBid, setBestBid] = useState<number | null>(null);
  const [usdc, setUsdc] = useState(0);
  const [usdh, setUsdh] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<null | "agent" | "fee" | "order">(null);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  // Live book + balances
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [book, spot] = await Promise.all([
          fetchL2Book(PAIR_COIN),
          address ? fetchSpotState(address as string) : null,
        ]);
        if (!alive) return;
        setBestAsk(bookBestAsk(book));
        setBestBid(bookBestBid(book));
        if (spot) {
          const u = spot.balances.find((b: SpotBalance) => b.coin === "USDC");
          const h = spot.balances.find((b: SpotBalance) => b.coin === "USDH");
          setUsdc(u ? Number(u.total) : 0);
          setUsdh(h ? Number(h.total) : 0);
        }
      } catch {}
    }
    load();
    const t = setInterval(load, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  const amountNum = Number(amount) || 0;
  const isBuyUsdh = dir === "usdc-to-usdh";
  const refPx = isBuyUsdh ? bestAsk : bestBid;
  const fromBalance = isBuyUsdh ? usdc : usdh;
  const fromLabel = isBuyUsdh ? "USDC" : "USDH";
  const toLabel = isBuyUsdh ? "USDH" : "USDC";
  // Estimated received: usdc→usdh: amount/ask; usdh→usdc: amount*bid
  const estReceive = refPx
    ? isBuyUsdh
      ? amountNum / refPx
      : amountNum * refPx
    : null;

  function flipDir() {
    setDir((d) => (d === "usdc-to-usdh" ? "usdh-to-usdc" : "usdc-to-usdh"));
    setAmount("100");
    setResult(null);
  }

  async function submit() {
    if (!address) {
      setResult({ kind: "err", msg: "Login first" });
      return;
    }
    if (!amountNum || amountNum <= 0) {
      setResult({ kind: "err", msg: "Amount must be > 0" });
      return;
    }
    if (amountNum > fromBalance) {
      setResult({
        kind: "err",
        msg: `Exceeds ${fromLabel} balance (${fromBalance.toFixed(2)})`,
      });
      return;
    }

    setSubmitting(true);
    setResult(null);
    try {
      // Lazy auto-approve sequence — same pattern as outcome trades
      let activeAgent = agent;
      if (!activeAgent?.approved) {
        setStage("agent");
        await approve();
        const fresh = getAgent(address as string);
        if (!fresh?.approved) throw new Error("Agent approval rejected");
        activeAgent = fresh;
      }
      if (!feeApproved) {
        setStage("fee");
        await approveFee();
      }
      setStage("order");

      // For HL spot: size is in BASE token (USDH).
      // usdc→usdh: buy USDH with USDC; size = est USDH = amount/ask
      // usdh→usdc: sell USDH for USDC; size = amount (already in USDH)
      const size = isBuyUsdh ? estReceive ?? 0 : amountNum;
      if (!size || size <= 0) throw new Error("Cannot estimate size");

      // For spot USDH/USDC, the default `limitPx=null` aggressive bound
      // (0.99 / 0.01) is meant for outcome tokens that trade 0–1. USDH trades
      // around 1.0004, so 0.99 buy can't cross the ask → IOC cancels with
      // "could not immediately match". Compute explicit limit ±50 bps from
      // best to guarantee a fill on this tight stable pair.
      if (!refPx) throw new Error("No price available — book empty");
      const slipBps = 50;
      const limitPx = isBuyUsdh
        ? Number((refPx * (1 + slipBps / 10000)).toFixed(4))
        : Number((refPx * (1 - slipBps / 10000)).toFixed(4));

      const signingKey = await getSigningKey(address as string);
      const r = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privateKey: signingKey,
          accountAddress: address,
          asset: ASSET_ID,
          isBuy: isBuyUsdh,
          size: Number(size.toFixed(2)),
          limitPx,
          tif: "Ioc",
        }),
      });
      const data = await r.json();
      if (r.ok) {
        const status = data.result?.response?.data?.statuses?.[0];
        const oid = status?.resting?.oid ?? status?.filled?.oid;
        setResult({
          kind: "ok",
          msg: oid
            ? `✓ Swapped ${amountNum} ${fromLabel} → ${toLabel} (oid ${oid})`
            : "✓ Submitted",
        });
      } else {
        setResult({ kind: "err", msg: data.error || "Swap failed" });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  }

  return (
    <div className="term-card rounded-md p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Stable swap</h3>
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
          USDH/USDC · @230
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <Card label="USDC" value={usdc} accent={isBuyUsdh} />
        <Card label="USDH" value={usdh} accent={!isBuyUsdh} />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <span>From · {fromLabel}</span>
          <button
            onClick={() => setAmount(fromBalance.toFixed(2))}
            className="text-[var(--mint)] hover:underline"
            disabled={!fromBalance}
          >
            Max {fromBalance.toFixed(2)}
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

      <div className="flex justify-center">
        <button
          onClick={flipDir}
          className="rounded-full p-2 border border-border bg-background hover:bg-card hover:border-[var(--mint)]/40 transition"
          title="Flip direction"
        >
          <ArrowDownUp className="size-4 text-[var(--mint)]" />
        </button>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          To · {toLabel}
        </div>
        <div className="rounded-md border border-border bg-background/50 px-3 h-14 flex items-center justify-center">
          <span className="font-mono text-2xl tabular-nums text-foreground/80">
            {estReceive !== null ? estReceive.toFixed(2) : "—"}
          </span>
        </div>
      </div>

      <div className="rounded-md border border-border bg-background/50 p-3 space-y-1 text-[11px] font-mono">
        <Row
          k="Rate"
          v={
            refPx !== null
              ? isBuyUsdh
                ? `1 USDH = ${refPx.toFixed(4)} USDC`
                : `1 USDH = ${refPx.toFixed(4)} USDC`
              : "—"
          }
        />
        <Row k="Fee" v="0% (HL maker rebate)" />
        <Row k="Order type" v="Market IOC" />
      </div>

      <button
        onClick={submit}
        disabled={submitting || !ready || !amountNum || amountNum > fromBalance}
        className="btn-mint w-full rounded-md py-3 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {submitting
          ? stage === "agent"
            ? "Approving agent…"
            : stage === "fee"
              ? "Signing to Getlyfe…"
              : stage === "order"
                ? "Placing swap…"
                : "Submitting…"
          : `Swap ${fromLabel} → ${toLabel}`}
      </button>

      {result && (
        <div
          className={`text-xs font-mono break-all p-2 rounded ${
            result.kind === "ok"
              ? "bg-[var(--mint)]/10 text-[var(--mint)]"
              : "bg-[var(--crimson)]/10 text-[var(--crimson)]"
          }`}
        >
          {result.msg}
        </div>
      )}
    </div>
  );
}

function Card({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div
      className={`rounded-md p-3 border space-y-1 ${
        accent ? "border-[var(--mint)]/40 bg-[var(--mint)]/5" : "border-border bg-card/40"
      }`}
    >
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </div>
      <div className="font-mono text-base tabular-nums text-foreground">
        ${value.toFixed(2)}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-foreground/80">{v}</span>
    </div>
  );
}
