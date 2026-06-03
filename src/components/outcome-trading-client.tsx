"use client";

import Link from "next/link";
import { Orderbook } from "@/components/orderbook";
import { PriceChart } from "@/components/price-chart";
import { ProbabilityChart } from "@/components/probability-chart";
import { OutcomeLitePanel } from "@/components/outcome-lite-panel";
import { outcomeCoin } from "@/lib/hl-api";
import { TradePanel } from "@/components/trade-panel";
import { PositionsPanel } from "@/components/positions-panel";
import { Badge } from "@/components/ui/badge";
import { fmtMoney, fmtCountdown } from "@/lib/format";
import { useTheme } from "@/components/theme-provider";
import { AssetLogo } from "@/components/asset-logo";

export function OutcomeTradingClient(props: {
  outcome: number;
  yesCoin: string;
  noCoin: string;
  // Display labels for the two HL sides (from outcome.sideSpecs). For
  // typical binary markets these are "Yes" / "No"; some outcomes carry
  // custom side names — e.g. UCL Winner outcome 110 ships with
  // [{name:"PSG"},{name:"Arsenal"}] so the panel should show those
  // instead of generic Yes/No.
  yesLabel?: string;
  noLabel?: string;
  title: string;
  underlying?: string;
  period?: string;
  expiryDate?: Date;
  targetPrice?: number;
  priceThresholds?: number[];
  classLabel?: string;
  questionId?: number;
  parentName?: string;
  bucketLabel?: string;
}) {
  // Single source of truth — global theme mode (set via the toggle in the
  // site header). Lite simplifies, Pro shows full trading layout.
  const { mode } = useTheme();

  return (
    <div className="space-y-3">
      {/* Breadcrumb back to parent question (if part of multi-outcome) */}
      {props.questionId !== undefined && props.parentName && (
        <Link
          href={`/markets/q/${props.questionId}`}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.15em] text-muted-foreground hover:text-[var(--mint)] transition-colors"
        >
          ← {props.parentName}
        </Link>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          {props.underlying && (
            <AssetLogo ticker={props.underlying} size={40} className="shrink-0 mt-0.5" />
          )}
          <div className="space-y-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap text-[10px] uppercase tracking-[0.2em]">
            {props.underlying && (
              <Badge variant="outline" className="text-[10px]">{props.underlying}</Badge>
            )}
            {props.period && <Badge variant="outline" className="text-[10px]">{props.period}</Badge>}
            {props.bucketLabel && (
              <Badge className="bg-[var(--mint)]/15 text-[var(--mint)] border-[var(--mint)]/40 text-[10px] font-semibold">
                {props.bucketLabel}
              </Badge>
            )}
            <Badge className="bg-[var(--mint)]/20 text-[var(--mint)] border-[var(--mint)]/30 text-[10px] font-mono">
              settles {fmtCountdown(props.expiryDate)}
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-semibold leading-tight">
            {props.title}
          </h1>
          <p className="text-xs text-muted-foreground">
            Settles {props.expiryDate ? props.expiryDate.toUTCString().replace("GMT", "UTC") : "—"}
            {props.targetPrice && props.underlying ? (
              <>
                {" · "}
                <strong className="text-foreground/80">{props.underlying}</strong> mark price · target{" "}
                <strong className="text-[var(--mint)]">{fmtMoney(props.targetPrice)}</strong>
              </>
            ) : null}
          </p>
          </div>
        </div>
      </div>

      {mode === "pro" ? (
        <>
          {/* 3-column body — chart | orderbooks (YES+NO stacked) | trade panel */}
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px_320px]">
            <div className="min-w-0 term-card rounded-md p-3">
              <PriceChart
                coin={props.underlying ?? "BTC"}
                targetPrice={props.targetPrice}
                priceThresholds={props.priceThresholds}
              />
            </div>
            <div className="space-y-3">
              <Orderbook coin={props.yesCoin} side="YES" />
              <Orderbook coin={props.noCoin} side="NO" />
            </div>
            <div>
              <TradePanel
                outcome={props.outcome}
                yesCoin={props.yesCoin}
                noCoin={props.noCoin}
                yesLabel={props.yesLabel}
                noLabel={props.noLabel}
              />
            </div>
          </div>
        </>
      ) : (
        // Lite — Polymarket layout: YES/NO tiles on top, probability line below
        <div className="max-w-2xl mx-auto w-full space-y-4">
          <OutcomeLitePanel
            outcome={props.outcome}
            yesCoin={props.yesCoin}
            noCoin={props.noCoin}
            yesLabel={props.yesLabel}
            noLabel={props.noLabel}
          />
          <div className="term-card rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                YES probability · 24h
              </div>
              {props.underlying && (
                <div className="text-[10px] font-mono text-muted-foreground/70">
                  {props.underlying}
                  {props.targetPrice && (
                    <> · target <span className="text-[var(--mint)]">${props.targetPrice.toLocaleString()}</span></>
                  )}
                </div>
              )}
            </div>
            <ProbabilityChart
              coin={outcomeCoin(props.outcome, "YES")}
              side="YES"
              height={140}
            />
          </div>
        </div>
      )}

      {/* Positions panel — both modes, shows perp + outcomes + history */}
      <PositionsPanel defaultTab="outcomes" />

      {/* Metadata footer + back-to-predictions strip removed 2026-05-25:
          the strip rendered below the close-position SELL button in Pro
          mode and, when the iOS keyboard opened, overlapped the CTA so it
          couldn't be tapped. The Outcome ID / YES / NO codes were debug
          info nobody needed; "back to predictions" lives in the header
          breadcrumb already (top-left). */}
    </div>
  );
}

