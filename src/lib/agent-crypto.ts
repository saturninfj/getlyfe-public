/**
 * Web Crypto wrapper for encrypting HL trading-agent private keys at
 * rest in localStorage. PBKDF2(PIN, salt, 100k, SHA-256) → 256-bit AES
 * key, then AES-GCM encrypts the agent private key.
 *
 * Threat model + scope: this raises the bar from "any XSS or browser
 * snapshot reveals the agent key" to "attacker must also extract the
 * unlock PIN at the moment of a sign call". An active XSS is still
 * dangerous — see notes in project_getlyfe_security.md for the deeper
 * Web Crypto non-extractable path planned for v1.2.
 */

const PBKDF2_ITERATIONS = 100_000;
const KEY_LEN_BITS = 256;
const SALT_LEN_BYTES = 16;
const IV_LEN_BYTES = 12; // GCM standard

const enc = new TextEncoder();
const dec = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export type EncryptedBlob = {
  /** Base64 16-byte PBKDF2 salt. Persists per user, rotates only if PIN reset. */
  salt: string;
  /** Base64 12-byte AES-GCM IV. Fresh per encryption. */
  iv: string;
  /** Base64 AES-GCM ciphertext (includes 16-byte auth tag at end). */
  ct: string;
};

export function randomSalt(): string {
  const bytes = new Uint8Array(new ArrayBuffer(SALT_LEN_BYTES));
  crypto.getRandomValues(bytes);
  return toBase64(bytes);
}

/** Derive a 256-bit AES-GCM key from PIN + salt using PBKDF2-HMAC-SHA256. */
async function deriveKey(pin: string, saltB64: string): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(pin),
    { name: "PBKDF2" },
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: fromBase64(saltB64),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: KEY_LEN_BITS },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Encrypt plaintext under PIN. salt MUST be the same salt across re-encryptions
 *  for the same user (so we can decrypt back). Call randomSalt() once at PIN
 *  setup and reuse. */
export async function encryptWithPin(
  plaintext: string,
  pin: string,
  salt: string,
): Promise<Pick<EncryptedBlob, "iv" | "ct">> {
  const key = await deriveKey(pin, salt);
  const iv = new Uint8Array(new ArrayBuffer(IV_LEN_BYTES));
  crypto.getRandomValues(iv);
  const ctBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(plaintext),
  );
  return {
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ctBuf)),
  };
}

/** Decrypt blob. Throws if PIN is wrong (AES-GCM auth tag mismatch). */
export async function decryptWithPin(
  blob: EncryptedBlob,
  pin: string,
): Promise<string> {
  const key = await deriveKey(pin, blob.salt);
  const ptBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(blob.iv) },
    key,
    fromBase64(blob.ct),
  );
  return dec.decode(ptBuf);
}

/** Constant-time-ish PIN format check (server-side guard isn't applicable —
 *  this only runs client-side, but UI should still validate before submit). */
export function isValidPin(pin: string): boolean {
  return typeof pin === "string" && /^\d{6}$/.test(pin);
}
