"use client";

import { useEffect, useRef } from "react";
import { useSignTypedData } from "wagmi";
import {
  useHlAgent,
  useBuilderFee,
  useUserAbstraction,
  useUserDexAbstraction,
} from "@/lib/use-hl-agent";
import { needsMigration } from "@/lib/hl-agent";
import { promptSetupPin, useAgentPin } from "@/components/agent-pin-context";

const ENABLED = process.env.NEXT_PUBLIC_AUTO_SIGN_ENABLED === "true";
const REFERRAL_STORAGE_KEY = "getlyfe.referredBy";

// Match the EIP-712 schema in /api/referral/attribute/route.ts.
const ATTRIBUTE_DOMAIN = {
  name: "GetlyfeReferral",
  version: "1",
} as const;
const ATTRIBUTE_TYPES = {
  Attribute: [
    { name: "handle", type: "string" },
    { name: "address", type: "address" },
    { name: "nonce", type: "uint64" },
  ],
} as const;

/** Persist a referral handle from the current URL to localStorage so the
 *  attribution still fires after the user logs in (and after page reloads).
 *
 *  Two param names are accepted because the codebase grew them separately:
 *   - `?ref=<handle>` — the canonical referral param (used by direct
 *     referral links + the og:image card watermark).
 *   - `?handle=<handle>` — added later when share/p PnL cards started
 *     embedding the sharer's referral handle as `handle` in the share
 *     URL itself (so /api/share/pnl could stamp it onto the image).
 *
 *  Before this both-param fix: clicks on P&L share links never attributed
 *  to the sharer because captureReferralFromUrl only read `?ref` and the
 *  share URL only carried `?handle` (Gin 2026-05-26). */
function captureReferralFromUrl() {
  if (typeof window === "undefined") return;
  try {
    const params = new URL(window.location.href).searchParams;
    const handle = params.get("ref") || params.get("handle");
    if (handle && /^[a-z0-9_-]{3,20}$/i.test(handle)) {
      const existing = localStorage.getItem(REFERRAL_STORAGE_KEY);
      // First captured handle wins — never overwrite.
      if (!existing) localStorage.setItem(REFERRAL_STORAGE_KEY, handle);
    }
  } catch {}
}

/** Auto-trigger HL agent approval + builder-fee authorization + Unified
 *  Account opt-in the moment a user connects. Eliminates every manual
 *  setup click — one batched sequence on first login.
 *
 *  Safety:
 *  - Behind NEXT_PUBLIC_AUTO_SIGN_ENABLED flag — kill-switch via Vercel env.
 *  - Tracks attempted addresses per-session so a user rejecting once doesn't
 *    cause an infinite popup loop on every state change.
 *  - Try-catch around each sign — silent fail falls back to the lazy-on-trade
 *    flow, so a rejected popup never breaks future trades.
 *  - 800ms delay after connect lets hook state settle before triggering. */
