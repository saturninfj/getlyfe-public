"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { useHlAgent, useBuilderFee } from "@/lib/use-hl-agent";
import { OrderError } from "@/components/perps/order-error";
import { parseDecimal, parseAmount } from "@/lib/format";
import { useAgentPin } from "@/components/agent-pin-context";
import { getAgent } from "@/lib/hl-agent";
import { fetchClearinghouseState, fetchSpotState, fetchL2Book, bookMid } from "@/lib/hl-api";
import { sellUsdhForUsdc } from "@/lib/swap-usdh";
import { Info } from "lucide-react";

const FEE_RATE = 0.0002; // 0.02%
// HL perp maintenance margin = half of initial margin requirement. With max
// leverage 50× the maint margin rate is ~1%. Approximation: 1 / (2 × maxLev).
function maintMarginRate(maxLev: number) {
  return maxLev > 0 ? 1 / (2 * maxLev) : 0.01;
}

type Side = "long" | "short";
type OrderType = "market" | "limit";
type SizeMode = "usd" | "asset";
type Tif = "Gtc" | "Ioc" | "Alo";

export function PerpTradePro({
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
  const { getSigningKey } = useAgentPin();
  const { approved: feeApproved, approveFee } = useBuilderFee();
  const [side, setSide] = useState<Side>("long");
  const [orderType, setOrderType] = useState<OrderType>("market");
  const [marginMode, setMarginMode] = useState<"cross" | "isolated">("cross");
  const [leverage, setLeverage] = useState<number>(Math.min(5, maxLeverage));
  const [sizeMode, setSizeMode] = useState<SizeMode>("usd");
  const [usdSize, setUsdSize] = useState("100");
  const [assetSize, setAssetSize] = useState("");
  const [limitPx, setLimitPx] = useState("");
  const [tif, setTif] = useState<Tif>("Gtc");
  const [reduceOnly, setReduceOnly] = useState(false);
  const [enableTpSl, setEnableTpSl] = useState(false);
  const [leverageOpen, setLeverageOpen] = useState(false);
  const [sizePct, setSizePct] = useState(0);
  const [fetchingMid, setFetchingMid] = useState(false);

  // Apply a % of combined available margin to the USD size input.
  // pct=25 means deploy 25% of available margin × leverage as notional.
  // combinedAvbl reads from state — must be computed AFTER state hooks above.
  function applySizePct(pct: number) {
    setSizePct(pct);
    const avbl = usdcDeployable + usdhAsUsdc;
    if (avbl <= 0 || leverage <= 0) return;
    const target = avbl * (pct / 100) * leverage;
    setSizeMode("usd");
    setUsdSize(target > 0 ? target.toFixed(2) : "");
  }

  // Fetch best bid/ask mid → fill limit price input.
  async function fetchMidPx() {
    setFetchingMid(true);
    try {
      const book = await fetchL2Book(fullName);
      const mid = bookMid(book);
      if (mid && Number.isFinite(mid)) {
        // Round to 6 decimals; server's formatHlPrice will tighten to HL rules.
        setLimitPx(mid.toFixed(6).replace(/\.?0+$/, ""));
      }
    } catch {
      // Silent — user can retry or type manually.
    } finally {
      setFetchingMid(false);
    }
  }
  const [tpPx, setTpPx] = useState("");
  const [slPx, setSlPx] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ kind: "ok" | "err"; msg: string; needsDexAbstraction?: boolean } | null>(null);
  const [availMargin, setAvailMargin] = useState<number | null>(null);
  const [accountValue, setAccountValue] = useState<number | null>(null);
  const [spotUsdc, setSpotUsdc] = useState<number | null>(null);
  const [usdhBalance, setUsdhBalance] = useState<number | null>(null);
  const [currentPos, setCurrentPos] = useState<number>(0);

  // Pull margin sources every 10s. HL's Unified Account behavior:
  //   - Spot USDC sits on spot side until a perp position opens; then it
  //     auto-routes into the unified pool (accountValue).
  //   - accountValue reflects only what's actively in the perp/margin pool.
  //   - Spot USDH never routes automatically — that's GIP-010's job.
  // So total deployable USDC = accountValue + spotUsdc; USDH is auto-swappable
  // on top via the swap pipeline.
  useEffect(() => {
    if (!address) {
      setAvailMargin(null);
      setAccountValue(null);
      setSpotUsdc(null);
      setUsdhBalance(null);
      return;
    }
    let alive = true;
    async function load() {
      try {
        const [ch, spot] = await Promise.all([
          fetchClearinghouseState(address!),
          fetchSpotState(address!).catch(() => null),
        ]);
        if (!alive) return;
        const wd = Number((ch as { withdrawable?: string }).withdrawable ?? "0");
        const av = Number(
          (ch as { marginSummary?: { accountValue?: string } }).marginSummary
            ?.accountValue ?? "0",
        );
        const usdc =
          Number(
            spot?.balances?.find((b) => b.coin === "USDC")?.total ?? "0",
          ) || 0;
        const usdh =
          Number(
            spot?.balances?.find((b) => b.coin === "USDH")?.total ?? "0",
          ) || 0;
        setAvailMargin(Number.isFinite(wd) ? wd : 0);
        setAccountValue(Number.isFinite(av) ? av : 0);
        setSpotUsdc(usdc);
        setUsdhBalance(usdh);
        // Current position for this coin — HL returns assetPositions array,
        // each with position.coin + signed position.szi.
        const positions =
          (ch as { assetPositions?: Array<{ position?: { coin?: string; szi?: string } }> })
            .assetPositions ?? [];
        const myPos = positions.find((p) => p.position?.coin === fullName);
        setCurrentPos(myPos?.position?.szi ? Number(myPos.position.szi) : 0);
      } catch {}
    }
    load();
    const t = setInterval(load, 10_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address, fullName]);

  // Combined available = perp pool USDC (accountValue) + spot USDC (auto-routes
  // when a perp opens) + spot USDH (auto-swappable via GIP-010).
  const usdcDeployable = (accountValue ?? 0) + (spotUsdc ?? 0);
  const usdhAsUsdc = (usdhBalance ?? 0) * 1.0; // ~1:1 stable pair; tighten later
  const combinedAvbl = usdcDeployable + usdhAsUsdc;

  const usdNum = sizeMode === "usd" ? parseAmount(usdSize) || 0 : (parseAmount(assetSize) || 0) * markPx;
  const assetNum = sizeMode === "asset" ? parseAmount(assetSize) || 0 : (parseAmount(usdSize) || 0) / markPx;

  const margin = leverage > 0 ? usdNum / leverage : 0;
  const fee = usdNum * FEE_RATE;
  const liqPxApprox = useMemo(() => {
    const entry = orderType === "limit" && limitPx ? parseDecimal(limitPx) : markPx;
    if (!entry || !leverage) return null;
    // HL formula: liq when position equity reaches maintMargin requirement.
    // For isolated: liq = entry × (1 − 1/leverage + maintMarginRate) for long.
    // Cross margin gets buffer from extra wallet equity, but the per-position
    // calc still matches as a worst-case estimate.
    const mmr = maintMarginRate(maxLeverage);
    const buffer = 1 / leverage - mmr;
    return side === "long" ? entry * (1 - buffer) : entry * (1 + buffer);
  }, [orderType, limitPx, markPx, leverage, side, maxLeverage]);
  const slipApprox = orderType === "market" ? 0.001 : 0; // crude placeholder

  const [stage, setStage] = useState<null | "agent" | "fee" | "swap" | "order">(null);

  async function submit() {
    setSubmitting(true);
    setResult(null);
    try {
      if (!address) throw new Error("Login first");
      if (!assetNum || assetNum <= 0) throw new Error("Size must be > 0");

      // Lazy auto-approve sequence: agent → fee → order
      let activeAgent = agent;
      if (!activeAgent?.approved) {
        setStage("agent");
        await approve();
        // After approve resolves, agent state updated in localStorage
        const fresh = getAgent(address as string);
        if (!fresh?.approved) throw new Error("Agent approval rejected");
        activeAgent = fresh;
      }

      if (!feeApproved) {
        setStage("fee");
        await approveFee();
        // Optimistic: assume success (state will refetch via useBuilderFee polling)
      }

      const signingKey = await getSigningKey(address as string);

      // GIP-010 extension to Pro mode: if total USDC (accountValue + spot
      // USDC, both auto-deployable under Unified Account) can't cover the
      // margin requirement, sell USDH to top up before the order routes.
      if (
        accountValue !== null &&
        spotUsdc !== null &&
        usdhBalance !== null &&
        margin > usdcDeployable + 0.01 &&
        usdhBalance > 0.01
      ) {
        const shortfallUsd = margin - usdcDeployable;
        const swapUsdh = Number(
          Math.min(shortfallUsd * 1.005, usdhBalance).toFixed(2),
        );
        if (swapUsdh >= 0.01) {
          setStage("swap");
          const swap = await sellUsdhForUsdc({
            privateKey: signingKey,
            accountAddress: address as string,
            usdhAmount: swapUsdh,
          });
          if (!swap.ok) {
            throw new Error(`Swap USDH→USDC failed: ${swap.error}`);
          }
          await new Promise((r) => setTimeout(r, 800));
        }
      }

      setStage("order");

      // TP/SL sanity: TP must be in profit direction, SL in loss direction
      if (enableTpSl && !reduceOnly) {
        const tpNum = parseDecimal(tpPx);
        const slNum = parseDecimal(slPx);
        const ref = orderType === "limit" && limitPx ? parseDecimal(limitPx) : markPx;
        if (tpPx) {
          if (!Number.isFinite(tpNum) || tpNum <= 0) throw new Error("TP price invalid");
          if (side === "long" && tpNum <= ref) throw new Error("TP must be above entry for longs");
          if (side === "short" && tpNum >= ref) throw new Error("TP must be below entry for shorts");
        }
        if (slPx) {
          if (!Number.isFinite(slNum) || slNum <= 0) throw new Error("SL price invalid");
          if (side === "long" && slNum >= ref) throw new Error("SL must be below entry for longs");
          if (side === "short" && slNum <= ref) throw new Error("SL must be above entry for shorts");
        }
      }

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
          limitPx: orderType === "limit" && limitPx ? parseDecimal(limitPx) : null,
          leverage,
          marginMode,
          reduceOnly,
          tpPx: enableTpSl && tpPx ? parseDecimal(tpPx) : null,
          slPx: enableTpSl && slPx ? parseDecimal(slPx) : null,
          tif: orderType === "limit" ? tif : undefined,
          notionalUsd: usdNum,
        }),
      });
      const data = await r.json();
      if (r.ok) {
        const status = data.result?.response?.data?.statuses?.[0];
        const oid = status?.resting?.oid ?? status?.filled?.oid;
        setResult({ kind: "ok", msg: oid ? `✓ ${side.toUpperCase()} placed (oid ${oid})` : "✓ Submitted" });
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

  const marginExceeds = margin > combinedAvbl && combinedAvbl > 0;
  const hasSize = usdNum > 0;

  return (
    <div className="term-card rounded-lg flex flex-col text-xs overflow-hidden">
      {/* Header — symbol label + nothing fancy */}
      <div className="px-3.5 py-2 border-b border-border">
        <h3 className="text-[13px] font-semibold tracking-tight">
          Order <span className="text-muted-foreground/80 font-mono text-[10px] ml-1">{symbol}</span>
        </h3>
      </div>

      <div className="p-3.5 space-y-2.5">
        {/* 1. Leverage dropdown-style — full width */}
        <button
          type="button"
          onClick={() => setLeverageOpen((v) => !v)}
          className="w-full rounded-md border border-border bg-[var(--card)] px-3 py-2.5 flex items-center justify-between hover:border-[var(--mint)]/40 transition"
        >
          <span className="font-mono text-[12px]">
            <span className="text-[var(--mint)] font-semibold">{leverage}×</span>
            <span className="text-muted-foreground ml-1.5">{marginMode === "cross" ? "Cross" : "Isolated"}</span>
          </span>
          <span className="text-muted-foreground/60 text-[10px]">{leverageOpen ? "▴" : "▾"}</span>
        </button>

        {leverageOpen && (
          <div className="rounded-md border border-border bg-[var(--muted)]/15 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <div className="flex rounded border border-border p-0.5">
                <PillBtn active={marginMode === "cross"} onClick={() => setMarginMode("cross")}>Cross</PillBtn>
                <PillBtn active={marginMode === "isolated"} onClick={() => setMarginMode("isolated")}>Isolated</PillBtn>
              </div>
              <span className="ml-auto font-mono text-[11px]">
                <span className="text-[var(--mint)] font-semibold">{leverage}×</span>
                <span className="text-muted-foreground/60"> / {maxLeverage}×</span>
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={maxLeverage}
              step={1}
              value={leverage}
              onChange={(e) => setLeverage(Number(e.target.value))}
              className="w-full accent-[var(--mint)] h-5"
            />
          </div>
        )}

        {/* 2. Avbl + Current Pos — compact info rows */}
        <div className="space-y-1 text-[11px] font-mono px-0.5">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Avbl. (USDC)</span>
            <span className="tabular-nums">
              <span className={marginExceeds ? "text-[var(--crimson)]" : ""}>${combinedAvbl.toFixed(2)}</span>
              {usdhBalance !== null && usdhBalance > 0.01 && (
                <span className="text-[var(--mint)] ml-1.5" title="USDH will auto-swap to USDC">⇄</span>
              )}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Current Pos.</span>
            <span className="tabular-nums">
              {currentPos.toFixed(4)} {symbol}
              {currentPos !== 0 && (
                <span className={`ml-1 text-[10px] uppercase ${currentPos > 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]"}`}>
                  {currentPos > 0 ? "long" : "short"}
                </span>
              )}
            </span>
          </div>
        </div>

        {/* 3. Order type dropdown */}
        <Select value={orderType} onValueChange={(v) => setOrderType(v as OrderType)}>
          <SelectTrigger className="h-10 bg-[var(--card)] border-border text-sm font-medium">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="market">Market</SelectItem>
            <SelectItem value="limit">Limit</SelectItem>
          </SelectContent>
        </Select>

        {/* 4. LONG / SHORT big toggle */}
        <div className="grid grid-cols-2 gap-1.5">
          <SideBtn active={side === "long"} variant="mint" onClick={() => setSide("long")}>Long</SideBtn>
          <SideBtn active={side === "short"} variant="crimson" onClick={() => setSide("short")}>Short</SideBtn>
        </div>

        {/* 5. Limit Price (only when Limit) */}
        {orderType === "limit" && (
          <div className="relative">
            <Input
              inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
              value={limitPx}
              onChange={(e) => setLimitPx(e.target.value)}
              placeholder={markPx.toString()}
              className="font-mono bg-[var(--card)] border-border h-10 pr-32 text-sm"
            />
            <div className="absolute inset-y-0 right-0 flex items-center pr-2 gap-2 pointer-events-none">
              <span className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground pointer-events-none">
                Limit Price
              </span>
              <button
                type="button"
                onClick={fetchMidPx}
                disabled={fetchingMid}
                className="px-2 py-1 rounded text-[10px] uppercase tracking-[0.12em] font-semibold text-[var(--mint)] bg-[var(--mint)]/10 hover:bg-[var(--mint)]/20 disabled:opacity-50 pointer-events-auto"
                title="Fill with current best bid/ask midpoint"
              >
                {fetchingMid ? "…" : "MID"}
              </button>
            </div>
          </div>
        )}

        {/* 6. Size input with USD/asset toggle inside */}
        <div className="space-y-1">
          <div className="relative">
            {sizeMode === "usd" ? (
              <Input
                inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
                value={usdSize}
                onChange={(e) => {
                  setUsdSize(e.target.value);
                  setSizePct(0);
                }}
                className="font-mono bg-[var(--card)] border-border h-10 pr-20 text-sm"
                placeholder="Size (USD)"
              />
            ) : (
              <Input
                inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
                value={assetSize}
                onChange={(e) => {
                  setAssetSize(e.target.value);
                  setSizePct(0);
                }}
                className="font-mono bg-[var(--card)] border-border h-10 pr-20 text-sm"
                placeholder={`Size (${symbol})`}
              />
            )}
            <div className="absolute inset-y-0 right-1 flex items-center">
              <div className="flex rounded border border-border p-0.5 bg-[var(--card)]">
                <PillBtn active={sizeMode === "usd"} onClick={() => setSizeMode("usd")}>USD</PillBtn>
                <PillBtn active={sizeMode === "asset"} onClick={() => setSizeMode("asset")}>{symbol}</PillBtn>
              </div>
            </div>
          </div>
          {sizeMode === "usd" && hasSize && (
            <div className="text-[10px] text-muted-foreground font-mono pl-1">
              ≈ {assetNum.toFixed(4)} {symbol}
            </div>
          )}
        </div>

        {/* 7. Slider with prominent thumb + tick dots + % */}
        <div className="flex items-center gap-3 pt-1">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={sizePct}
            onChange={(e) => applySizePct(Number(e.target.value))}
            list="size-pct-marks"
            className="w-full accent-[var(--mint)] h-5"
          />
          <datalist id="size-pct-marks">
            <option value="0" />
            <option value="25" />
            <option value="50" />
            <option value="75" />
            <option value="100" />
          </datalist>
          <span
            className={`min-w-[34px] text-right font-mono text-[11px] tabular-nums ${
              sizePct > 0 ? "text-[var(--mint)]" : "text-muted-foreground"
            }`}
          >
            {sizePct}%
          </span>
        </div>

        {/* 8. Preset chips — rounded-full pill style per HL ref */}
        <div className="grid grid-cols-4 gap-1.5">
          {[25, 50, 75, 100].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => applySizePct(p)}
              className={`rounded-full py-1.5 text-[11px] font-mono transition ${
                sizePct === p
                  ? "bg-[var(--mint)]/20 text-[var(--mint)] font-semibold"
                  : "bg-[var(--muted)]/40 text-muted-foreground hover:text-foreground hover:bg-[var(--muted)]/60"
              }`}
            >
              {p}%
            </button>
          ))}
        </div>

        {/* 9. TP/SL — label LEFT, checkbox RIGHT */}
        <label className="flex items-center justify-between cursor-pointer py-1 select-none">
          <span className="text-[12px]">TP/SL</span>
          <input
            type="checkbox"
            checked={enableTpSl && !reduceOnly}
            disabled={reduceOnly}
            onChange={(e) => setEnableTpSl(e.target.checked)}
            className="size-4 accent-[var(--mint)] disabled:opacity-40"
          />
        </label>
        {enableTpSl && !reduceOnly && (
          <div className="grid grid-cols-2 gap-2 pl-1">
            <div className="space-y-1">
              <div className="text-[9px] uppercase tracking-[0.18em] text-[var(--mint)]/80">TP price</div>
              <Input
                inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
                value={tpPx}
                onChange={(e) => setTpPx(e.target.value)}
                placeholder={side === "long" ? `>${markPx}` : `<${markPx}`}
                className="font-mono bg-[var(--card)] border-border h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <div className="text-[9px] uppercase tracking-[0.18em] text-[var(--crimson)]/80">SL price</div>
              <Input
                inputMode="decimal"
          pattern="[0-9]*[.,]?[0-9]*"
                value={slPx}
                onChange={(e) => setSlPx(e.target.value)}
                placeholder={side === "long" ? `<${markPx}` : `>${markPx}`}
                className="font-mono bg-[var(--card)] border-border h-9 text-xs"
              />
            </div>
          </div>
        )}

        {/* 10. Reduce-Only — label LEFT, checkbox RIGHT, info icon */}
        <label className="flex items-center justify-between cursor-pointer py-1 select-none">
          <span className="text-[12px] inline-flex items-center gap-1">
            Reduce-Only
            <Info className="size-3 text-muted-foreground/60" />
          </span>
          <input
            type="checkbox"
            checked={reduceOnly}
            onChange={(e) => setReduceOnly(e.target.checked)}
            className="size-4 accent-[var(--mint)]"
          />
        </label>

        {/* Optional: tiny TIF picker for limit orders (HL ref hides; we keep) */}
        {orderType === "limit" && (
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground font-mono">
            <span>Time-in-force</span>
            <Select value={tif} onValueChange={(v) => setTif(v as Tif)}>
              <SelectTrigger className="h-7 w-24 text-[10px] uppercase tracking-[0.15em] bg-[var(--card)] border-border">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Gtc">GTC</SelectItem>
                <SelectItem value="Ioc">IOC</SelectItem>
                <SelectItem value="Alo">ALO</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* 11. CTA — muted when no size, mint/crimson when ready */}
        {!isConnected && (
          <Alert className="border-[var(--mint)]/30 bg-[var(--mint)]/5">
            <AlertDescription className="text-[10px]">
              <Link href="/settings" className="underline text-[var(--mint)]">Connect wallet</Link> to trade.
            </AlertDescription>
          </Alert>
        )}
        <button
          className={
            !hasSize
              ? "w-full rounded-md py-3 text-sm font-semibold uppercase tracking-[0.12em] bg-[var(--muted)]/50 text-muted-foreground/70 cursor-not-allowed"
              : side === "long"
                ? "btn-mint w-full rounded-md py-3 text-sm font-semibold uppercase tracking-[0.12em] disabled:opacity-50 disabled:cursor-not-allowed"
                : "btn-crimson w-full rounded-md py-3 text-sm font-semibold uppercase tracking-[0.12em] disabled:opacity-50 disabled:cursor-not-allowed"
          }
          disabled={submitting || !isConnected || !hasSize}
          onClick={submit}
        >
          {submitting
            ? stage === "agent"
              ? "Approving agent…"
              : stage === "fee"
                ? "Signing to Getlyfe…"
                : stage === "swap"
                  ? "Swapping USDH → USDC…"
                  : stage === "order"
                    ? "Placing order…"
                    : "Submitting…"
            : !hasSize
              ? "Enter order size"
              : `${side.toUpperCase()} ${symbol} · ${leverage}×`}
        </button>

        {result?.kind === "ok" && (
          <div className="text-[10px] font-mono break-all p-2 rounded text-[var(--mint)] bg-[var(--mint)]/10">
            {result.msg}
          </div>
        )}
        {result?.kind === "err" && (
          <OrderError msg={result.msg} needsDexAbstraction={result.needsDexAbstraction} />
        )}

        {/* Order details (Margin/Liq) — small footer summary, color-coded */}
        {hasSize && (
          <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
            <span>Margin <span className={marginExceeds ? "text-[var(--crimson)]" : "text-[var(--mint)]"}>${margin.toFixed(2)}</span></span>
            <span>Liq <span className="text-[var(--crimson)]/90">{liqPxApprox ? `$${liqPxApprox.toFixed(2)}` : "—"}</span></span>
          </div>
        )}
      </div>
    </div>
  );
}

