/**
 * Shared rate limiter backed by Upstash (same KV cluster as trade-log).
 *
 * Returns null on every limiter when KV creds aren't configured — fail
 * open in local dev, fail closed only when explicitly toggled off.
 *
 * Use:
 *   const { ok, retryAfter } = await limit("perp-order", req, accountAddress);
 *   if (!ok) return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(retryAfter) } });
 */

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const URL_BASE =
  process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL ?? "";
const TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const ENABLED = !!(URL_BASE && TOKEN);

let redis: Redis | null = null;
function getRedis(): Redis | null {
  if (!ENABLED) return null;
  if (!redis) {
    redis = new Redis({ url: URL_BASE, token: TOKEN });
  }
  return redis;
}

type Bucket = {
  // Per-IP and per-identity (address/email/etc) buckets — same shape.
  perIp: { tokens: number; windowMs: number };
  perId: { tokens: number; windowMs: number };
};

/**
 * Bucket presets. Tune as we observe traffic.
 *   tokens = burst capacity, windowMs = refill window.
 */
const BUCKETS: Record<string, Bucket> = {
  // Trade endpoints — protect from abuse, expensive HL calls.
  "perp-order": {
    perIp: { tokens: 30, windowMs: 60_000 },
    perId: { tokens: 30, windowMs: 60_000 },
  },
  "outcome-order": {
    perIp: { tokens: 30, windowMs: 60_000 },
    perId: { tokens: 30, windowMs: 60_000 },
  },
  "cancel-orders": {
    perIp: { tokens: 30, windowMs: 60_000 },
    perId: { tokens: 30, windowMs: 60_000 },
  },
  // Referral — cheap but want to prevent code-squatting spam.
  "referral-generate": {
    perIp: { tokens: 5, windowMs: 60_000 },
    perId: { tokens: 5, windowMs: 60_000 },
  },
  "referral-attribute": {
    perIp: { tokens: 10, windowMs: 60_000 },
    perId: { tokens: 5, windowMs: 60_000 },
  },
  // Public leaderboard — expensive HL fan-out, cache 60s upstream.
  leaderboard: {
    perIp: { tokens: 30, windowMs: 60_000 },
    perId: { tokens: 30, windowMs: 60_000 },
  },
  // Admin login — brute force protection, intentionally tight.
  "admin-login": {
    perIp: { tokens: 5, windowMs: 5 * 60_000 },
    perId: { tokens: 5, windowMs: 5 * 60_000 },
  },
};

const limiters = new Map<string, Ratelimit>();

function limiter(bucket: string, scope: "ip" | "id"): Ratelimit | null {
  const r = getRedis();
  if (!r) return null;
  const cfg = BUCKETS[bucket];
  if (!cfg) return null;
  const sub = scope === "ip" ? cfg.perIp : cfg.perId;
  const key = `${bucket}:${scope}`;
  let l = limiters.get(key);
  if (!l) {
    l = new Ratelimit({
      redis: r,
      // Token-bucket-style — burst of `tokens` per `windowMs`.
      limiter: Ratelimit.slidingWindow(sub.tokens, `${sub.windowMs} ms`),
      analytics: false,
      prefix: `ratelimit:${key}`,
    });
    limiters.set(key, l);
  }
  return l;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real;
  return "unknown";
}

export async function limit(
  bucket: string,
  req: Request,
  identity?: string | null
): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  const ip = clientIp(req);
  const ipLimiter = limiter(bucket, "ip");
  const idLimiter = identity ? limiter(bucket, "id") : null;

  if (ipLimiter) {
    const res = await ipLimiter.limit(ip);
    if (!res.success) {
      const retryAfter = Math.max(1, Math.ceil((res.reset - Date.now()) / 1000));
      return { ok: false, retryAfter };
    }
  }
  if (idLimiter && identity) {
    const res = await idLimiter.limit(identity.toLowerCase());
    if (!res.success) {
      const retryAfter = Math.max(1, Math.ceil((res.reset - Date.now()) / 1000));
      return { ok: false, retryAfter };
    }
  }
  return { ok: true };
}

import { NextResponse } from "next/server";
export function tooMany(retryAfter: number) {
  return NextResponse.json(
    { error: "Too many requests" },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}
