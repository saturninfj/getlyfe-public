"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount, useSignTypedData } from "wagmi";
import {
  type AgentMeta,
  buildApproveAgentAction,
  createEncryptedAgent,
  getAgent,
  markAgentApproved,
  clearAgent,
} from "@/lib/hl-agent";
import { promptSetupPin, useAgentPin } from "@/components/agent-pin-context";

// Back-compat alias for callers still importing `Agent` from this hook.
type Agent = AgentMeta;

// HL identity = EOA address (where signatures are recovered via ecrecover).
// Smart wallet (when present) is exposed for tx execution / receive only.
//
// Why: HL's approveAgent and other user-signed actions use ecrecover on the
// signature to determine the user. Smart wallet signatures (EIP-1271) are not
// auto-verified by HL for action signing — HL assumes user = EOA. So HL
// identity must be the EOA, not the smart wallet.

function useHlIdentity() {
  const { address: eoaAddress, isConnected, status } = useAccount();
  const { signTypedDataAsync } = useSignTypedData();
  // wagmi status: 'connected' | 'connecting' | 'reconnecting' | 'disconnected'.
  // On a hard refresh the connector reads its persisted session and we sit at
  // 'reconnecting' (or 'connecting') for ~0.5–2s before flipping to
  // 'connected'. Consumers that render "Connect Wallet" empty states should
  // hold off rendering during this window or the UI flashes the
  // unauthenticated state before the session restores. Gin 2026-05-27.
  const isAuthHydrating = status === "reconnecting" || status === "connecting";
  return {
    address: eoaAddress,
    isConnected,
    isAuthHydrating,
    signTypedDataAsync, // signs with EOA (HL-compatible ecrecover)
  };
}

// EIP-712 types for approveAgent (per HL spec)
const APPROVE_AGENT_TYPES = {
  "HyperliquidTransaction:ApproveAgent": [
    { name: "hyperliquidChain", type: "string" },
    { name: "agentAddress", type: "address" },
    { name: "agentName", type: "string" },
    { name: "nonce", type: "uint64" },
  ],
} as const;

// EIP-712 types for approveBuilderFee (per HL spec)
const APPROVE_BUILDER_FEE_TYPES = {
  "HyperliquidTransaction:ApproveBuilderFee": [
    { name: "hyperliquidChain", type: "string" },
    { name: "maxFeeRate", type: "string" },
    { name: "builder", type: "address" },
    { name: "nonce", type: "uint64" },
  ],
} as const;

const DOMAIN = {
  name: "HyperliquidSignTransaction",
  version: "1",
  chainId: 42161, // Arbitrum
  verifyingContract: "0x0000000000000000000000000000000000000000",
} as const;

