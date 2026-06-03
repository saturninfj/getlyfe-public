"use client";

import { useState, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHlAgent, useBuilderFee } from "@/lib/use-hl-agent";
import { getAgent } from "@/lib/hl-agent";
import { useAgentPin } from "@/components/agent-pin-context";
import { parseAmount } from "@/lib/format";
import { OrderError } from "@/components/perps/order-error";

const FEE_RATE = 0.0002;

export function PerpTradeLite({
  fullName,
  symbol,
  isBuilder,
  maxLeverage,
  markPx,
}: {
  fullName: string;
  symbol: string;
  isBuilder: boolean;
  maxLeverage: number;
  markPx: number;
}) {
  const { isConnected, agent, address, approve } = useHlAgent();
  const { approved: feeApproved, approveFee } = useBuilderFee();
  const { getSigningKey } = useAgentPin();
  const [side, setSide] = useState<"long" | "short">("long");
  const [leverage, setLeverage] = useState<number>(Math.min(5, maxLeverage));
  const [usdSize, setUsdSize] = useState("100");
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<null | "agent" | "fee" | "order">(null);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string; needsDexAbstraction?: boolean } | null>(null);

  const usdNum = parseAmount(usdSize) || 0;
  const assetNum = markPx > 0 ? usdNum / markPx : 0;
  const margin = leverage > 0 ? usdNum / leverage : 0;
  const fee = usdNum * FEE_RATE;
  const liqPxApprox = useMemo(() => {
    if (!markPx || !leverage) return null;
    const buffer = 0.95 / leverage;
    return side === "long" ? markPx * (1 - buffer) : markPx * (1 + buffer);
  }, [markPx, leverage, side]);

  async function submit() {
    setSubmitting(true);
    setResult(null);
    try {
      if (!address) throw new Error("Login first");
      if (!assetNum || assetNum <= 0) throw new Error("Size must be > 0");

      // Lazy auto-approve sequence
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

      const signingKey = await getSigningKey(address as string);
      const r = await fetch("/api/perp-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privateKey: signingKey,
          accountAddress: address,
          coin: fullName,
          isBuilder,
          isBuy: side === "long",
          size: assetNum,
          limitPx: null,
          leverage,
          marginMode: "cross",
          notionalUsd: usdNum,
        }),
      });
      const data = await r.json();
      if (r.ok) {
        const status = data.result?.response?.data?.statuses?.[0];
        const oid = status?.resting?.oid ?? status?.filled?.oid;
        setResult({ kind: "ok", msg: oid ? `✓ Filled at market (oid ${oid})` : "✓ Submitted" });
      } else {
        setResult({
          kind: "err",
          msg: data.error || "Order failed",
          needsDexAbstraction: data.needsDexAbstraction === true,
        });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
      setStage(null);
    }
  }

  return (
    <div className="max-w-md mx-auto term-card rounded-lg p-6 space-y-5">
      <div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{symbol}-PERP</div>
        <div className="font-mono text-3xl font-semibold tabular-nums mt-1">${fmtPx(markPx)}</div>
      </div>

      {/* Long/Short tabs */}
      <div className="grid grid-cols-2 gap-2">
        <SideBtn active={side === "long"} variant="mint" onClick={() => setSide("long")}>Long</SideBtn>
        <SideBtn active={side === "short"} variant="crimson" onClick={() => setSide("short")}>Short</SideBtn>
      </div>

      {/* Size */}
      <div className="space-y-2">
        <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Size · USDC</Label>
        <Input
          inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
          value={usdSize}
          onChange={(e) => setUsdSize(e.target.value)}
          className="font-mono text-xl bg-card border-border h-12 text-center"
        />
        <div className="flex gap-1.5">
          {[10, 50, 100, 500, 1000].map((v) => (
            <button
              key={v}
              onClick={() => setUsdSize(String(v))}
              className="flex-1 rounded border border-border bg-card py-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-[var(--mint)] hover:border-[var(--mint)]/30 transition"
            >
              ${v}
            </button>
          ))}
        </div>
      </div>

      {/* Leverage */}
      <div className="space-y-2">
        <div className="flex justify-between text-[10px]">
          <span className="uppercase tracking-[0.2em] text-muted-foreground">Leverage</span>
          <span className="font-mono text-[var(--mint)]">{leverage}× <span className="text-muted-foreground/60">/ {maxLeverage}×</span></span>
        </div>
        <input
          type="range"
          min={1}
          max={maxLeverage}
          step={1}
          value={leverage}
          onChange={(e) => setLeverage(Number(e.target.value))}
          className="w-full accent-[var(--mint)] h-7"
        />
      </div>

      {/* Summary */}
      <div className="rounded-md border border-border bg-card/50 p-3 space-y-1.5 text-xs font-mono">
        <Row k="Position" v={`${assetNum.toFixed(4)} ${symbol}`} />
        <Row k="Margin required" v={`$${margin.toFixed(2)}`} highlight />
        <Row k="Liq price (est)" v={liqPxApprox ? `$${liqPxApprox.toFixed(2)}` : "—"} accent="crimson" />      </div>

      <button
        className={
          side === "long"
            ? "btn-mint w-full rounded-md py-3.5 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
            : "btn-crimson w-full rounded-md py-3.5 text-sm uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
        }
        disabled={submitting || !isConnected}
        onClick={submit}
      >
        {submitting
          ? stage === "agent"
            ? "Approving agent…"
            : stage === "fee"
              ? "Signing to Getlyfe…"
              : stage === "order"
                ? "Placing order…"
                : "Submitting…"
          : !isConnected
            ? "Login to trade"
            : `${side.toUpperCase()} ${symbol} ${leverage}×`}
      </button>

      {result?.kind === "ok" && (
        <div className="text-xs font-mono break-all p-2 rounded text-[var(--mint)] bg-[var(--mint)]/10">
          {result.msg}
        </div>
      )}
      {result?.kind === "err" && (
        <OrderError msg={result.msg} needsDexAbstraction={result.needsDexAbstraction} />
      )}
    </div>
  );
}

function SideBtn({ active, variant, onClick, children }: { active: boolean; variant: "mint" | "crimson"; onClick: () => void; children: React.ReactNode }) {
  const base = "rounded-md py-3 text-xs uppercase tracking-[0.2em] font-semibold transition-all";
  if (variant === "mint") {
    return (
      <button onClick={onClick} className={`${base} ${active ? "bg-[var(--mint)]/20 text-[var(--mint)] border border-[var(--mint)]/50" : "bg-card text-muted-foreground border border-border hover:border-[var(--mint)]/30"}`}>{children}</button>
    );
  }
  return (
    <button onClick={onClick} className={`${base} ${active ? "bg-[var(--crimson)]/20 text-[var(--crimson)] border border-[var(--crimson)]/50" : "bg-card text-muted-foreground border border-border hover:border-[var(--crimson)]/30"}`}>{children}</button>
  );
}
function Row({ k, v, highlight, accent }: { k: string; v: string; highlight?: boolean; accent?: "crimson" }) {
  const cls = accent === "crimson" ? "text-[var(--crimson)]" : highlight ? "text-foreground font-semibold" : "text-foreground/80";
  return (<div className="flex justify-between"><span className="text-muted-foreground">{k}</span><span className={cls}>{v}</span></div>);
}
function fmtPx(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(3);
  return n.toFixed(6);
}
