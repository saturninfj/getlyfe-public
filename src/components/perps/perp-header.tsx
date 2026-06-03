import { AssetLogo } from "@/components/asset-logo";
import { PerpBackButton } from "@/components/perps/back-button";

// Top header bar above the trading interface.

export function PerpHeader({
  symbol,
  isBuilder,
  maxLeverage,
  markPx,
  prevDayPx,
  dayNtlVlm,
  openInterest,
  funding,
}: {
  symbol: string;
  isBuilder: boolean;
  category: string;
  maxLeverage: number;
  markPx: number;
  oraclePx: number;
  prevDayPx: number;
  dayNtlVlm: number;
  openInterest: number;
  funding: number;
}) {
  const change = prevDayPx > 0 ? (markPx - prevDayPx) / prevDayPx : 0;
  const changeClass = change >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";
  const fundingPct = funding * 100;
  const fundingClass = fundingPct >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";

  return (
    <div className="term-card rounded-md px-4 py-3 flex flex-wrap items-center gap-x-7 gap-y-2">
      {/* Asset — minimal: back + logo + ticker-USDC + leverage chip */}
      <div className="flex items-center gap-2">
        <PerpBackButton />
        <AssetLogo ticker={symbol} isBuilder={isBuilder} size={28} />
        <h1 className="text-xl font-semibold tracking-tight font-mono">{symbol}-USDC</h1>
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {maxLeverage}× max
        </span>
      </div>

      {/* Stats — Mark · 24h Δ · 24h vol · OI · Funding 1h · APR proj */}
      <Stat label="Mark" value={fmtPx(markPx)} mono />
      <Stat
        label="24h Δ"
        value={`${change >= 0 ? "+" : ""}${(change * 100).toFixed(2)}%`}
        mono
        cls={changeClass}
      />
      <Stat label="24h vol" value={`$${fmtNtl(dayNtlVlm)}`} mono dim />
      <Stat label="OI" value={`$${fmtNtl(openInterest * markPx)}`} mono dim />
      <Stat
        label="Funding · 1h"
        value={`${fundingPct >= 0 ? "+" : ""}${fundingPct.toFixed(4)}%`}
        mono
        cls={fundingClass}
      />
      <Stat
        label="APR (proj)"
        value={`${fundingPct * 24 * 365 >= 0 ? "+" : ""}${(fundingPct * 24 * 365).toFixed(2)}%`}
        mono
        cls={fundingClass}
      />
    </div>
  );
}

function Stat({
  label,
  value,
  cls,
  mono,
  dim,
}: {
  label: string;
  value: string;
  cls?: string;
  mono?: boolean;
  dim?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <div className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
      <div
        className={`${mono ? "font-mono" : ""} text-sm font-semibold tabular-nums ${
          cls ?? (dim ? "text-foreground/80" : "text-foreground")
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function fmtPx(n: number): string {
  if (n >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(3);
  if (n >= 0.01) return n.toFixed(4);
  return n.toFixed(6);
}
function fmtNtl(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return n.toFixed(0);
}
