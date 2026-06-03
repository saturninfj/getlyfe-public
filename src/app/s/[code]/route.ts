import { NextResponse } from "next/server";
import { resolveShortCode } from "@/lib/share-short";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /s/<code>  — 302 redirect to the cached long URL.
 *
 * Social crawlers (Twitter/X, WhatsApp, Discord, etc.) follow the
 * redirect and read OG meta from the destination /share/p page, so
 * link previews still work even with the short URL.
 *
 * If the code is unknown (expired or invalid), redirect to home so
 * the user still lands somewhere useful instead of seeing a 404.
 *
 * `&login=1` is appended to the destination so AutoLogin
 * (src/components/auto-login.tsx) auto-opens the Privy modal on
 * landing. Every short-URL click is by definition an external
 * visitor — sharers visit the canonical /share/p URL directly,
 * social-link clickers all flow through here — so the signup CTA
 * is the right default. Already-authenticated visitors get a no-op:
 * AutoLogin checks the Privy session before firing.
 *
 * Bot user agents (Twitterbot, facebookexternalhit, WhatsApp, etc.)
 * skip the param injection so they don't see ?login=1 in the og:url
 * meta of the destination page; that's purely a user-facing concern.
 * Crawlers still get the OG metadata from the canonical URL.
 */
const BOT_UA_RE = /\b(twitterbot|facebookexternalhit|whatsapp|discordbot|telegrambot|slackbot|linkedinbot|bot|crawler|spider)\b/i;

export async function GET(
  req: Request,
  ctx: { params: Promise<{ code: string }> },
) {
  const { code } = await ctx.params;
  const long = await resolveShortCode(code);
  if (!long) {
    return NextResponse.redirect(new URL("/", req.url), 302);
  }
  const ua = req.headers.get("user-agent") ?? "";
  if (BOT_UA_RE.test(ua)) {
    return NextResponse.redirect(long, 302);
  }
  const sep = long.includes("?") ? "&" : "?";
  const withLogin = long.includes("login=1") ? long : `${long}${sep}login=1`;
  return NextResponse.redirect(withLogin, 302);
}
