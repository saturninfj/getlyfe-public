/**
 * Sentry event sanitizer — strips secrets + PII before events flush.
 * Used by sentry.{client,server,edge}.config.ts via `beforeSend`.
 *
 * Threat model: an unhandled error or stack frame could carry the user's
 * agent privateKey, PIN, EIP-712 signature, Authorization header, etc.
 * Anything Sentry uploads is retained per their plan; we'd rather lose
 * debug detail than leak credentials.
 */
import type { ErrorEvent, EventHint } from "@sentry/nextjs";

const REDACTED = "[REDACTED]";

/** Field names anywhere in the object tree that always get redacted. */
const SENSITIVE_KEYS = new Set([
  "privatekey",
  "private_key",
  "pin",
  "secret",
  "password",
  "passphrase",
  "signature",
  "seed",
  "mnemonic",
  "apikey",
  "api_key",
  "token",
  "cookie",
  "authorization",
  "auth",
  "x-api-key",
  "set-cookie",
]);

/** Value-shape heuristics: looks like a hex private key (32B) or signature (65B). */
function looksLikeHexSecret(v: unknown): boolean {
  if (typeof v !== "string") return false;
  const s = v.startsWith("0x") ? v.slice(2) : v;
  return /^[0-9a-fA-F]+$/.test(s) && (s.length === 64 || s.length === 130);
}

type WalkValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | { [k: string]: WalkValue }
  | WalkValue[];

function isPlainObject(v: unknown): v is { [k: string]: WalkValue } {
  return (
    typeof v === "object" &&
    v !== null &&
    Object.getPrototypeOf(v) === Object.prototype
  );
}

/** Walk obj in-place. Redact sensitive keys + hex-secret-shaped values. */
function sanitize(obj: unknown, depth = 0): unknown {
  if (depth > 12) return REDACTED; // bound recursion
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) obj[i] = sanitize(obj[i], depth + 1);
    return obj;
  }
  if (isPlainObject(obj)) {
    for (const k of Object.keys(obj)) {
      const lower = k.toLowerCase();
      if (SENSITIVE_KEYS.has(lower)) {
        (obj as Record<string, unknown>)[k] = REDACTED;
        continue;
      }
      const v = (obj as Record<string, unknown>)[k];
      if (looksLikeHexSecret(v)) {
        (obj as Record<string, unknown>)[k] = REDACTED;
        continue;
      }
      (obj as Record<string, unknown>)[k] = sanitize(v, depth + 1);
    }
    return obj;
  }
  if (typeof obj === "string" && looksLikeHexSecret(obj)) return REDACTED;
  return obj;
}

/** Drop-in `beforeSend` for `Sentry.init({ beforeSend })`. Returns the
 *  same event reference, mutated in place. */
export function sentryBeforeSend(
  event: ErrorEvent,
  _hint?: EventHint,
): ErrorEvent | null {
  try {
    // Headers — direct strip of well-known sensitive ones.
    if (event.request?.headers) {
      const h = event.request.headers as Record<string, string>;
      for (const k of Object.keys(h)) {
        if (SENSITIVE_KEYS.has(k.toLowerCase())) h[k] = REDACTED;
      }
    }
    // Cookies field if Sentry split it out
    if (event.request?.cookies) {
      event.request.cookies = { _redacted: REDACTED };
    }
    // Body — could be a fetch POST payload with privateKey, signature, PIN
    if (event.request?.data) {
      event.request.data = sanitize(event.request.data);
    }
    // Query string can sometimes carry tokens
    if (event.request?.query_string) {
      // Cheap pass: nuke value of any `?token=` / `?pin=` / `?key=` param
      const qs = String(event.request.query_string);
      event.request.query_string = qs.replace(
        /([?&](?:token|pin|key|signature)=)[^&]+/gi,
        "$1" + REDACTED,
      );
    }
    // Custom contexts + extras
    if (event.contexts) sanitize(event.contexts as Record<string, WalkValue>);
    if (event.extra) sanitize(event.extra as Record<string, WalkValue>);
    if (event.tags) sanitize(event.tags as Record<string, WalkValue>);

    // Breadcrumbs — fetch/xhr crumbs include URL + sometimes data
    if (event.breadcrumbs) {
      for (const crumb of event.breadcrumbs) {
        if (crumb.data) crumb.data = sanitize(crumb.data) as typeof crumb.data;
      }
    }

    // Exception messages — strip hex secrets embedded in error strings
    if (event.exception?.values) {
      for (const ex of event.exception.values) {
        if (typeof ex.value === "string") {
          ex.value = ex.value.replace(
            /\b(?:0x)?[0-9a-fA-F]{64,130}\b/g,
            REDACTED,
          );
        }
      }
    }
    if (typeof event.message === "string") {
      event.message = event.message.replace(
        /\b(?:0x)?[0-9a-fA-F]{64,130}\b/g,
        REDACTED,
      );
    }
  } catch {
    // If sanitizer crashes, drop the event entirely rather than leak.
    return null;
  }
  return event;
}