export function AutoSign() {
  const { isConnected, address, agent, approve } = useHlAgent();
  const { approved: feeApproved, approveFee } = useBuilderFee();
  const { isUnified, mode: abstractionMode, setAbstraction } = useUserAbstraction();
  const { enabled: dexAbstractionEnabled, setDexAbstraction } =
    useUserDexAbstraction();
  const { signTypedDataAsync } = useSignTypedData();
  const pinCtx = useAgentPin();
  const attemptedRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef(false);
  const refAttemptedRef = useRef<Set<string>>(new Set());
  const migratedRef = useRef<Set<string>>(new Set());

  // Drive the v1 → v2 migration. Existing users with plaintext agent get
  // prompted to set a PIN exactly once per address; success encrypts the
  // existing agent key in place + removes the v1 record.
  useEffect(() => {
    if (!isConnected || !address) return;
    const key = (address as string).toLowerCase();
    if (migratedRef.current.has(key)) return;
    if (!needsMigration(key)) return;
    migratedRef.current.add(key);
    (async () => {
      try {
        const pin = await promptSetupPin(pinCtx, "migrate");
        pinCtx.__cachePin(pin);
      } catch {
        // User cancelled — they can re-trigger via Settings later. Don't
        // block trades; v1 plaintext path still works as fallback.
      }
    })();
  }, [isConnected, address, pinCtx]);

  // Capture ?ref=<handle> from URL into localStorage on mount.
  useEffect(() => {
    captureReferralFromUrl();
  }, []);

  // Attribute referral once we have an address — requires a signed EIP-712
  // message from the referee main wallet so /api/referral/attribute can
  // verify the address actually consents.
  //
  // Dedupe is PERMANENT per address (Gin 2026-05-26: the 5-min cooldown
  // was a partial fix — popup re-fired every time the cooldown expired
  // because the URL kept `?handle=` even after a successful attribute,
  // and captureReferralFromUrl re-saved the handle on every mount). The
  // correct behavior: once a referrer is attached to this address on
  // the server (or once we know we already tried + succeeded), never
  // prompt for that address again.
  //
  // We probe /api/referral/me once on connect to detect server-side
  // attribution that pre-dates this device (e.g. user signed up on
  // phone, now opens app on laptop). Then write a permanent local flag
  // so subsequent mounts skip the prompt without even hitting the
  // server.
  useEffect(() => {
    if (!isConnected || !address) return;
    const addrLower = address.toLowerCase();
    const attributedKey = `getlyfe.referralAttributed:${addrLower}`;
    // `resolved` = "we've already tried OR succeeded for this address —
    // never ask again, even if the user dismissed the popup without
    // explicit reject." Without this, dismissing the wallet modal (close
    // without tapping Reject) hangs the signTypedDataAsync promise
    // forever, neither the try nor the catch path runs, the handle stays
    // in localStorage, the 5-min attemptedAt cooldown eventually
    // expires, and the popup fires again. Gin 2026-05-26 saw exactly
    // this loop.
    const resolvedKey = `getlyfe.referralResolved:${addrLower}`;

    // Fast path — either we've already attributed (success) OR the user
    // already had one attempt for this address (dismissed/rejected).
    // Either way, never prompt again. Clear any re-captured handle so
    // future captures don't queue another attempt.
    if (
      localStorage.getItem(attributedKey) === "1" ||
      localStorage.getItem(resolvedKey) === "1"
    ) {
      localStorage.removeItem(REFERRAL_STORAGE_KEY);
      return;
    }

    const handle = localStorage.getItem(REFERRAL_STORAGE_KEY);

    (async () => {
      // Server probe — has this address ALREADY been attributed via a
      // previous device / earlier session? `/api/referral/me` returns
      // `referrer` when set. If yes: mark permanently and bail out
      // before any signature prompt.
      try {
        const probe = await fetch(
          `/api/referral/me?address=${encodeURIComponent(addrLower)}`,
          { cache: "no-store" },
        );
        if (probe.ok) {
          const data = (await probe.json()) as { referrer?: string | null };
          if (data.referrer) {
            localStorage.setItem(attributedKey, "1");
            localStorage.setItem(resolvedKey, "1");
            localStorage.removeItem(REFERRAL_STORAGE_KEY);
            return;
          }
        }
      } catch {
        // Network blip — don't trip a popup over it; fall through. The
        // resolved guard below still prevents subsequent loops.
      }

      // No pending handle to attribute. Nothing to do.
      if (!handle) return;

      // CRITICAL: mark resolved + clear handle BEFORE awaiting the sign.
      // If the wallet modal hangs (user closes without responding), the
      // promise never resolves — but the resolved flag is already set,
      // so the next mount short-circuits at the fast path above and no
      // second popup ever appears. One signature opportunity per
      // address, period.
      localStorage.setItem(resolvedKey, "1");
      localStorage.removeItem(REFERRAL_STORAGE_KEY);

      try {
        const nonce = Date.now();
        const signature = await signTypedDataAsync({
          domain: ATTRIBUTE_DOMAIN,
          types: ATTRIBUTE_TYPES,
          primaryType: "Attribute",
          message: {
            handle,
            address: address as `0x${string}`,
            nonce: BigInt(nonce),
          },
        });
        const r = await fetch("/api/referral/attribute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address, handle, nonce, signature }),
        });
        if (r.ok) {
          localStorage.setItem(attributedKey, "1");
        }
      } catch {
        // Reject or sig failure — resolved flag stays so we don't
        // re-prompt. If the user later wants to retry, they can clear
        // localStorage manually (or we can ship a settings toggle).
      }
    })();
  }, [isConnected, address, signTypedDataAsync]);

  useEffect(() => {
    if (!ENABLED) return;
    if (!isConnected || !address) return;
    if (inFlightRef.current) return;

    const key = address.toLowerCase();
    if (attemptedRef.current.has(key)) return;

    // Nothing to do — all four already done.
    if (
      agent?.approved &&
      feeApproved &&
      isUnified &&
      dexAbstractionEnabled === true
    ) {
      return;
    }

    inFlightRef.current = true;
    const t = setTimeout(async () => {
      attemptedRef.current.add(key);
      try {
        // Detect agent-mismatch ("agent not authorized for accountAddress").
        // Happens when local agent in localStorage differs from what HL has
        // registered for the user (Privy session refresh, multi-device, clear
        // browser data, etc). If detected, calling approve() with the
        // existing local agent re-registers it at HL — no need to wipe +
        // regenerate locally.
        if (agent?.approved && agent.address) {
          try {
            const r = await fetch("https://api.hyperliquid.xyz/info", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                type: "extraAgents",
                user: (address as string).toLowerCase(),
              }),
            });
            const agents = (await r.json()) as Array<{
              address: string;
              validUntil?: number;
            }>;
            const localAgent = agent.address.toLowerCase();
            const now = Date.now();
            const isRegistered =
              Array.isArray(agents) &&
              agents.some(
                (a) =>
                  a.address?.toLowerCase() === localAgent &&
                  (a.validUntil ?? 0) > now,
              );
            if (!isRegistered) {
              // Local agent exists locally but HL doesn't know it. Re-approve
              // (idempotent — same address, fresh signature). Main wallet popup.
              await approve();
            }
          } catch {
            // HL info call failed — skip mismatch check, lazy-trigger will
            // catch this if it persists.
          }
        }
        // Critical signs first — these are required for any trade and must
        // not be blocked by the abstractionMode HL query which may be slow
        // or fail on flaky networks.
        if (!agent?.approved) {
          await approve();
        }
        if (!feeApproved) {
          await approveFee();
        }
        // Unified Account opt-in only if we know the current mode AND it's
        // not already unified. If HL info query hadn't returned yet, skip;
        // user can re-trigger on next visit / next trade.
        if (abstractionMode !== null && !isUnified) {
          await setAbstraction("unifiedAccount");
        }
        // HIP-3 DEX abstraction — auto-routes native HL collateral into
        // xyz / vntl / etc when trading HIP-3 perps. Without this, a fresh
        // user gets "Insufficient margin" on xyz:CBRS / xyz:HOOD even
        // though their native HL accountValue is plenty.
        if (dexAbstractionEnabled === false) {
          await setDexAbstraction(true);
        }
      } catch {
        // Silent — lazy-trigger at trade time will retry. Don't break UX.
      } finally {
        inFlightRef.current = false;
      }
    }, 800);

    return () => {
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isConnected,
    address,
    agent?.approved,
    feeApproved,
    isUnified,
    abstractionMode,
    dexAbstractionEnabled,
  ]);

  return null;
}
