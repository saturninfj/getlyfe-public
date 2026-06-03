// Encrypted key storage in localStorage using WebCrypto AES-GCM + PBKDF2.
// User picks a password; key is derived per session into memory.
// We DO NOT persist the password; user re-enters on each app load.

const STORAGE_KEY = "getlyfe.apiKey.v1";
const SESSION_KEY = "getlyfe.unlocked.v1"; // sessionStorage — the decrypted JSON
const SALT_BYTES = 16;
const IV_BYTES = 12;
const PBKDF2_ITERS = 250_000;

export type ApiCredentials = {
  // EVM private key for the agent wallet user generated on Hyperliquid.
  // Format: 0x-prefixed 64-hex chars.
  privateKey: string;
  // The main account address the agent acts on behalf of (0x…).
  accountAddress: string;
};

type EncryptedBlob = {
  v: 1;
  salt: string; // base64
  iv: string; // base64
  ct: string; // base64 (ciphertext + auth tag)
};

function b64encode(buf: ArrayBuffer | Uint8Array): string {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s);
}

function b64decode(s: string): Uint8Array {
  const raw = atob(s);
  const u8 = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) u8[i] = raw.charCodeAt(i);
  return u8;
}

async function deriveKey(
  password: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as unknown as BufferSource,
      iterations: PBKDF2_ITERS,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function saveApiKey(
  creds: ApiCredentials,
  password: string
): Promise<void> {
  if (typeof window === "undefined") throw new Error("client only");
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt);
  const enc = new TextEncoder();
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    enc.encode(JSON.stringify(creds))
  );
  const blob: EncryptedBlob = {
    v: 1,
    salt: b64encode(salt),
    iv: b64encode(iv),
    ct: b64encode(ct),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(blob));
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(creds));
}

export async function unlockApiKey(password: string): Promise<ApiCredentials> {
  if (typeof window === "undefined") throw new Error("client only");
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) throw new Error("no key stored");
  const blob = JSON.parse(raw) as EncryptedBlob;
  if (blob.v !== 1) throw new Error("unsupported blob version");
  const salt = b64decode(blob.salt);
  const iv = b64decode(blob.iv);
  const ct = b64decode(blob.ct);
  const key = await deriveKey(password, salt);
  let pt: ArrayBuffer;
  try {
    pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource },
      key,
      ct as unknown as BufferSource
    );
  } catch {
    throw new Error("wrong password");
  }
  const dec = new TextDecoder();
  const creds = JSON.parse(dec.decode(pt)) as ApiCredentials;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(creds));
  return creds;
}

export function getUnlockedKey(): ApiCredentials | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ApiCredentials;
  } catch {
    return null;
  }
}

export function hasApiKey(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) !== null;
}

export function isUnlocked(): boolean {
  return getUnlockedKey() !== null;
}

export function clearApiKey(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export function lockApiKey(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(SESSION_KEY);
}
