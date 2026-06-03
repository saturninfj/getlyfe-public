"use client";

import { useEffect, useRef, useState } from "react";
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
} from "lightweight-charts";
import { fetchCandles, type Candle } from "@/lib/hl-api";

const TFS: { key: "1m" | "5m" | "15m" | "1h" | "4h" | "1d"; label: string; ms: number }[] = [
  { key: "1m", label: "1m", ms: 4 * 60 * 60 * 1000 },
  { key: "5m", label: "5m", ms: 24 * 60 * 60 * 1000 },
  { key: "15m", label: "15m", ms: 3 * 24 * 60 * 60 * 1000 },
  { key: "1h", label: "1h", ms: 14 * 24 * 60 * 60 * 1000 },
  { key: "4h", label: "4h", ms: 30 * 24 * 60 * 60 * 1000 },
  { key: "1d", label: "1d", ms: 180 * 24 * 60 * 60 * 1000 },
];

function ema(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = new Array(values.length).fill(null);
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (i < period - 1) continue;
    if (prev === null) {
      let sum = 0;
      for (let j = i - period + 1; j <= i; j++) sum += values[j];
      prev = sum / period;
    } else {
      prev = v * k + prev * (1 - k);
    }
    out[i] = prev;
  }
  return out;
}

export function PerpChart({
  coin,
  targetPrice,
  height = 460,
}: {
  coin: string;
  targetPrice?: number;
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const ema20Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const ema50Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const [tf, setTf] = useState<typeof TFS[number]["key"]>("5m");
  const [showEma, setShowEma] = useState(true);

  // Init chart
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height,
      layout: { background: { color: "transparent" }, textColor: "#808080" },
      grid: {
        vertLines: { color: "rgba(38, 38, 38, 0.5)" },
        horzLines: { color: "rgba(38, 38, 38, 0.5)" },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: "#262626", scaleMargins: { top: 0.05, bottom: 0.25 } },
      timeScale: { borderColor: "#262626", timeVisible: true, secondsVisible: false },
    });
    chartRef.current = chart;

    candleRef.current = chart.addSeries(CandlestickSeries, {
      upColor: "#00ffa3",
      downColor: "#ff3b3b",
      wickUpColor: "#00ffa3",
      wickDownColor: "#ff3b3b",
      borderVisible: false,
    });

    volRef.current = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "vol",
      color: "rgba(0,255,163,0.4)",
    });
    chart.priceScale("vol").applyOptions({
      scaleMargins: { top: 0.78, bottom: 0 },
    });

    ema20Ref.current = chart.addSeries(LineSeries, {
      color: "#5cffc1",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    ema50Ref.current = chart.addSeries(LineSeries, {
      color: "#2d9cdb",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    if (targetPrice && candleRef.current) {
      candleRef.current.createPriceLine({
        price: targetPrice,
        color: "#fbbf24",
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "target",
      });
    }

    const onResize = () => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.remove();
      chartRef.current = null;
      candleRef.current = null;
      volRef.current = null;
      ema20Ref.current = null;
      ema50Ref.current = null;
    };
  }, [height, targetPrice]);

  // Load + refresh data on tf or coin change
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const tfDef = TFS.find((t) => t.key === tf)!;
        const candles = await fetchCandles(coin, tf, tfDef.ms);
        if (!alive || !candleRef.current || !volRef.current) return;
        const bars = candles.map((c: Candle) => ({
          time: Math.floor(c.t / 1000) as unknown as number,
          open: Number(c.o),
          high: Number(c.h),
          low: Number(c.l),
          close: Number(c.c),
        }));
        candleRef.current.setData(bars as Parameters<typeof candleRef.current.setData>[0]);

        const vols = candles.map((c: Candle) => {
          const close = Number(c.c);
          const open = Number(c.o);
          return {
            time: Math.floor(c.t / 1000) as unknown as number,
            value: Number(c.v),
            color: close >= open ? "rgba(0,255,163,0.35)" : "rgba(255,59,59,0.35)",
          };
        });
        volRef.current.setData(vols as Parameters<typeof volRef.current.setData>[0]);

        if (showEma && ema20Ref.current && ema50Ref.current) {
          const closes = candles.map((c) => Number(c.c));
          const e20 = ema(closes, 20);
          const e50 = ema(closes, 50);
          ema20Ref.current.setData(
            candles
              .map((c, i) => ({ time: Math.floor(c.t / 1000) as unknown as number, value: e20[i] }))
              .filter((d) => d.value !== null) as Parameters<typeof ema20Ref.current.setData>[0]
          );
          ema50Ref.current.setData(
            candles
              .map((c, i) => ({ time: Math.floor(c.t / 1000) as unknown as number, value: e50[i] }))
              .filter((d) => d.value !== null) as Parameters<typeof ema50Ref.current.setData>[0]
          );
        } else if (ema20Ref.current && ema50Ref.current) {
          ema20Ref.current.setData([]);
          ema50Ref.current.setData([]);
        }
      } catch {}
    }
    load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [coin, tf, showEma]);

  return (
    <div className="space-y-2">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-border pb-2">
        <div className="flex gap-0.5">
          {TFS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTf(t.key)}
              className={`px-2.5 py-1 rounded text-[10px] uppercase tracking-[0.15em] transition ${
                tf === t.key
                  ? "bg-[var(--mint)]/15 text-[var(--mint)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowEma((v) => !v)}
          className={`px-2.5 py-1 rounded text-[10px] uppercase tracking-[0.15em] transition ${
            showEma
              ? "bg-[var(--mint)]/15 text-[var(--mint)]"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          EMA 20·50
        </button>
      </div>
      <div ref={containerRef} className="w-full" style={{ height }} />
    </div>
  );
}
