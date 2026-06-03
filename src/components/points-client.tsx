"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";

type Resp = {
  address: string;
  summary: { notional: number; count: number; firstFillTime: number | null };
  points: {
    basePoints: number;
    multipliedPoints: number;
    multiplier: number;
    tier: "OG" | "Standard";
    notional: number;
    firstFillTime: number | null;
  };
  formatted: { base: string; total: string };
};

export function PointsClient() {
  const { address, isConnected } = useAccount();
  const [data, setData] = useState<Resp | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!address) {
      setData(null);
      return;
    }
    let alive = true;
    setLoading(true);
    fetch(`/api/points?address=${address}`)
      .then((r) => r.json())
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [address]);

  return (
    <section className="term-card rounded-lg p-6 md:p-8 space-y-5">
      <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)] text-center">
        Your points · live
      </div>

      {!isConnected ? (
        <div className="text-center space-y-3 py-6">
          <p className="text-sm text-muted-foreground">
            Connect your wallet to see your projected $GETLYFE points.
          </p>
          <div className="flex justify-center">
            <ConnectButton showBalance={false} chainStatus="none" />
          </div>
        </div>
      ) : loading ? (
        <div className="text-center text-muted-foreground text-sm py-6">
          Calculating from your HL trade history…
        </div>
      ) : !data ? (
        <div className="text-center text-muted-foreground text-sm py-6">
          No data yet. Make your first trade to start earning.
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-5">
          <Stat
            label="Total points"
            value={data.formatted.total}
            sub={`${data.points.tier} tier · ${data.points.multiplier}× multiplier`}
            highlight
          />
          <Stat
            label="Notional traded"
            value={`$${Math.round(data.points.notional).toLocaleString()}`}
            sub={`${data.summary.count} fills`}
          />
          <Stat
            label="First trade"
            value={
              data.points.firstFillTime
                ? new Date(data.points.firstFillTime).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })
                : "—"
            }
            sub={tierProgressLabel(data.points.firstFillTime)}
          />
        </div>
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
}) {
  return (
    <div className="text-center space-y-1">
      <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
        {label}
      </div>
      <div
        className={`font-mono tabular-nums ${
          highlight ? "text-3xl md:text-4xl mint-text font-semibold" : "text-2xl text-foreground"
        }`}
      >
        {value}
      </div>
      {sub && (
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          {sub}
        </div>
      )}
    </div>
  );
}

function tierProgressLabel(firstFillTime: number | null): string {
  if (firstFillTime === null) return "Locked in by first trade";
  const og = Date.UTC(2026, 5, 1);
  const early = Date.UTC(2026, 8, 1);
  if (firstFillTime < og) return "Locked OG ✓";
  if (firstFillTime < early) return "Locked Early";
  return "Standard tier";
}