function SideBtn({ active, variant, onClick, children }: { active: boolean; variant: "mint" | "crimson"; onClick: () => void; children: React.ReactNode }) {
  const base = "rounded py-2 text-[11px] uppercase tracking-[0.18em] font-semibold transition-all";
  if (variant === "mint") {
    return (
      <button onClick={onClick} className={`${base} ${active ? "bg-[var(--mint)]/20 text-[var(--mint)] border border-[var(--mint)]/50" : "bg-card text-muted-foreground border border-border hover:border-[var(--mint)]/30"}`}>
        {children}
      </button>
    );
  }
  return (
    <button onClick={onClick} className={`${base} ${active ? "bg-[var(--crimson)]/20 text-[var(--crimson)] border border-[var(--crimson)]/50" : "bg-card text-muted-foreground border border-border hover:border-[var(--crimson)]/30"}`}>
      {children}
    </button>
  );
}
function PillBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`flex-1 rounded text-[10px] uppercase tracking-[0.15em] py-1 transition ${active ? "bg-[var(--mint)]/15 text-[var(--mint)]" : "text-muted-foreground hover:text-foreground"}`}>
      {children}
    </button>
  );
}
function Row({ k, v, highlight, accent }: { k: string; v: string; highlight?: boolean; accent?: "crimson" }) {
  const cls = accent === "crimson" ? "text-[var(--crimson)]" : highlight ? "text-foreground font-semibold" : "text-foreground/80";
  return (<div className="flex justify-between"><span className="text-muted-foreground">{k}</span><span className={cls}>{v}</span></div>);
}
