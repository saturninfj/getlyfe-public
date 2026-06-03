"use client";

import { useEffect, useRef } from "react";
import {
  createChart,
  CrosshairMode,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
} from "lightweight-charts";
import { fetchCandles } from "@/lib/hl-api";

// Polymarket-style probability line chart: plots outcome YES price ¢ over time.
// Single line, no candles, no underlying asset noise.
export function ProbabilityChart({
  coin,
  side = "YES",
  height = 140,
}: {
  coin: string;
  side?: "YES" | "NO";
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  const color = side === "YES" ? "#00ffa3" : "#ff3b3b";

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      width: containerRef.current.clientWidth,
      height,
      layout: {
        background: { color: "transparent" },
        textColor: "#666",
        fontSize: 9,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "rgba(255,255,255,0.04)" },
      },
      crosshair: { mode: CrosshairMode.Magnet },
      rightPriceScale: {
        borderVisible: false,
        scaleMargins: { top: 0.12, bottom: 0.08 },
      },
      leftPriceScale: { visible: false },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
      },
    });
    chartRef.current = chart;
    const series = chart.addSeries(LineSeries, {
      color,
      lineWidth: 2,
      priceFormat: {
        type: "custom",
        formatter: (p: number) => `${Math.round(p * 100)}¢`,
        minMove: 0.01,
      },
      lastValueVisible: true,
      priceLineVisible: false,
    });
    seriesRef.current = series;

    const onResize = () => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.remove();
    };
  }, [color, height]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const candles = await fetchCandles(coin, "5m");
        if (!alive || !seriesRef.current) return;
        const data = candles
          .map((c) => ({
            time: Math.floor(c.t / 1000) as unknown as number,
            value: Number(c.c),
          }))
          .filter((d) => Number.isFinite(d.value));
        seriesRef.current.setData(
          data as Parameters<typeof seriesRef.current.setData>[0]
        );
        chartRef.current?.timeScale().fitContent();
      } catch {}
    }
    load();
    const t = setInterval(load, 15_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [coin]);

  return <div ref={containerRef} className="w-full" />;
}
