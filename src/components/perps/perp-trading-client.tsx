"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PerpHeader } from "@/components/perps/perp-header";
import { PerpChart } from "@/components/perps/perp-chart";
import { PerpOrderbook } from "@/components/perps/perp-orderbook";
import { PerpTradePro } from "@/components/perps/perp-trade-pro";
import { PerpLiteHeader } from "@/components/perps/perp-lite-header";
import { useLivePerpPrice } from "@/components/perps/use-live-perp-price";
import { PositionsPanel } from "@/components/positions-panel";
import { useTheme } from "@/components/theme-provider";
import { BookOpen, PanelRightClose } from "lucide-react";

const OB_LS_KEY = "getlyfe.pro.orderbook";

export function PerpTradingClient(props: {
  fullName: string;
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
  // Mode is global — set via the toggle in the site header.
  const { mode } = useTheme();

  // SSR seeds markPx/prevDayPx once; without this they freeze while the
  // TradingView chart (separate live feed) moves. Poll to keep them live.
  const { markPx, prevDayPx } = useLivePerpPrice(
    props.fullName,
    props.markPx,
    props.prevDayPx,
  );

  // Orderbook collapse state, persisted across visits. SSR-safe default
  // (open) — hydration syncs from localStorage on first effect run.
  const [orderbookOpen, setOrderbookOpen] = useState<boolean>(true);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setOrderbookOpen(window.localStorage.getItem(OB_LS_KEY) !== "closed");
  }, []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(OB_LS_KEY, orderbookOpen ? "open" : "closed");
  }, [orderbookOpen]);

  if (mode === "pro") {
    return (
      <div className="space-y-3">
        <PerpHeader {...props} markPx={markPx} prevDayPx={prevDayPx} />
        <div
          className={`grid gap-3 ${
            orderbookOpen
              ? "lg:grid-cols-[minmax(0,1fr)_320px_300px]"
              : "lg:grid-cols-[minmax(0,1fr)_300px]"
          }`}
        >
          <div className="min-w-0 term-card rounded-md p-3 relative">
            <PerpChart coin={props.fullName} height={460} />
            {/* Orderbook toggle — pinned to chart card top-right so it sits
                visually adjacent to the column it controls. */}
            <button
              type="button"
              onClick={() => setOrderbookOpen((v) => !v)}
              className="hidden lg:inline-flex absolute top-2 right-2 z-10 items-center gap-1.5 rounded-md border border-border bg-[var(--card)]/90 backdrop-blur px-2 py-1 text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground hover:border-[var(--mint)]/40 transition"
              title={orderbookOpen ? "Hide orderbook" : "Show orderbook"}
            >
              {orderbookOpen ? (
                <>
                  <PanelRightClose className="size-3" />
                  Hide book
                </>
              ) : (
                <>
                  <BookOpen className="size-3" />
                  Show book
                </>
              )}
            </button>
          </div>
          {/* Orderbook is desktop-only. On mobile it's too narrow to be useful
              + would push the order panel below the fold. Toggle only renders
              at lg+. */}
          {orderbookOpen && (
            <div className="hidden lg:block lg:h-[510px] order-3 lg:order-2">
              <PerpOrderbook coin={props.fullName} markPx={markPx} />
            </div>
          )}
          <div className="order-2 lg:order-3">
            <PerpTradePro
              fullName={props.fullName}
              symbol={props.symbol}
              isBuilder={props.isBuilder}
              maxLeverage={props.maxLeverage}
              markPx={markPx}
            />
          </div>
        </div>
        <PositionsPanel defaultTab="perp" />
      </div>
    );
  }

  // Lite: phantom-style mobile shell — header + chart + big Long/Short CTAs.
  // No inline trade panel; Long/Short open a dedicated entry screen.
  // Bottom padding reserves space for the sticky Long/Short bar + the tab bar.
  const sym = encodeURIComponent(props.fullName);
  return (
    <div className="space-y-3 pb-36">
      <PerpLiteHeader
        symbol={props.symbol}
        category={props.category}
        markPx={markPx}
        prevDayPx={prevDayPx}
        isBuilder={props.isBuilder}
      />
      <div className="term-card rounded-2xl p-3">
        <PerpChart coin={props.fullName} height={340} />
      </div>
      <PositionsPanel defaultTab="perp" />

      {/* Sticky Long/Short bar — sits ABOVE the BottomTabBar (56px) when present.
          iOS Safari mis-composites backdrop-filter over CSS-var backgrounds,
          producing a see-through effect even when --background is solid. Use
          literal hex + drop backdrop-filter entirely. */}
      <div
        className="fixed inset-x-0 z-30 pointer-events-none"
        style={{
          bottom: "calc(56px + env(safe-area-inset-bottom))",
        }}
      >
        <div
          className="border-t border-border px-4 py-3 pointer-events-auto"
          style={{ background: "#0a0a0a", opacity: 1 }}
        >
        <div className="mx-auto max-w-[420px] grid grid-cols-2 gap-2">
          <Link
            href={`/perps/${sym}/long`}
            className="h-12 rounded-2xl flex items-center justify-center text-sm font-semibold tracking-tight transition-transform active:scale-[0.98]"
            style={{ background: "#00ffa3", color: "#050505", opacity: 1 }}
          >
            Long
          </Link>
          <Link
            href={`/perps/${sym}/short`}
            className="h-12 rounded-2xl flex items-center justify-center text-sm font-semibold tracking-tight text-white transition-transform active:scale-[0.98]"
            style={{ background: "#ff3b3b", opacity: 1 }}
          >
            Short
          </Link>
        </div>
        </div>
      </div>
    </div>
  );
}

