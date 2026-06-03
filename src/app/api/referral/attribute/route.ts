import { NextResponse } from "next/server";
import { verifyTypedData } from "viem";
import { resolveHandle, setReferrerOf } from "@/lib/referral";
import { limit, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";

// Record referrer attribution. Called once when a new visitor connects with
// `?ref=<handle>` in the URL. First-write-wins; can't be changed later.
//
// Attribution must be signed by the referee's own wallet — otherwise anyone
// could call this endpoint with a victim's address and a malicious handle to
// hijack future referral earnings.

export const ATTRIBUTE_DOMAIN = {
  name: "GetlyfeReferral",
  version: "1",
} as const;

export const ATTRIBUTE_TYPES = {
  Attribute: [
    { name: "handle", type: "string" },
    { name: "address", type: "address" },
    { name: "nonce", type: "uint64" },
  ],
} as const;

// 10 minute window from when the message is signed.
const SIGNATURE_MAX_AGE_MS = 10 * 60 * 1000;

export async function POST(req: Request) {
  let body: {
    address?: string;
    handle?: string;
    nonce?: number;
    signature?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const address = (body.address || "").toLowerCase() as `0x${string}`;
  const handle = (body.handle || "").trim().toLowerCase();
  const nonce = Number(body.nonce);
  const signature = body.signature as `0x${string}` | undefined;
  if (!/^0x[a-f0-9]{40}$/.test(address)) {
    return NextResponse.json({ error: "invalid address" }, { status: 400 });
  }
  if (!handle) {
    return NextResponse.json({ error: "missing handle" }, { status: 400 });
  }
  if (!Number.isFinite(nonce) || nonce <= 0) {
    return NextResponse.json({ error: "missing nonce" }, { status: 400 });
  }
  if (!signature || !signature.startsWith("0x")) {
    return NextResponse.json({ error: "missing signature" }, { status: 400 });
  }
  if (Math.abs(Date.now() - nonce) > SIGNATURE_MAX_AGE_MS) {
    return NextResponse.json({ error: "signature expired" }, { status: 400 });
  }
  const rl = await limit("referral-attribute", req, address);
  if (!rl.ok) return tooMany(rl.retryAfter);

  let valid = false;
  try {
    valid = await verifyTypedData({
      address,
      domain: ATTRIBUTE_DOMAIN,
      types: ATTRIBUTE_TYPES,
      primaryType: "Attribute",
      message: { handle, address, nonce: BigInt(nonce) },
      signature,
    });
  } catch {
    valid = false;
  }
  if (!valid) {
    return NextResponse.json({ error: "invalid signature" }, { status: 403 });
  }

  const referrer = await resolveHandle(handle);
  if (!referrer) {
    return NextResponse.json({ error: "unknown referral code" }, { status: 404 });
  }
  if (referrer.toLowerCase() === address) {
    return NextResponse.json({ error: "cannot self-refer" }, { status: 400 });
  }

  const result = await setReferrerOf(address, referrer);
  return NextResponse.json({ ok: result.ok, referrer });
}
