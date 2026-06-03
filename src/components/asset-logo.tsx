"use client";

import { useMemo, useState } from "react";
import { getAssetLogoUrls, tickerHue } from "@/lib/asset-logo";

/** Asset logo with multi-source fallback chain → deterministic gradient avatar.
 *  - Walks candidate URLs in order (HL CDN → cryptologos.cc → logo.dev).
 *  - Once all candidates 404, renders gradient circle with ticker initial.
 *  - Designed for cards and headers (16-64px). Pass `size` in px. */
export function AssetLogo({
  ticker,
  isBuilder = false,
  size = 36,
  className = "",
}: {
  ticker: string;
  isBuilder?: boolean;
  size?: number;
  className?: string;
}) {
  const urls = useMemo(() => getAssetLogoUrls(ticker, isBuilder), [ticker, isBuilder]);
  const [idx, setIdx] = useState(0);
  const current = urls[idx];
  // For builder dex tickers (xyz:NVDA) show NVDA, not the dex prefix.
  const display = ticker.includes(":")
    ? ticker.split(":").pop() ?? ticker
    : ticker;
  const initial = display.replace(/^k/, "").slice(0, 3).toUpperCase();

  if (current) {
    return (
      <img
        src={current}
        alt={display}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setIdx((i) => i + 1)}
        className={`rounded-full bg-white object-contain ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  // Gradient avatar fallback — deterministic hue from ticker.
  const hue = tickerHue(display);
  const gradient = `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 35) % 360} 70% 42%))`;
  const fontPx = Math.max(10, Math.floor(size * 0.4));
  return (
    <span
      aria-label={display}
      className={`inline-flex items-center justify-center rounded-full text-white font-bold tracking-tight shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        background: gradient,
        fontSize: `${fontPx}px`,
        lineHeight: 1,
        letterSpacing: "-0.02em",
      }}
    >
      {initial.length > 2 ? initial.slice(0, 2) : initial}
    </span>
  );
}
