// Hyperliquid agent wallet management.
//
// Flow:
//   1. User connects EVM wallet via RainbowKit / Privy.
//   2. We generate (or load) an agent wallet — a fresh secp256k1 keypair.
//      In v2 the private key is encrypted at rest under a user PIN (AES-GCM
//      + PBKDF2). In v1 (legacy) it was stored plaintext in localStorage.
//   3. On first use, the main wallet signs an `approveAgent` action authorizing
//      the agent to trade on its behalf.
//   4. Subsequent orders ask the user for their PIN, decrypt the agent key
//      in-memory, sign, then drop the decrypted key (held in PIN context
//      while session unlocked).

import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { keccak256, toHex } from "viem";
import {
  decryptWithPin,
  encryptWithPin,
  randomSalt,
  type EncryptedBlob,
} from "@/lib/agent-crypto";

const V1_PREFIX = "getlyfe.agent.v1.";
const V2_PREFIX = "getlyfe.agent.v2.";
const NAME = "Getlyfe";

/** Legacy plaintext shape — only read when migrating, never written. */
type LegacyAgent = {
  privateKey: `0x${string}`;
  address: `0x${string}`;
  approved: boolean;
  approvedAt?: number;
};

/** Public-facing agent metadata. NEVER carries the private key. */
export type AgentMeta = {
  address: `0x${string}`;
  approved: boolean;
  approvedAt?: number;
  /** True when the on-disk record is the v2 encrypted format. */
  encrypted: boolean;
};

/** Internal storage format for v2. */
type StoredAgentV2 = {
  address: `0x${string}`;
  approved: boolean;
  approvedAt?: number;
  enc: EncryptedBlob;
};

// Re-export under the original `Agent` name so existing callers that still
// `import { type Agent }` keep type-checking. They should migrate to
// AgentMeta + getAgentPrivateKey() — see notes below.
export type Agent = AgentMeta;

function v1Key(mainAddress: string): string {
  return V1_PREFIX + mainAddress.toLowerCase();
}
function v2Key(mainAddress: string): string {
  return V2_PREFIX + mainAddress.toLowerCase();
}

// ─── Read paths ────────────────────────────────────────────────────────

/** Returns metadata (no private key). Reads v2 first, falls back to v1 (legacy
 *  plaintext) so existing users still appear "loaded" while we migrate them. */
export function getAgent(mainAddress: string): AgentMeta | null {
  if (typeof window === "undefined") return null;
  // v2 first
  const v2raw = localStorage.getItem(v2Key(mainAddress));
  if (v2raw) {
    try {
      const a = JSON.parse(v2raw) as StoredAgentV2;
      return {
        address: a.address,
        approved: a.approved,
        approvedAt: a.approvedAt,
        encrypted: true,
      };
    } catch {}
  }
  // v1 fallback
  const v1raw = localStorage.getItem(v1Key(mainAddress));
  if (v1raw) {
    try {
      const a = JSON.parse(v1raw) as LegacyAgent;
      return {
        address: a.address,
        approved: a.approved,
        approvedAt: a.approvedAt,
        encrypted: false,
      };
    } catch {}
  }
  return null;
}

/** True when the user still has plaintext v1 storage — gate the migration
 *  modal on this. */
export function needsMigration(mainAddress: string): boolean {
  if (typeof window === "undefined") return false;
  if (localStorage.getItem(v2Key(mainAddress))) return false;
  return !!localStorage.getItem(v1Key(mainAddress));
}

/** Read the encrypted blob for v2 storage. Returns null if user is on v1. */
export function getEncryptedBlob(mainAddress: string): EncryptedBlob | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(v2Key(mainAddress));
  if (!raw) return null;
  try {
    const a = JSON.parse(raw) as StoredAgentV2;
    return a.enc;
  } catch {
    return null;
  }
}

/** Decrypts the agent private key. Throws if PIN wrong or storage missing. */
export async function getAgentPrivateKey(
  mainAddress: string,
  pin: string,
): Promise<`0x${string}`> {
  if (typeof window === "undefined") throw new Error("no window");
  const v2raw = localStorage.getItem(v2Key(mainAddress));
  if (v2raw) {
    const a = JSON.parse(v2raw) as StoredAgentV2;
    const pk = await decryptWithPin(a.enc, pin);
    return pk as `0x${string}`;
  }
  // v1 fallback — return plaintext, no PIN check. Callers should drive a
  // migration before relying on this path.
  const v1raw = localStorage.getItem(v1Key(mainAddress));
  if (v1raw) {
    const a = JSON.parse(v1raw) as LegacyAgent;
    return a.privateKey;
  }
  throw new Error("No agent stored for this address");
}

