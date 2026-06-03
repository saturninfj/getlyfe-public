"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, Send, Share2 } from "lucide-react";
import { useHlAgent } from "@/lib/use-hl-agent";
import { buildShareUrl, useReferralHandle } from "@/lib/share-pnl";
import {
  fetchClearinghouseState,
  fetchSpotState,
  fetchUserFills,
  fetchL2Book,
  bookBestBid,
  type PerpPosition,
  type SpotBalance,
} from "@/lib/hl-api";
import { PositionsPanel } from "@/components/positions-panel";

type Snapshot = {
  accountValue: number;
  marginUsed: number;
  withdrawable: number;
  perpPositions: PerpPosition[];
  unrealizedPnl: number;
  outcomeBalances: SpotBalance[];
  outcomeMtm: number;
  todayPnl: number;
  spotUsdc: number;
  spotUsdh: number;
  usdhUsdcRate: number; // best ask of USDH/USDC for valuation
};

const EMPTY: Snapshot = {
  accountValue: 0,
  marginUsed: 0,
  withdrawable: 0,
  perpPositions: [],
  unrealizedPnl: 0,
  outcomeBalances: [],
  outcomeMtm: 0,
  todayPnl: 0,
  spotUsdc: 0,
  spotUsdh: 0,
  usdhUsdcRate: 1, // assume parity until book loads
};

