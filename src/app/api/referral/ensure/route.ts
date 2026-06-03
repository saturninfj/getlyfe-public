import { NextResponse } from "next/server";
import {
  generateReferralCode,
  getReferralUser,
  isHandleAvailable,
} from "@/lib/referral";
import { limit, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";

/**
 * POST /api/referral/ensure
 *
 * Auto-ensures a referral handle exists for the wallet. Idempotent:
 * - If the user already has a handle, return it.
 * - If not, derive one from the address suffix (last 8 hex chars) and
 *   register it. Collides with another wallet? Retry with longer suffix.
 *
 * Used by the Share modal so every shared card carries a trackable
 * ref URL without the user having to set one manually first.
 *
 * No $10 gate here (unlike /api/referral/generate): a user reaching
 * this endpoint either already trades on get lyfe, or is about to —
 * and the generated handle is a stable address-derived slug, not a
 * vanity one, so spam value is near-zero.
 */
export async function POST(req: Request) {
  let body: { address?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const address = (body.address || "").toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(address)) {
    return NextResponse.json({ error: "invalid address" }, { status: 400 });
  }

  const rl = await limit("referral-ensure", req, address);
  if (!rl.ok) return tooMany(rl.retryAfter);

  // Already registered? Idempotent return.
  const existing = await getReferralUser(address);
  if (existing) {
    return NextResponse.json({ ok: true, handle: existing.handle, fresh: false });
  }

  // Derive candidates from address suffix, growing the suffix length on
  // collision. 8 hex chars → 10 → 12 → 14 → full 40. In practice the
  // first attempt almost always succeeds.
  const stripped = address.slice(2); // drop 0x
  const candidates = [8, 10, 12, 14, 40]
    .map((n) => stripped.slice(-n))
    .filter((h) => h.length >= 3);

  for (const cand of candidates) {
    if (!(await isHandleAvailable(cand))) continue;
    const result = await generateReferralCode(address, cand);
    if (result.ok) {
      return NextResponse.json({ ok: true, handle: cand, fresh: true });
    }
    // Race: another request just claimed it → try the next candidate.
  }

  return NextResponse.json(
    { error: "Could not pick a free handle, please try again" },
    { status: 500 },
  );
}
