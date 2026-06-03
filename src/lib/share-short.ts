/**
 * Share-URL shortener — KV-backed.
 *
 *   Schema:
 *   - getlyfe:share:short:<code>   → long URL string (TTL 90 days)
 *   - getlyfe:share:rev:<urlHash>  → existing short code (so same URL = same code)
 *
 * Generates 8-char base62 codes. Pure server-side helpers; the
 * /api/share/short POST endpoint is the public surface.
 */

const URL_BASE = (
  process.env.KV_REST_API_URL ??
  process.env.UPSTASH_REDIS_REST_URL ??
  ""
).replace(/\/$/, "");
const TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const ENABLED = !!(URL_BASE && TOKEN);

// 90 days. Long enough that any social post stays live; short enough
// that abandoned/stale codes get GC'd automatically.
const TTL_SECONDS = 60 * 60 * 24 * 90;

async function call(command: (string | number)[]): Promise<unknown | null> {
  if (!ENABLED) return null;
  try {
    const r = await fetch(URL_BASE, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(command),
    });
    if (!r.ok) return null;
    const d = (await r.json()) as { result?: unknown };
    return d.result ?? null;
  } catch {
    return null;
  }
}

const ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"; // omits 0,O,I,l,1 ambiguity

async function hashUrl(url: string): Promise<string> {
  const enc = new TextEncoder().encode(url);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  // First 12 base16 chars are plenty for de-duping
  return Array.from(new Uint8Array(buf))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomCode(len = 8): string {
  // Deterministic-looking but uses crypto for entropy.
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => ALPHABET[b % ALPHABET.length])
    .join("");
}

/**
 * Create (or return existing) short code for a long URL.
 * Returns the 8-char code, e.g. "Hx9Kp2qZ".
 */
export async function shortenUrl(longUrl: string): Promise<string | null> {
  if (!ENABLED) return null;
  const hash = await hashUrl(longUrl);
  // Re-use existing code for same URL
  const existing = (await call(["GET", `getlyfe:share:rev:${hash}`])) as
    | string
    | null;
  if (typeof existing === "string" && existing) return existing;

  // Otherwise create a new code (collision retry up to 5x)
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const claim = await call([
      "SET",
      `getlyfe:share:short:${code}`,
      longUrl,
      "NX",
      "EX",
      TTL_SECONDS,
    ]);
    if (claim === "OK") {
      // Reverse index for de-dupe
      await call([
        "SET",
        `getlyfe:share:rev:${hash}`,
        code,
        "EX",
        TTL_SECONDS,
      ]);
      return code;
    }
  }
  return null;
}

/** Resolve a short code back to its long URL. */
export async function resolveShortCode(code: string): Promise<string | null> {
  if (!ENABLED) return null;
  const v = (await call(["GET", `getlyfe:share:short:${code}`])) as
    | string
    | null;
  return typeof v === "string" && v ? v : null;
}
