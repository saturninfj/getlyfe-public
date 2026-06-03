"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  CandlestickSeries,
} from "lightweight-charts";
import { fetchCandles } from "@/lib/hl-api";

export function PriceChart({
  coin,
  targetPrice,
  priceThresholds,
  height = 320,
}: {
  coin: string;
  targetPrice?: number;
  priceThresholds?: number[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height,
      layout: {
        background: { color: "transparent" },
        textColor: "#888",
      },
      grid: {
        vertLines: { color: "#1f2937" },
        horzLines: { color: "#1f2937" },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: "#1f2937" },
      timeScale: { borderColor: "#1f2937", timeVisible: true },
    });
    chartRef.current = chart;
    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#10b981",
      downColor: "#f43f5e",
      wickUpColor: "#10b981",
      wickDownColor: "#f43f5e",
      borderVisible: false,
    });
    seriesRef.current = series;

    if (targetPrice) {
      series.createPriceLine({
        price: targetPrice,
        color: "#fbbf24",
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "target",
      });
    }

    if (priceThresholds && priceThresholds.length > 0) {
      priceThresholds.forEach((p, i) => {
        series.createPriceLine({
          price: p,
          color: "#fbbf24",
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: `T${i + 1}`,
        });
      });
    }

    const onResize = () => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: containerRef.current.clientWidth,
        });
      }
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.remove();
    };
  }, [targetPrice, priceThresholds, height]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const candles = await fetchCandles(coin, "5m");
        if (!alive || !seriesRef.current) return;
        const data = candles.map((c) => ({
          time: Math.floor(c.t / 1000) as unknown as number,
          open: Number(c.o),
          high: Number(c.h),
          low: Number(c.l),
          close: Number(c.c),
        }));
        seriesRef.current.setData(
          data as Parameters<typeof seriesRef.current.setData>[0]
        );
      } catch {}
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [coin]);

  return (
    <div
      ref={containerRef}
      className="w-full rounded-lg border border-border/40 bg-card/30 p-2"
    />
  );
}
