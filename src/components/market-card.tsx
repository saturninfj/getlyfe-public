"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  type ParsedMarket,
  fetchL2Book,
  outcomeCoin,
  bookMid,
} from "@/lib/hl-api";
import { fmtMoney, fmtCountdown, fmtPct } from "@/lib/format";
import { AssetLogo } from "@/components/asset-logo";

export function MarketCard({
  market,
  compact = false,
}: {
  market: ParsedMarket;
  compact?: boolean;
}) {
  const [yesPrice, setYesPrice] = useState<number | null>(null);
  const [noPrice, setNoPrice] = useState<number | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [yesBook, noBook] = await Promise.all([
          fetchL2Book(outcomeCoin(market.outcome, "YES")),
          fetchL2Book(outcomeCoin(market.outcome, "NO")),
        ]);
        if (!alive) return;
        setYesPrice(bookMid(yesBook));
        setNoPrice(bookMid(noBook));
      } catch {}
    }
    load();
    const t = setInterval(load, 10_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [market.outcome]);

  const { spec } = market;
  const isBinaryPrice = spec.class === "priceBinary";
  const title =
    isBinaryPrice && spec.underlying && spec.targetPrice
      ? `${spec.underlying} ≥ ${fmtMoney(spec.targetPrice)}`
      : market.name || `Outcome #${market.outcome}`;

  // Calculate odds bar percentages (YES vs NO weighting visually)
  const yesPct = yesPrice ?? 0.5;
  const noPctVisual = 1 - yesPct;

  const exp = spec.expiryDate?.getTime();
  const isExpiringSoon = exp ? exp - Date.now() < 24 * 60 * 60 * 1000 : false;

  return (
    <Link href={`/markets/${market.outcome}`} className="block group">
      <article
        className={`term-card hover-mint rounded-xl ${compact ? "p-4" : "p-5"} h-full flex flex-col gap-4 transition-all`}
      >
        {/* Top row: asset icon + tags + countdown */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {spec.underlying ? (
              <AssetLogo ticker={spec.underlying} size={compact ? 36 : 44} className="shrink-0" />
            ) : (
              <div
                className={`flex ${compact ? "size-9 text-base" : "size-11 text-xl"} items-center justify-center rounded-full bg-gradient-to-br from-[var(--mint)]/15 to-[var(--mint)]/5 text-[var(--mint)] font-bold shrink-0`}
              >
                ?
              </div>
            )}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
                {spec.underlying && (
                  <span className="text-[var(--mint)] font-semibold">
                    {spec.underlying}
                  </span>
                )}
                {spec.period && (
                  <>
                    <span className="text-muted-foreground/40">·</span>
                    <span>{spec.period}</span>
                  </>
                )}
              </div>
              <h3
                className={`${compact ? "text-sm" : "text-base"} font-semibold leading-snug group-hover:text-[var(--mint)] transition-colors line-clamp-2`}
              >
                {title}
              </h3>
            </div>
          </div>
          <div
            className={`shrink-0 text-[10px] font-mono px-2 py-0.5 rounded border ${
              isExpiringSoon
                ? "border-[var(--crimson)]/40 bg-[var(--crimson)]/10 text-[var(--crimson)]"
                : "border-border text-muted-foreground"
            }`}
          >
            {fmtCountdown(spec.expiryDate)}
          </div>
        </div>

        {/* Probability bar (visual YES/NO split) */}
        {!compact && (
          <div className="space-y-1.5">
            <div className="flex justify-between items-baseline text-[10px] uppercase tracking-[0.15em]">
              <span className="text-[var(--mint)] font-semibold">
                YES {yesPrice !== null ? fmtPct(yesPrice) : "—"}
              </span>
              <span className="text-[var(--crimson)] font-semibold">
                NO {noPrice !== null ? fmtPct(noPrice) : "—"}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-secondary overflow-hidden flex">
              <div
                className="bg-[var(--mint)] transition-all"
                style={{ width: `${yesPct * 100}%` }}
              />
              <div
                className="bg-[var(--crimson)] transition-all"
                style={{ width: `${noPctVisual * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Buy buttons */}
        <div className="grid grid-cols-2 gap-2 mt-auto">
          <BuyButton side="YES" price={yesPrice} compact={compact} />
          <BuyButton side="NO" price={noPrice} compact={compact} />
        </div>
      </article>
    </Link>
  );
}

function BuyButton({
  side,
  price,
  compact,
}: {
  side: "YES" | "NO";
  price: number | null;
  compact: boolean;
}) {
  const isYes = side === "YES";
  return (
    <div
      className={`rounded-md border ${
        isYes
          ? "border-[var(--mint)]/30 bg-[var(--mint)]/8 hover:bg-[var(--mint)]/15 group-hover:border-[var(--mint)]/60"
          : "border-[var(--crimson)]/25 bg-[var(--crimson)]/8 hover:bg-[var(--crimson)]/15 group-hover:border-[var(--crimson)]/50"
      } transition-all ${compact ? "px-2 py-1.5" : "px-3 py-2"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[10px] uppercase tracking-[0.2em] font-semibold ${
            isYes ? "text-[var(--mint)]" : "text-[var(--crimson)]"
          }`}
        >
          Buy {side}
        </span>
        <span
          className={`font-mono ${compact ? "text-xs" : "text-sm"} font-semibold ${
            isYes ? "text-[var(--mint)]" : "text-[var(--crimson)]"
          }`}
        >
          {price !== null ? `${(price * 100).toFixed(0)}¢` : "—"}
        </span>
      </div>
    </div>
  );
}
