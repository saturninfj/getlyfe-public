/**
 * Referral program — KV-backed.
 *
 *   Schema:
 *   - getlyfe:ref:handle:<lowerHandle> → owner address (uniqueness lookup)
 *   - getlyfe:ref:user:<address>       → JSON { handle, createdAt }
 *   - getlyfe:ref:by:<referee>         → referrer address (which referrer owns this referee)
 *   - getlyfe:ref:earn:<referrer>      → cumulative earned USDC (INCRBYFLOAT)
 *   - getlyfe:ref:claimed:<referrer>   → cumulative claimed USDC (INCRBYFLOAT)
 *
 * 10% of each referee's builder fee is credited to the referrer.
 */

const URL_BASE = (
  process.env.KV_REST_API_URL ??
  process.env.UPSTASH_REDIS_REST_URL ??
  ""
).replace(/\/$/, "");
const TOKEN =
  process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN ?? "";
const ENABLED = !!(URL_BASE && TOKEN);

const HANDLE_REGEX = /^[a-z0-9_-]{3,20}$/i;
export const REFERRAL_EARN_PCT = 0.10; // 10% of builder fee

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

export type ReferralUser = {
  handle: string;
  createdAt: number;
};

export function isValidHandle(h: string): boolean {
  return typeof h === "string" && HANDLE_REGEX.test(h);
}

export async function isHandleAvailable(handle: string): Promise<boolean> {
  if (!ENABLED) return false;
  const lower = handle.toLowerCase();
  const owner = await call(["GET", `getlyfe:ref:handle:${lower}`]);
  return owner === null;
}

export async function getReferralUser(
  address: string
): Promise<ReferralUser | null> {
  if (!ENABLED) return null;
  const raw = (await call(["GET", `getlyfe:ref:user:${address.toLowerCase()}`])) as
    | string
    | null;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ReferralUser;
  } catch {
    return null;
  }
}

/** Create handle for address. Fails if address already has one or handle taken. */
export async function generateReferralCode(
  address: string,
  handle: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!ENABLED) return { ok: false, error: "Referral storage disabled" };
  if (!isValidHandle(handle))
    return { ok: false, error: "Handle must be 3–20 chars, alphanumeric / - / _" };

  const addr = address.toLowerCase();
  const lower = handle.toLowerCase();

  const existing = await getReferralUser(addr);
  if (existing) return { ok: false, error: "You already have a referral code" };
  if (!(await isHandleAvailable(lower)))
    return { ok: false, error: "Handle is taken" };

  // Optimistic SETNX-style: claim handle first, then user record.
  // Upstash REST SET with NX flag returns "OK" only when the key didn't exist.
  const claim = await call([
    "SET",
    `getlyfe:ref:handle:${lower}`,
    addr,
    "NX",
  ]);
  if (claim !== "OK") return { ok: false, error: "Handle is taken" };

  const user: ReferralUser = { handle: lower, createdAt: Date.now() };
  await call(["SET", `getlyfe:ref:user:${addr}`, JSON.stringify(user)]);
  return { ok: true };
}

/** Resolve a referral handle to the referrer's address, if it exists. */
export async function resolveHandle(handle: string): Promise<string | null> {
  if (!ENABLED) return null;
  const lower = handle.toLowerCase();
  const owner = (await call(["GET", `getlyfe:ref:handle:${lower}`])) as
    | string
    | null;
  return owner;
}

/** Persist that a referee was brought in by referrer. Idempotent — first
 *  referrer wins; subsequent attempts are no-ops. */
export async function setReferrerOf(
  referee: string,
  referrer: string
): Promise<{ ok: boolean }> {
  if (!ENABLED) return { ok: false };
  const refLower = referee.toLowerCase();
  const ownerLower = referrer.toLowerCase();
  if (refLower === ownerLower) return { ok: false };
  const res = await call([
    "SET",
    `getlyfe:ref:by:${refLower}`,
    ownerLower,
    "NX",
  ]);
  return { ok: res === "OK" };
}

export async function getReferrerOf(referee: string): Promise<string | null> {
  if (!ENABLED) return null;
  return ((await call([
    "GET",
    `getlyfe:ref:by:${referee.toLowerCase()}`,
  ])) as string | null);
}

/** Credit referrer with `amount` USDC. Called from order route as fire-and-
 *  forget on each successful trade. */
export async function creditReferralEarning(
  referrer: string,
  amount: number
): Promise<void> {
  if (!ENABLED || !Number.isFinite(amount) || amount <= 0) return;
  await call([
    "INCRBYFLOAT",
    `getlyfe:ref:earn:${referrer.toLowerCase()}`,
    amount.toFixed(6),
  ]);
}

export async function getReferralEarnings(
  address: string
): Promise<{ earned: number; claimed: number; available: number }> {
  if (!ENABLED) return { earned: 0, claimed: 0, available: 0 };
  const [earned, claimed] = await Promise.all([
    call(["GET", `getlyfe:ref:earn:${address.toLowerCase()}`]),
    call(["GET", `getlyfe:ref:claimed:${address.toLowerCase()}`]),
  ]);
  const e = Number(earned ?? 0) || 0;
  const c = Number(claimed ?? 0) || 0;
  return { earned: e, claimed: c, available: Math.max(0, e - c) };
}
