"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  type MarketView,
  fetchL2Book,
  outcomeCoin,
  bookMid,
} from "@/lib/hl-api";
import { fmtCountdown, fmtPct } from "@/lib/format";
import { AssetLogo } from "@/components/asset-logo";

export function MarketViewCard({
  market,
  compact = false,
}: {
  market: MarketView;
  compact?: boolean;
}) {
  const [prices, setPrices] = useState<Record<number, number | null>>({});
  const [, force] = useState(0);

  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let alive = true;
    async function load() {
      const ids = market.outcomes.map((o) => o.outcome);
      const results = await Promise.all(
        ids.map(async (id) => {
          try {
            const yesBook = await fetchL2Book(outcomeCoin(id, "YES"));
            return [id, bookMid(yesBook)] as const;
          } catch {
            return [id, null] as const;
          }
        })
      );
      if (!alive) return;
      setPrices(Object.fromEntries(results));
    }
    load();
    const t = setInterval(load, 10_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [market.id, market.outcomes]);

  const exp = market.spec.expiryDate?.getTime();
  const isExpiringSoon = exp ? exp - Date.now() < 24 * 60 * 60 * 1000 : false;
  const linkTarget =
    market.kind === "binary"
      ? `/markets/${market.outcomes[0]?.outcome}`
      : `/markets/q/${market.questionId}`;

  return (
    <Link href={linkTarget} className="block group">
      <article
        className={`term-card hover-mint rounded-xl ${compact ? "p-4" : "p-5"} h-full flex flex-col gap-4 transition-all`}
      >
        {/* Top: asset + title + countdown */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {market.spec.underlying ? (
              <AssetLogo
                ticker={market.spec.underlying}
                size={compact ? 36 : 44}
                className="shrink-0"
              />
            ) : (
              <div
                className={`flex ${compact ? "size-9 text-base" : "size-11 text-xl"} items-center justify-center rounded-full bg-gradient-to-br from-[var(--mint)]/15 to-[var(--mint)]/5 text-[var(--mint)] font-bold shrink-0`}
              >
                ?
              </div>
            )}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9px] uppercase tracking-[0.15em] text-muted-foreground pr-1">
                {market.spec.underlying && (
                  <span className="text-[var(--mint)] font-semibold">
                    {market.spec.underlying}
                  </span>
                )}
                {market.spec.period && !compact && (
                  <>
                    <span className="text-muted-foreground/40">·</span>
                    <span>{market.spec.period}</span>
                  </>
                )}
              </div>
              <h3
                className={`${compact ? "text-sm" : "text-base"} font-semibold leading-snug group-hover:text-[var(--mint)] transition-colors line-clamp-2`}
              >
                {market.name}
              </h3>
              {market.kind === "multi" && (
                <span className="inline-flex items-center rounded-full border border-[var(--mint)]/30 bg-[var(--mint)]/8 px-2 py-0.5 text-[9px] uppercase tracking-[0.15em] text-[var(--mint)] font-semibold">
                  {market.outcomes.length}-way
                </span>
              )}
            </div>
          </div>
          <div
            className={`shrink-0 text-[10px] font-mono px-2 py-0.5 rounded border ${
              isExpiringSoon
                ? "border-[var(--crimson)]/40 bg-[var(--crimson)]/10 text-[var(--crimson)]"
                : "border-border text-muted-foreground"
            }`}
          >
            {fmtCountdown(market.spec.expiryDate)}
          </div>
        </div>

        {/* Outcomes display */}
        {market.kind === "binary" ? (
          <BinaryDisplay
            yesPrice={prices[market.outcomes[0]?.outcome] ?? null}
            compact={compact}
          />
        ) : (
          <MultiDisplay
            outcomes={market.outcomes}
            prices={prices}
            compact={compact}
          />
        )}
      </article>
    </Link>
  );
}

function BinaryDisplay({
  yesPrice,
  compact,
}: {
  yesPrice: number | null;
  compact: boolean;
}) {
  const noPrice = yesPrice !== null ? 1 - yesPrice : null;
  const yesPct = yesPrice ?? 0.5;

  return (
    <div className="space-y-3">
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
              style={{ width: `${(1 - yesPct) * 100}%` }}
            />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <BuyChip side="YES" price={yesPrice} compact={compact} />
        <BuyChip side="NO" price={noPrice} compact={compact} />
      </div>
    </div>
  );
}

function MultiDisplay({
  outcomes,
  prices,
  compact,
}: {
  outcomes: { outcome: number; label: string }[];
  prices: Record<number, number | null>;
  compact: boolean;
}) {
  // Sort outcomes by YES price desc (most likely first)
  const sorted = [...outcomes].sort((a, b) => {
    const pa = prices[a.outcome] ?? 0;
    const pb = prices[b.outcome] ?? 0;
    return pb - pa;
  });

  const limit = compact ? 3 : 5;
  const visible = sorted.slice(0, limit);
  const hidden = sorted.length - visible.length;

  return (
    <div className="space-y-1.5">
      {visible.map((o) => {
        const price = prices[o.outcome] ?? null;
        const pct = price ?? 0;
        return (
          <div key={o.outcome} className="space-y-1">
            <div className="flex justify-between items-baseline text-xs gap-2">
              <span className="text-foreground/90 font-medium truncate">
                {o.label}
              </span>
              <span className="text-[var(--mint)] font-mono font-semibold shrink-0">
                {price !== null ? fmtPct(price) : "—"}
              </span>
            </div>
            <div className="h-1 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full bg-[var(--mint)] transition-all"
                style={{ width: `${pct * 100}%` }}
              />
            </div>
          </div>
        );
      })}
      {hidden > 0 && (
        <div className="text-[10px] text-muted-foreground pt-1">
          +{hidden} more outcomes
        </div>
      )}
    </div>
  );
}

function BuyChip({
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
          ? "border-[var(--mint)]/30 bg-[var(--mint)]/8 group-hover:border-[var(--mint)]/60"
          : "border-[var(--crimson)]/25 bg-[var(--crimson)]/8 group-hover:border-[var(--crimson)]/50"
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
