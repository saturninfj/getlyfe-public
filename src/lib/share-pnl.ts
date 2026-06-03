"use client";

import { useEffect, useState } from "react";

/**
 * Shared helper for building share URLs across all entry points.
 * Single source of truth for query-param shape — keeps server OG image,
 * /share/p page, and frontend share buttons in lock-step.
 */

export type SharePayload = {
  pnl: number; // signed USD
  pct: number; // signed percentage
  asset: string; // e.g. "BTC", "xyz:NVDA", "+780"
  side?: string; // "LONG" | "SHORT" | "YES" | "NO"
  lev?: number; // perp leverage int
  entry?: number;
  exit?: number;
  durationMs?: number;
  handle?: string | null; // referral handle
  ctx?: "trade" | "rank" | "lifetime";
  live?: boolean; // true = position still open (UNREALIZED), false = closed
  // Rank-card specific fields (only used when ctx === "rank")
  rank?: number;       // leaderboard rank position (1, 2, 3 …)
  trades?: number;     // total trade count
  vol?: number;        // total volume in USD
  isOg?: boolean;      // OG trader badge
};

function siteOrigin(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return process.env.NEXT_PUBLIC_SITE_URL || "https://getlyfe.xyz";
}

/** Pulls the connected wallet's referral handle (if set) once, so share
 *  cards can embed it as @handle + ref URL. Returns null until loaded /
 *  if user has no code. */
export function useReferralHandle(address: string | undefined | null): string | null {
  const [handle, setHandle] = useState<string | null>(null);
  useEffect(() => {
    if (!address) {
      setHandle(null);
      return;
    }
    let alive = true;
    (async () => {
      try {
        const r = await fetch(`/api/referral/me?address=${address.toLowerCase()}`, {
          cache: "no-store",
        });
        if (!r.ok) return;
        const data = (await r.json()) as { user?: { handle: string } };
        if (alive && data.user?.handle) setHandle(data.user.handle);
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [address]);
  return handle;
}

/** Like useReferralHandle, but auto-ensures a handle exists: if the
 *  wallet has no ref code yet, derives one from the address suffix and
 *  registers it server-side. Used by the Share modal so every share has
 *  a trackable ref URL without the user opting in manually. */
export function useEnsuredReferralHandle(
  address: string | undefined | null,
): string | null {
  const [handle, setHandle] = useState<string | null>(null);
  useEffect(() => {
    if (!address) {
      setHandle(null);
      return;
    }
    let alive = true;
    (async () => {
      try {
        // POST /api/referral/ensure is idempotent — returns existing
        // handle if one exists, else creates one from address suffix.
        const r = await fetch(`/api/referral/ensure`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address: address.toLowerCase() }),
        });
        if (!r.ok) return;
        const data = (await r.json()) as { ok?: boolean; handle?: string };
        if (alive && data.ok && data.handle) setHandle(data.handle);
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [address]);
  return handle;
}

export function buildShareUrl(p: SharePayload): string {
  const q = new URLSearchParams();
  q.set("pnl", p.pnl.toFixed(2));
  q.set("pct", p.pct.toFixed(2));
  q.set("asset", p.asset);
  if (p.side) q.set("side", p.side);
  if (p.lev != null) q.set("lev", String(p.lev));
  if (p.entry != null) q.set("entry", String(p.entry));
  if (p.exit != null) q.set("exit", String(p.exit));
  if (p.durationMs != null) q.set("dur", String(p.durationMs));
  if (p.handle) q.set("handle", p.handle);
  if (p.ctx) q.set("ctx", p.ctx);
  if (p.live) q.set("live", "1");
  // Rank-card extras
  if (p.rank != null) q.set("rank", String(p.rank));
  if (p.trades != null) q.set("trades", String(p.trades));
  if (p.vol != null) q.set("vol", String(p.vol));
  if (p.isOg) q.set("og", "1");
  // Cache-buster: makes every share URL unique so social platforms
  // (Twitter especially) can never serve a stale "no preview" cache
  // from a URL that was crawled before robots / OG were correct.
  // Granular to the minute — same position re-shared within 60s
  // de-dupes; otherwise always a fresh crawl.
  q.set("t", Math.floor(Date.now() / 60000).toString(36));
  return `${siteOrigin()}/share/p?${q.toString()}`;
}
