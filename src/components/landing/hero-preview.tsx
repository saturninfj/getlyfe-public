"use client";

// Animated mini trade panel for landing hero — shows live BTC binary YES/NO mid prices,
// with a subtle countdown to settlement. No real trading; CTA links to /markets.

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchOutcomeMeta,
  fetchL2Book,
  outcomeCoin,
  bookMid,
  type ParsedMarket,
} from "@/lib/hl-api";
import { fmtMoney, fmtCountdown } from "@/lib/format";

export function HeroPreview() {
  const [market, setMarket] = useState<ParsedMarket | null>(null);
  const [yesPx, setYesPx] = useState<number | null>(null);
  const [noPx, setNoPx] = useState<number | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const ms = await fetchOutcomeMeta();
        const active = ms.find(
          (m) => !m.spec.expiryDate || m.spec.expiryDate.getTime() > Date.now()
        );
        if (!active || !alive) return;
        setMarket(active);
        const [yesBook, noBook] = await Promise.all([
          fetchL2Book(outcomeCoin(active.outcome, "YES")),
          fetchL2Book(outcomeCoin(active.outcome, "NO")),
        ]);
        if (!alive) return;
        setYesPx(bookMid(yesBook));
        setNoPx(bookMid(noBook));
      } catch {}
    }
    load();
    const t = setInterval(load, 8_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <div className="relative">
      {/* Glow halo */}
      <div className="absolute -inset-8 bg-[var(--mint)]/10 blur-3xl rounded-full pointer-events-none" />

      {/* Outer device frame */}
      <div className="relative term-card rounded-xl p-5 space-y-4 shadow-[0_30px_80px_-20px_rgba(0,255,163,0.25)]">
        {/* Top status bar */}
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-[var(--mint)] animate-pulse" />
            Live · Hyperliquid
          </span>
          <span className="font-mono">
            {market?.spec.expiryDate
              ? fmtCountdown(market.spec.expiryDate)
              : "—"}
          </span>
        </div>

        {/* Question */}
        <div className="space-y-1">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--mint)]">
            Outcome market · binary
          </div>
          <h3 className="text-xl font-semibold leading-tight">
            {market?.spec.underlying && market.spec.targetPrice
              ? `Will ${market.spec.underlying} settle ≥ ${fmtMoney(
                  market.spec.targetPrice
                )}?`
              : "Loading market…"}
          </h3>
        </div>

        {/* Big YES/NO prices */}
        <div className="grid grid-cols-2 gap-3">
          <PriceTile
            label="Yes"
            price={yesPx}
            variant="mint"
          />
          <PriceTile label="No" price={noPx} variant="crimson" />
        </div>

        {/* Sample shares + estimated cost */}
        <div className="space-y-2 rounded-md border border-border bg-[var(--background)]/50 p-3 text-xs">
          <Row k="Shares" v="50" />
          <Row
            k="Best ask · YES"
            v={yesPx !== null ? `${(yesPx * 100).toFixed(1)}¢` : "—"}
          />
          <Row
            k="You pay (USDC)"
            v={
              yesPx !== null
                ? `$${(50 * yesPx).toFixed(2)}`
                : "—"
            }
            highlight
          />
          <Row k="If YES wins" v="$50.00" accent="mint" />
        </div>

        {/* CTA */}
        <Link
          href="/markets"
          className="btn-mint block w-full text-center rounded-md py-2.5 text-xs uppercase tracking-[0.15em]"
        >
          Open this market →
        </Link>

        {/* Footer caption */}
        <div className="text-[9px] text-muted-foreground/60 text-center font-mono">
          live data · hyperliquid mainnet · updates every 8s
        </div>
      </div>
    </div>
  );
}

function PriceTile({
  label,
  price,
  variant,
}: {
  label: string;
  price: number | null;
  variant: "mint" | "crimson";
}) {
  const accent =
    variant === "mint"
      ? "border-[var(--mint)]/40 bg-[var(--mint)]/5 text-[var(--mint)]"
      : "border-[var(--crimson)]/40 bg-[var(--crimson)]/5 text-[var(--crimson)]";
  return (
    <div className={`rounded-md border ${accent} px-4 py-3`}>
      <div className="text-[10px] uppercase tracking-[0.2em] opacity-70">
        {label}
      </div>
      <div className="font-mono text-3xl font-semibold tabular-nums">
        {price === null ? "—" : `${(price * 100).toFixed(1)}¢`}
      </div>
    </div>
  );
}

function Row({
  k,
  v,
  highlight,
  accent,
}: {
  k: string;
  v: string;
  highlight?: boolean;
  accent?: "mint" | "crimson";
}) {
  const valueClass =
    accent === "mint"
      ? "text-[var(--mint)]"
      : accent === "crimson"
        ? "text-[var(--crimson)]"
        : highlight
          ? "text-foreground font-semibold"
          : "text-foreground/80";
  return (
    <div className="flex justify-between font-mono">
      <span className="text-muted-foreground">{k}</span>
      <span className={valueClass}>{v}</span>
    </div>
  );
}