export function useHlAgent() {
  const { address, isConnected, isAuthHydrating, signTypedDataAsync } = useHlIdentity();
  const pinCtx = useAgentPin();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load agent from storage when wallet changes
  useEffect(() => {
    if (!address) {
      setAgent(null);
      return;
    }
    setAgent(getAgent(address));
  }, [address]);

  const approve = useCallback(async () => {
    if (!address) {
      setError("Connect wallet first");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // Get existing agent metadata — if absent, drive a PIN setup so we can
      // generate an encrypted v2 record straight away (no plaintext landing
      // in localStorage at all).
      let a = getAgent(address);
      if (!a) {
        const pin = await promptSetupPin(pinCtx, "setup");
        a = await createEncryptedAgent(address, pin);
        pinCtx.__cachePin(pin);
        setAgent(a);
      }

      // Build approveAgent action + ask main wallet to sign EIP-712
      const action = buildApproveAgentAction(a.address);
      const signature = await signTypedDataAsync({
        domain: DOMAIN,
        types: APPROVE_AGENT_TYPES,
        primaryType: "HyperliquidTransaction:ApproveAgent",
        message: {
          hyperliquidChain: action.hyperliquidChain,
          agentAddress: action.agentAddress as `0x${string}`,
          agentName: action.agentName,
          nonce: BigInt(action.nonce),
        },
      });

      // Parse signature into r/s/v components
      const sig = signature.startsWith("0x") ? signature.slice(2) : signature;
      const r = "0x" + sig.slice(0, 64);
      const s = "0x" + sig.slice(64, 128);
      const v = parseInt(sig.slice(128, 130), 16);

      // POST to backend proxy that forwards to HL /exchange
      const resp = await fetch("/api/approve-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          signature: { r, s, v },
          mainAddress: address,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || data.error) {
        throw new Error(data.error || "approveAgent failed");
      }

      // Flip the approved flag on the existing v2 record (no re-encrypt).
      markAgentApproved(address, a.address);
      const approved: Agent = { ...a, approved: true, approvedAt: Date.now() };
      setAgent(approved);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [address, signTypedDataAsync]);

  const reset = useCallback(() => {
    if (!address) return;
    clearAgent(address);
    setAgent(null);
  }, [address]);

  return {
    address,
    isConnected,
    isAuthHydrating,
    agent,
    busy,
    error,
    approve,
    reset,
    needsApproval: isConnected && (!agent || !agent.approved),
    ready: isConnected && agent?.approved,
  };
}

// ----- Builder fee approval -----

const BUILDER_ADDRESS_CLIENT =
  (process.env.NEXT_PUBLIC_BUILDER_ADDRESS as `0x${string}` | undefined) || "";
// When no builder address is configured (or builder wallet not eligible),
// disable client-side fee approval — server-side will also omit the builder
// param so HL never sees a fee request.
const BUILDER_FEE_ENABLED = !!BUILDER_ADDRESS_CLIENT;
const BUILDER_FEE_TENTHS_BPS = 50; // 0.05%
const REQUEST_MAX_FEE_RATE = "0.05%"; // request a buffer; user can revoke

export function useBuilderFee() {
  const { address, isConnected, signTypedDataAsync } = useHlIdentity();
  const [maxFeeBps, setMaxFeeBps] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const builder = BUILDER_ADDRESS_CLIENT.toLowerCase() as `0x${string}`;

  // Poll current max fee rate
  useEffect(() => {
    if (!address || !BUILDER_FEE_ENABLED) {
      setMaxFeeBps(null);
      return;
    }
    let alive = true;
    async function load() {
      try {
        const r = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "maxBuilderFee",
            user: (address as string).toLowerCase(),
            builder,
          }),
        });
        const data = await r.json();
        if (!alive) return;
        // Response is a number (tenths of basis points). 0 = not approved.
        setMaxFeeBps(typeof data === "number" ? data : 0);
      } catch {
        if (alive) setMaxFeeBps(0);
      }
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address, builder]);

  const approveFee = useCallback(async () => {
    if (!address) {
      setError("Connect wallet first");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const nonce = Date.now();
      const action = {
        type: "approveBuilderFee" as const,
        hyperliquidChain: "Mainnet",
        signatureChainId: "0xa4b1",
        maxFeeRate: REQUEST_MAX_FEE_RATE,
        builder,
        nonce,
      };
      const signature = await signTypedDataAsync({
        domain: DOMAIN,
        types: APPROVE_BUILDER_FEE_TYPES,
        primaryType: "HyperliquidTransaction:ApproveBuilderFee",
        message: {
          hyperliquidChain: action.hyperliquidChain,
          maxFeeRate: action.maxFeeRate,
          builder,
          nonce: BigInt(nonce),
        },
      });
      const sig = signature.startsWith("0x") ? signature.slice(2) : signature;
      const r = "0x" + sig.slice(0, 64);
      const s = "0x" + sig.slice(64, 128);
      const v = parseInt(sig.slice(128, 130), 16);
      const resp = await fetch("/api/approve-builder-fee", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          signature: { r, s, v },
        }),
      });
      const data = await resp.json();
      if (!resp.ok || data.error) throw new Error(data.error || "approveBuilderFee failed");
      // Optimistically set
      setMaxFeeBps(BUILDER_FEE_TENTHS_BPS * 5); // we requested 0.05%, in tenths of bps = 50
    } catch (e) {
      setError((e as Error).message);
      throw e; // re-throw so callers know approval failed
    } finally {
      setBusy(false);
    }
  }, [address, builder, signTypedDataAsync]);

  const required = BUILDER_FEE_TENTHS_BPS;
  // When builder fee is disabled, treat as approved — order API will also
  // skip attaching the builder param so HL doesn't reject.
  const approved = !BUILDER_FEE_ENABLED || (maxFeeBps !== null && maxFeeBps >= required);

  return {
    isConnected,
    maxFeeBps,
    requiredBps: required,
    approved,
    busy,
    error,
    approveFee,
    builder,
  };
}

// ----- Unified Account abstraction (Spot + Perp pooled in one balance) -----

const USER_SET_ABSTRACTION_TYPES = {
  "HyperliquidTransaction:UserSetAbstraction": [
    { name: "hyperliquidChain", type: "string" },
    { name: "user", type: "address" },
    { name: "abstraction", type: "string" },
    { name: "nonce", type: "uint64" },
  ],
} as const;

type AbstractionMode = "default" | "dexAbstraction" | "unifiedAccount" | "portfolioMargin" | "disabled";

/** Onboard a user into Hyperliquid's Unified Account mode so Spot USDC
 *  automatically collateralizes Perp positions — no manual Spot→Perp
 *  transfers, single seamless balance. */