// ─── Write paths ───────────────────────────────────────────────────────

/** Generate a fresh agent + persist as v2 encrypted under PIN. */
export async function createEncryptedAgent(
  mainAddress: string,
  pin: string,
): Promise<AgentMeta> {
  const pk = generatePrivateKey();
  const account = privateKeyToAccount(pk);
  const salt = randomSalt();
  const enc = await encryptWithPin(pk, pin, salt);
  const stored: StoredAgentV2 = {
    address: account.address,
    approved: false,
    enc: { salt, ...enc },
  };
  localStorage.setItem(v2Key(mainAddress), JSON.stringify(stored));
  return {
    address: account.address,
    approved: false,
    encrypted: true,
  };
}

/** Encrypt an EXISTING v1 plaintext agent in place. Used during migration —
 *  reads v1 → encrypts with new PIN → writes v2 → removes v1. */
export async function migrateLegacyAgent(
  mainAddress: string,
  pin: string,
): Promise<AgentMeta | null> {
  if (typeof window === "undefined") return null;
  const v1raw = localStorage.getItem(v1Key(mainAddress));
  if (!v1raw) return null;
  const legacy = JSON.parse(v1raw) as LegacyAgent;
  const salt = randomSalt();
  const enc = await encryptWithPin(legacy.privateKey, pin, salt);
  const stored: StoredAgentV2 = {
    address: legacy.address,
    approved: legacy.approved,
    approvedAt: legacy.approvedAt,
    enc: { salt, ...enc },
  };
  localStorage.setItem(v2Key(mainAddress), JSON.stringify(stored));
  localStorage.removeItem(v1Key(mainAddress));
  return {
    address: legacy.address,
    approved: legacy.approved,
    approvedAt: legacy.approvedAt,
    encrypted: true,
  };
}

/** Flip the `approved` flag on the v2 record without re-encrypting. */
export function markAgentApproved(
  mainAddress: string,
  agentAddress: `0x${string}`,
): void {
  if (typeof window === "undefined") return;
  const raw = localStorage.getItem(v2Key(mainAddress));
  if (!raw) return;
  const a = JSON.parse(raw) as StoredAgentV2;
  if (a.address.toLowerCase() !== agentAddress.toLowerCase()) return;
  a.approved = true;
  a.approvedAt = Date.now();
  localStorage.setItem(v2Key(mainAddress), JSON.stringify(a));
}

/** Re-encrypt the existing agent under a new PIN (Settings → Change PIN). */
export async function rotateAgentPin(
  mainAddress: string,
  currentPin: string,
  newPin: string,
): Promise<void> {
  if (typeof window === "undefined") return;
  const raw = localStorage.getItem(v2Key(mainAddress));
  if (!raw) throw new Error("No encrypted agent to rotate");
  const a = JSON.parse(raw) as StoredAgentV2;
  const pk = await decryptWithPin(a.enc, currentPin); // throws on wrong PIN
  const newSalt = randomSalt();
  const newEnc = await encryptWithPin(pk, newPin, newSalt);
  const updated: StoredAgentV2 = {
    ...a,
    enc: { salt: newSalt, ...newEnc },
  };
  localStorage.setItem(v2Key(mainAddress), JSON.stringify(updated));
}

export function clearAgent(mainAddress: string): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(v1Key(mainAddress));
  localStorage.removeItem(v2Key(mainAddress));
}

/** Wipe every stored agent key (v1 + v2). Use on logout so the next user on
 *  the same browser doesn't inherit the previous user's HL agent. */
export function clearAllAgents(): void {
  if (typeof window === "undefined") return;
  const toRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && (k.startsWith(V1_PREFIX) || k.startsWith(V2_PREFIX))) {
      toRemove.push(k);
    }
  }
  toRemove.forEach((k) => localStorage.removeItem(k));
}

// ─── Action payloads (unchanged) ───────────────────────────────────────

export function buildApproveAgentAction(
  agentAddress: string,
  isTestnet = false,
) {
  const nonce = Date.now();
  return {
    type: "approveAgent" as const,
    hyperliquidChain: isTestnet ? "Testnet" : "Mainnet",
    signatureChainId: "0xa4b1", // Arbitrum
    agentAddress: agentAddress.toLowerCase(),
    agentName: NAME,
    nonce,
  };
}

export function agentTag(addr: string): string {
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

export function fp(addr: string): string {
  return keccak256(toHex(addr.toLowerCase())).slice(2, 10);
}
