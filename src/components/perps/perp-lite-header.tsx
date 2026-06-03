import { AssetLogo } from "@/components/asset-logo";
import { PerpBackButton } from "@/components/perps/back-button";

/** Phantom-style header for Lite mode perp detail.
 *  Compact: back button + symbol pill + big price + 24h change pill. */
export function PerpLiteHeader({
  symbol,
  category,
  markPx,
  prevDayPx,
  isBuilder = false,
}: {
  symbol: string;
  category: string;
  markPx: number;
  prevDayPx: number;
  isBuilder?: boolean;
}) {
  const change = prevDayPx > 0 ? (markPx - prevDayPx) / prevDayPx : 0;
  const changeUsd = markPx - prevDayPx;
  const positive = change >= 0;

  return (
    <div className="flex flex-col gap-2 pt-1">
      <div className="flex items-center gap-2">
        <PerpBackButton />
        <AssetLogo ticker={symbol} isBuilder={isBuilder} size={20} />
        <span className="text-sm font-semibold">{symbol}</span>
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {category} · Perp
        </span>
      </div>
      <div className="space-y-1">
        <div className="text-3xl font-bold tabular-nums tracking-tight">
          ${fmtPx(markPx)}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-sm font-mono ${positive ? "text-[var(--mint)]" : "text-[var(--crimson)]"}`}
          >
            {positive ? "+" : ""}${Math.abs(changeUsd).toFixed(2)}
          </span>
          <span
            className={`text-xs font-semibold font-mono px-2 py-0.5 rounded-md ${
              positive
                ? "text-[var(--mint)] bg-[var(--mint)]/10"
                : "text-[var(--crimson)] bg-[var(--crimson)]/10"
            }`}
          >
            {positive ? "+" : ""}{(change * 100).toFixed(2)}%
          </span>
        </div>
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
