import { NextResponse } from "next/server";
import { shortenUrl } from "@/lib/share-short";

export const runtime = "nodejs";

/**
 * POST /api/share/short
 * Body: { url: string }  — the long share URL
 * Returns: { ok: true, code: "Hx9Kp2qZ", short: "https://getlyfe.xyz/s/Hx9Kp2qZ" }
 *
 * Idempotent: same long URL → same short code (so repeated copies don't
 * pollute KV with duplicates).
 */
export async function POST(req: Request) {
  let body: { url?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const url = (body.url ?? "").trim();
  if (!url) {
    return NextResponse.json({ error: "url required" }, { status: 400 });
  }
  // Sanity: must be one of our share endpoints to avoid open redirect
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: "invalid url" }, { status: 400 });
  }
  if (!/^getlyfe\.xyz$|\.vercel\.app$|^localhost/.test(parsed.hostname)) {
    return NextResponse.json(
      { error: "url must be on getlyfe.xyz" },
      { status: 400 },
    );
  }
  if (!parsed.pathname.startsWith("/share/")) {
    return NextResponse.json(
      { error: "only /share/* URLs may be shortened" },
      { status: 400 },
    );
  }

  const code = await shortenUrl(url);
  if (!code) {
    return NextResponse.json(
      { error: "shortening failed (KV unavailable)" },
      { status: 503 },
    );
  }
  const origin = new URL(req.url).origin;
  return NextResponse.json({
    ok: true,
    code,
    short: `${origin}/s/${code}`,
  });
}