export function useUserAbstraction() {
  const { address, isConnected, signTypedDataAsync } = useHlIdentity();
  const [mode, setModeState] = useState<AbstractionMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Poll current abstraction mode
  useEffect(() => {
    if (!address) {
      setModeState(null);
      return;
    }
    let alive = true;
    async function load() {
      try {
        const r = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "userAbstraction",
            user: (address as string).toLowerCase(),
          }),
        });
        const data = await r.json();
        if (!alive) return;
        // HL returns string like "default", "unifiedAccount", etc.
        if (typeof data === "string") setModeState(data as AbstractionMode);
      } catch {}
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  const setAbstraction = useCallback(
    async (target: AbstractionMode = "unifiedAccount") => {
      if (!address) {
        setError("Connect wallet first");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const nonce = Date.now();
        const action = {
          type: "userSetAbstraction" as const,
          hyperliquidChain: "Mainnet" as const,
          signatureChainId: "0xa4b1" as const,
          user: (address as string).toLowerCase() as `0x${string}`,
          abstraction: target,
          nonce,
        };
        const signature = await signTypedDataAsync({
          domain: DOMAIN,
          types: USER_SET_ABSTRACTION_TYPES,
          primaryType: "HyperliquidTransaction:UserSetAbstraction",
          message: {
            hyperliquidChain: action.hyperliquidChain,
            user: action.user,
            abstraction: action.abstraction,
            nonce: BigInt(nonce),
          },
        });
        const sig = signature.startsWith("0x") ? signature.slice(2) : signature;
        const r = "0x" + sig.slice(0, 64);
        const s = "0x" + sig.slice(64, 128);
        const v = parseInt(sig.slice(128, 130), 16);
        const resp = await fetch("/api/set-abstraction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, signature: { r, s, v } }),
        });
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || "userSetAbstraction failed");
        setModeState(target);
      } catch (e) {
        setError((e as Error).message);
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [address, signTypedDataAsync]
  );

  // Already on Unified if HL reports it as the active mode.
  const isUnified = mode === "unifiedAccount";

  return {
    isConnected,
    mode,
    isUnified,
    busy,
    error,
    setAbstraction,
  };
}

// ----- HIP-3 DEX abstraction (auto-route native HL collateral to xyz/etc) -----

const USER_DEX_ABSTRACTION_TYPES = {
  "HyperliquidTransaction:UserDexAbstraction": [
    { name: "hyperliquidChain", type: "string" },
    { name: "user", type: "address" },
    { name: "enabled", type: "bool" },
    { name: "nonce", type: "uint64" },
  ],
} as const;

/** HL HIP-3 dexes (xyz stocks, vntl, hyna, etc) maintain SEPARATE USDC
 *  subaccounts from native HL. Without DEX abstraction, a user with funds
 *  in native HL trying to trade `xyz:CBRS` gets "insufficient margin"
 *  even though their native HL accountValue is plenty. Enabling
 *  abstraction tells HL to auto-route collateral from native HL into the
 *  HIP-3 dex on-demand. One sign, once. */
export function useUserDexAbstraction() {
  const { address, isConnected, signTypedDataAsync } = useHlIdentity();
  const [enabled, setEnabledState] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) {
      setEnabledState(null);
      return;
    }
    let alive = true;
    async function load() {
      try {
        const r = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "userDexAbstraction",
            user: (address as string).toLowerCase(),
          }),
        });
        const data = await r.json();
        if (!alive) return;
        // HL returns boolean | null. null/false → disabled.
        setEnabledState(data === true);
      } catch {}
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  const setDexAbstraction = useCallback(
    async (target: boolean) => {
      if (!address) {
        setError("Connect wallet first");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const nonce = Date.now();
        const action = {
          type: "userDexAbstraction" as const,
          hyperliquidChain: "Mainnet" as const,
          signatureChainId: "0xa4b1" as const,
          user: (address as string).toLowerCase() as `0x${string}`,
          enabled: target,
          nonce,
        };
        const signature = await signTypedDataAsync({
          domain: DOMAIN,
          types: USER_DEX_ABSTRACTION_TYPES,
          primaryType: "HyperliquidTransaction:UserDexAbstraction",
          message: {
            hyperliquidChain: action.hyperliquidChain,
            user: action.user,
            enabled: action.enabled,
            nonce: BigInt(nonce),
          },
        });
        const sig = signature.startsWith("0x") ? signature.slice(2) : signature;
        const r = "0x" + sig.slice(0, 64);
        const s = "0x" + sig.slice(64, 128);
        const v = parseInt(sig.slice(128, 130), 16);
        const resp = await fetch("/api/set-dex-abstraction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, signature: { r, s, v } }),
        });
        const data = await resp.json();
        if (!resp.ok || data.error) {
          throw new Error(data.error || "userDexAbstraction failed");
        }
        setEnabledState(target);
      } catch (e) {
        setError((e as Error).message);
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [address, signTypedDataAsync],
  );

  return {
    isConnected,
    enabled,
    busy,
    error,
    setDexAbstraction,
  };
}