export function PortfolioOverview({ onDeposit }: { onDeposit: () => void }) {
  const { address } = useHlAgent();
  const handle = useReferralHandle(address);
  const [snap, setSnap] = useState<Snapshot>(EMPTY);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      setLoading(true);
      try {
        const [chs, spot, fills, usdhBook] = await Promise.all([
          fetchClearinghouseState(address as string).catch(() => null),
          fetchSpotState(address as string).catch(() => null),
          fetchUserFills(address as string).catch(() => []),
          fetchL2Book("@230").catch(() => null), // USDH/USDC for valuation
        ]);
        if (!alive) return;

        const perpPositions = chs?.assetPositions.map((p) => p.position) ?? [];
        const unrealizedPnl = perpPositions.reduce(
          (s, p) => s + Number(p.unrealizedPnl),
          0,
        );

        const outcomeBalances =
          spot?.balances.filter(
            (b) => b.coin.startsWith("+") && Math.abs(Number(b.total)) > 0,
          ) ?? [];

        const mtmParts = await Promise.all(
          outcomeBalances.map(async (b) => {
            try {
              const book = await fetchL2Book(`#${b.coin.replace("+", "")}`);
              const bid = bookBestBid(book) ?? 0;
              return Number(b.total) * bid;
            } catch {
              return 0;
            }
          }),
        );
        const outcomeMtm = mtmParts.reduce((s, x) => s + x, 0);

        const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
        const todayPnl = fills
          .filter((f) => f.time >= dayAgo)
          .reduce((s, f) => s + Number(f.closedPnl), 0);

        const spotUsdc =
          Number(spot?.balances.find((b) => b.coin === "USDC")?.total ?? 0) || 0;
        const spotUsdh =
          Number(spot?.balances.find((b) => b.coin === "USDH")?.total ?? 0) || 0;
        const usdhRate = usdhBook ? bookBestBid(usdhBook) ?? 1 : 1;

        setSnap({
          accountValue: chs ? Number(chs.marginSummary.accountValue) : 0,
          marginUsed: chs ? Number(chs.marginSummary.totalMarginUsed) : 0,
          withdrawable: chs ? Number(chs.withdrawable) : 0,
          perpPositions,
          unrealizedPnl,
          outcomeBalances,
          outcomeMtm,
          todayPnl,
          spotUsdc,
          spotUsdh,
          usdhUsdcRate: usdhRate,
        });
      } catch {}
      setLoading(false);
    }
    load();
    const t = setInterval(load, 8000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  if (!address) return null;

  // HL Unified Account behavior:
  //   - Spot USDC sits on the spot side until a perp opens; then HL routes
  //     it into the unified pool (reflected in accountValue).
  //   - accountValue (HL standard) = withdrawable + marginUsed + uPnL.
  //     The margin component inflates the headline relative to "cash on
  //     hand" — a $15 USDC user with a leveraged perp open at 50× sees
  //     ~$30 equity because half is locked as collateral.
  //   - Per Gin 2026-05-27 the headline should reflect CASH AT RISK, not
  //     leveraged exposure: strip marginUsed so the number stays close
  //     to "what I deposited + small PnL". Subtract marginUsed from
  //     accountValue (= withdrawable + uPnL on the perp side).
  //   - Spot USDC + USDH-as-USDC + outcome MTM are pure cash, add as-is.
  const totalEquity =
    Math.max(0, snap.accountValue - snap.marginUsed) +
    snap.spotUsdc +
    snap.spotUsdh * snap.usdhUsdcRate +
    snap.outcomeMtm;
  const isEmpty =
    totalEquity < 0.01 &&
    snap.perpPositions.length === 0 &&
    snap.outcomeBalances.length === 0 &&
    snap.spotUsdc < 0.01 &&
    snap.spotUsdh < 0.01;

  if (isEmpty && !loading) {
    return (
      <div className="term-card rounded-md p-10 text-center space-y-4">
        <div className="text-base text-muted-foreground">
          No funds in your Hyperliquid account yet.
        </div>
        <div className="text-xs text-muted-foreground/80 max-w-md mx-auto">
          Bridge USDC from Arbitrum (or any chain via Across) to start trading.
          Min $5, settles in seconds.
        </div>
        <button
          onClick={onDeposit}
          className="btn-mint rounded-md px-5 py-2.5 text-xs uppercase tracking-[0.2em]"
        >
          Deposit USDC →
        </button>
      </div>
    );
  }

  const pnlClass = snap.todayPnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";
  const upnlClass =
    snap.unrealizedPnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";

  return (
    <div className="space-y-4">
      {/* Balance hero — big total equity + 24h PnL pill */}
      <div className="term-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Total equity
          </div>
          {totalEquity > 0 && (
            <Link
              href={buildShareUrl({
                pnl: totalEquity,
                pct: 0,
                asset: "Portfolio",
                ctx: "lifetime",
                handle: handle ?? undefined,
              })}
              target="_blank"
              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-[var(--mint)] transition"
            >
              <Share2 className="size-3" /> Share
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-baseline gap-3">
          <div className="font-mono text-4xl md:text-5xl tabular-nums font-semibold tracking-tight">
            {fmtUsd(totalEquity)}
          </div>
          <span
            className={`text-xs font-mono font-semibold px-2 py-1 rounded-md ${
              snap.todayPnl >= 0
                ? "text-[var(--mint)] bg-[var(--mint)]/10"
                : "text-[var(--crimson)] bg-[var(--crimson)]/10"
            }`}
          >
            {snap.todayPnl >= 0 ? "+" : ""}{fmtUsd(snap.todayPnl)} · 24h
          </span>
        </div>
        <div className="text-[11px] text-muted-foreground">
          {fmtUsd(snap.withdrawable)} withdrawable ·{" "}
          {snap.perpPositions.length} perp · {snap.outcomeBalances.length} outcomes
        </div>
      </div>

      {/* Quick action row — 3 icons. Swap removed from primary actions
          after HL killed USDH (May 2026); USDC is the only quote asset
          going forward. Legacy holders with USDH dust see the recovery
          nudge below and can hit /portfolio?tab=swap directly. */}
      <div className="grid grid-cols-3 gap-2">
        <ActionTile href="/portfolio?tab=deposit" icon={<ArrowDownToLine className="size-4" />} label="Deposit" />
        <ActionTile href="/portfolio?tab=withdraw" icon={<ArrowUpFromLine className="size-4" />} label="Withdraw" />
        <ActionTile href="/portfolio?tab=send" icon={<Send className="size-4" />} label="Send" />
      </div>

      {/* Single USDC balance card. USDH no longer surfaced as a primary
          balance — HL's USDH wind-down means new users will never hold it
          and existing holders are nudged below to convert. */}
      <div className="grid gap-3 grid-cols-1">
        <Kpi
          label="USDC"
          value={fmtUsd(snap.spotUsdc)}
          hint="trading balance"
        />
      </div>

      {/* Legacy USDH recovery nudge. Visible only when the user actually
          holds USDH (HL is sunsetting it; balance should be drained to
          USDC). One-way unwrap via the Swap tab. */}
      {snap.spotUsdh > 0.01 && (
        <div className="rounded-md border border-amber-400/30 bg-amber-400/5 p-3 flex items-center justify-between flex-wrap gap-2 text-xs">
          <span>
            <span className="text-amber-400 font-semibold">${snap.spotUsdh.toFixed(2)} USDH</span>
            <span className="text-muted-foreground"> — legacy stablecoin (HL sunsetting). Unwrap to USDC.</span>
          </span>
          <Link
            href="/portfolio?tab=swap"
            className="text-[10px] uppercase tracking-[0.2em] text-amber-400 hover:underline whitespace-nowrap"
          >
            Unwrap →
          </Link>
        </div>
      )}

      <PositionsPanel defaultTab="perp" />

      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60 text-center">
        {loading ? "syncing…" : `${address.slice(0, 6)}…${address.slice(-4)} · refresh 8s`}
      </div>
    </div>
  );
}

function ActionTile({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="term-card rounded-2xl py-3 flex flex-col items-center gap-1.5 hover:border-[var(--mint)]/40 transition-colors group"
    >
      <span className="size-9 rounded-full bg-[var(--mint)]/10 border border-[var(--mint)]/25 text-[var(--mint)] flex items-center justify-center group-hover:bg-[var(--mint)]/15 transition-colors">
        {icon}
      </span>
      <span className="text-[10px] uppercase tracking-[0.15em] text-foreground/85">
        {label}
      </span>
    </Link>
  );
}

function Kpi({
  label,
  value,
  hint,
  valueClass,
}: {
  label: string;
  value: string;
  hint?: string;
  valueClass?: string;
}) {
  return (
    <div className="term-card rounded-md p-4 space-y-1">
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </div>
      <div
        className={`font-mono text-xl md:text-2xl tabular-nums ${valueClass ?? "text-foreground"}`}
      >
        {value}
      </div>
      {hint && <div className="text-[10px] text-muted-foreground/70">{hint}</div>}
    </div>
  );
}

function fmtUsd(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
