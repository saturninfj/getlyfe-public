"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useHlAgent } from "@/lib/use-hl-agent";
import { useAgentPin } from "@/components/agent-pin-context";
import { useTheme } from "@/components/theme-provider";
import { parseDecimal, parseAmount } from "@/lib/format";

type Side = "long" | "short";
type OrderType = "market" | "limit";

const FEE_RATE = 0.0002; // 0.02% Getlyfe builder fee

export function PerpTradePanel({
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
  const { isConnected, ready, agent, address } = useHlAgent();
  const { getSigningKey } = useAgentPin();
  const { mode } = useTheme();
  const isPro = mode === "pro";

  const [side, setSide] = useState<Side>("long");
  const [orderType, setOrderType] = useState<OrderType>("market");
  const [marginMode, setMarginMode] = useState<"cross" | "isolated">("cross");
  // Lite locks leverage to a conservative default. Switching to Pro reveals the slider.
  const [leverage, setLeverage] = useState<number>(Math.min(2, maxLeverage));
  const [usdSize, setUsdSize] = useState("100");
  const [limitPx, setLimitPx] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  // Pro-only hotkeys: L = long, S = short, Enter = submit.
  useEffect(() => {
    if (!isPro) return;
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        setSide("long");
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        setSide("short");
      } else if (e.key === "Enter" && ready && !submitting) {
        e.preventDefault();
        submit();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro, ready, submitting]);

  // When user flips back to Lite mid-session, snap advanced state to safe defaults.
  useEffect(() => {
    if (!isPro) {
      setOrderType("market");
      setMarginMode("cross");
      if (leverage > 2) setLeverage(Math.min(2, maxLeverage));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  const usdNum = parseAmount(usdSize) || 0;
  const positionSize = useMemo(() => {
    const px = orderType === "limit" && limitPx ? parseDecimal(limitPx) : markPx;
    if (!px) return 0;
    return usdNum / px;
  }, [usdNum, orderType, limitPx, markPx]);

  const margin = leverage > 0 ? usdNum / leverage : 0;
  const fee = usdNum * FEE_RATE;
  const liqPxApprox = useMemo(() => {
    const entry = orderType === "limit" && limitPx ? parseDecimal(limitPx) : markPx;
    if (!entry || !leverage) return null;
    const buffer = 0.95 / leverage;
    return side === "long" ? entry * (1 - buffer) : entry * (1 + buffer);
  }, [orderType, limitPx, markPx, leverage, side]);

  async function submit() {
    setSubmitting(true);
    setResult(null);
    try {
      if (!agent?.approved || !address) {
        throw new Error("Connect wallet & approve agent in Settings.");
      }
      if (!usdNum || usdNum <= 0) throw new Error("Size must be > 0");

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
          size: positionSize,
          limitPx: orderType === "limit" && limitPx ? parseDecimal(limitPx) : null,
          leverage,
          marginMode,
        }),
      });
      const data = await r.json();
      if (r.ok) {
        const status = data.result?.response?.data?.statuses?.[0];
        const oid = status?.resting?.oid ?? status?.filled?.oid;
        setResult({
          kind: "ok",
          msg: oid ? `✓ ${side.toUpperCase()} placed (oid ${oid})` : "✓ Submitted",
        });
      } else {
        setResult({ kind: "err", msg: data.error || "Order failed" });
      }
    } catch (e) {
      setResult({ kind: "err", msg: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="term-card rounded-md p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Place order</h3>
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
          {symbol}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <SideBtn active={side === "long"} variant="mint" onClick={() => setSide("long")}>LONG{isPro && <kbd className="ml-1.5 text-[8px] opacity-60 font-mono">L</kbd>}</SideBtn>
        <SideBtn active={side === "short"} variant="crimson" onClick={() => setSide("short")}>SHORT{isPro && <kbd className="ml-1.5 text-[8px] opacity-60 font-mono">S</kbd>}</SideBtn>
      </div>

      {/* PRO ONLY — margin mode + leverage slider. Lite uses safe defaults (cross, 2×). */}
      {isPro && (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Margin</Label>
            <div className="flex rounded-md border border-border p-0.5">
              <PillBtn active={marginMode === "cross"} onClick={() => setMarginMode("cross")}>Cross</PillBtn>
              <PillBtn active={marginMode === "isolated"} onClick={() => setMarginMode("isolated")}>Isolated</PillBtn>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Leverage · {leverage}× <span className="text-muted-foreground/60">/ {maxLeverage}×</span>
            </Label>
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
        </div>
      )}

      {/* PRO ONLY — order type picker. Lite is market-only. */}
      {isPro && (
        <div className="space-y-1.5">
          <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Order type</Label>
          <Select value={orderType} onValueChange={(v) => setOrderType(v as OrderType)}>
            <SelectTrigger className="bg-card border-border h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="market">Market</SelectItem>
              <SelectItem value="limit">Limit</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Size · USDC</Label>
        <Input
          inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
          value={usdSize}
          onChange={(e) => setUsdSize(e.target.value)}
          className="font-mono bg-card border-border"
        />
        {!isPro && (
          <div className="flex gap-1.5 pt-1">
            {[50, 100, 250, 500].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setUsdSize(String(preset))}
                className="flex-1 py-1.5 text-[10px] uppercase tracking-[0.15em] rounded border border-border text-muted-foreground hover:border-[var(--mint)]/50 hover:text-[var(--mint)] transition"
              >
                ${preset}
              </button>
            ))}
          </div>
        )}
      </div>

      {isPro && orderType === "limit" && (
        <div className="space-y-1.5">
          <Label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Limit price · USD</Label>
          <Input
            inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
            value={limitPx}
            onChange={(e) => setLimitPx(e.target.value)}
            placeholder={markPx.toString()}
            className="font-mono bg-card border-border"
          />
        </div>
      )}

      <div className="rounded-md border border-border bg-card/50 p-3 space-y-1.5 text-xs font-mono">
        <Row k="Position size" v={`${positionSize.toFixed(4)} ${symbol}`} />
        <Row k="Notional" v={`$${usdNum.toFixed(2)}`} />
        <Row k="Margin required" v={`$${margin.toFixed(2)}`} highlight />
        {/* Liq price is power-user info. Hide in Lite to reduce intimidation. */}
        {isPro && (
          <Row k="Liq price (approx)" v={liqPxApprox ? `$${liqPxApprox.toFixed(2)}` : "—"} accent="crimson" />
        )}
      </div>

      {!isPro && (
        <Link
          href="#"
          onClick={(e) => {
            e.preventDefault();
            const evt = new CustomEvent("getlyfe:mode-hint");
            window.dispatchEvent(evt);
          }}
          className="flex items-center justify-between gap-2 rounded-md border border-dashed border-border px-3 py-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:border-[var(--mint)]/40 hover:text-[var(--mint)] transition cursor-default"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3" /> Pro unlocks
          </span>
          <span className="text-[var(--mint)]/80 normal-case tracking-normal">
            Limit · custom leverage · hotkeys
          </span>
        </Link>
      )}

      {!isConnected && (
        <Alert className="border-[var(--mint)]/30 bg-[var(--mint)]/5">
          <AlertDescription className="text-xs">
            <Link href="/settings" className="underline text-[var(--mint)]">Connect wallet</Link> to enable trading.
          </AlertDescription>
        </Alert>
      )}
      {isConnected && !ready && (
        <Alert className="border-[var(--mint)]/30 bg-[var(--mint)]/5">
          <AlertDescription className="text-xs">
            Approve trading agent in <Link href="/settings" className="underline text-[var(--mint)]">Settings</Link> to trade.
          </AlertDescription>
        </Alert>
      )}

      <button
        className={
          side === "long"
            ? "btn-mint w-full rounded-md py-3 text-sm uppercase tracking-[0.15em] disabled:opacity-50 disabled:cursor-not-allowed"
            : "btn-crimson w-full rounded-md py-3 text-sm uppercase tracking-[0.15em] disabled:opacity-50 disabled:cursor-not-allowed"
        }
        disabled={submitting || !ready}
        onClick={submit}
      >
        {submitting
          ? "Submitting…"
          : isPro
            ? `${side.toUpperCase()} ${symbol} · ${leverage}×`
            : `Buy ${side === "long" ? "Long" : "Short"} ${symbol}`}
      </button>

      {result && (
        <div className={`text-xs font-mono break-all p-2 rounded ${
          result.kind === "ok" ? "text-[var(--mint)] bg-[var(--mint)]/10" : "text-[var(--crimson)] bg-[var(--crimson)]/10"
        }`}>{result.msg}</div>
      )}

      {isPro && (
        <p className="text-[10px] text-muted-foreground/70 leading-relaxed">
          Liq price is approximate. Stop loss / take profit coming in Phase B.
          Hotkeys: <kbd className="font-mono opacity-70">L</kbd> long ·{" "}
          <kbd className="font-mono opacity-70">S</kbd> short ·{" "}
          <kbd className="font-mono opacity-70">⏎</kbd> submit.
        </p>
      )}
    </div>
  );
}

function SideBtn({ active, variant, onClick, children }: { active: boolean; variant: "mint" | "crimson"; onClick: () => void; children: React.ReactNode; }) {
  const base = "rounded-md py-2.5 text-xs uppercase tracking-[0.2em] font-semibold transition-all";
  if (variant === "mint") {
    return (
      <button onClick={onClick} className={`${base} ${active ? "bg-[var(--mint)]/20 text-[var(--mint)] border border-[var(--mint)]/50" : "bg-card text-muted-foreground border border-border hover:border-[var(--mint)]/30"}`}>{children}</button>
    );
  }
  return (
    <button onClick={onClick} className={`${base} ${active ? "bg-[var(--crimson)]/20 text-[var(--crimson)] border border-[var(--crimson)]/50" : "bg-card text-muted-foreground border border-border hover:border-[var(--crimson)]/30"}`}>{children}</button>
  );
}

function PillBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode; }) {
  return (
    <button onClick={onClick} className={`flex-1 rounded text-[10px] uppercase tracking-[0.2em] py-1.5 transition ${active ? "bg-[var(--mint)]/15 text-[var(--mint)]" : "text-muted-foreground hover:text-foreground"}`}>{children}</button>
  );
}

function Row({ k, v, highlight, accent }: { k: string; v: string; highlight?: boolean; accent?: "mint" | "crimson"; }) {
  const cls = accent === "mint" ? "text-[var(--mint)]" : accent === "crimson" ? "text-[var(--crimson)]" : highlight ? "text-foreground font-semibold" : "text-foreground/80";
  return (
    <div className="flex justify-between"><span className="text-muted-foreground">{k}</span><span className={cls}>{v}</span></div>
  );
}
