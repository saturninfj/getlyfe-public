"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  getAgent,
  getAgentPrivateKey,
  getEncryptedBlob,
  needsMigration,
  migrateLegacyAgent,
} from "@/lib/hl-agent";
import { decryptWithPin, isValidPin } from "@/lib/agent-crypto";

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 min sticky unlock

type PinRequest = {
  mode: "unlock" | "setup" | "migrate";
  resolve: (pin: string | null) => void;
  reject: (error: Error) => void;
};

type AgentPinCtxValue = {
  /** True when the user has unlocked the agent in this session. */
  isUnlocked: boolean;
  /** ms-epoch of last user activity. Auto-lock fires after IDLE_TIMEOUT_MS. */
  lastActivityAt: number;
  /** Manually lock the agent right now (clears the cached PIN). */
  lockNow: () => void;
  /** Decrypt the agent private key for `address`. Opens the PIN modal if
   *  needed; throws if the user cancels. Bumps lastActivityAt on success. */
  getSigningKey: (address: string) => Promise<`0x${string}`>;
  /** Internal — modal subscribes to active PIN request. */
  __activeRequest: PinRequest | null;
  /** Internal — modal calls this to resolve/reject. */
  __setActiveRequest: (req: PinRequest | null) => void;
  /** Internal — cache a freshly verified PIN so subsequent signs are silent. */
  __cachePin: (pin: string) => void;
};

const Ctx = createContext<AgentPinCtxValue | null>(null);

export function AgentPinProvider({ children }: { children: React.ReactNode }) {
  const pinRef = useRef<string | null>(null);
  const [activeRequest, setActiveRequest] = useState<PinRequest | null>(null);
  const [lastActivityAt, setLastActivityAt] = useState<number>(Date.now());
  const [, force] = useState(0); // re-render when pinRef changes

  const lockNow = useCallback(() => {
    pinRef.current = null;
    force((n) => n + 1);
  }, []);

  // Auto-lock on idle. Tick every 30s checking elapsed.
  useEffect(() => {
    const tick = setInterval(() => {
      if (!pinRef.current) return;
      if (Date.now() - lastActivityAt > IDLE_TIMEOUT_MS) {
        lockNow();
      }
    }, 30_000);
    return () => clearInterval(tick);
  }, [lastActivityAt, lockNow]);

  // Bump activity timestamp on real user gestures (not on every render).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const bump = () => setLastActivityAt(Date.now());
    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    return () => {
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
    };
  }, []);

  const cachePin = useCallback((pin: string) => {
    pinRef.current = pin;
    setLastActivityAt(Date.now());
    force((n) => n + 1);
  }, []);

  const getSigningKey = useCallback(
    async (address: string): Promise<`0x${string}`> => {
      const meta = getAgent(address);
      if (!meta) throw new Error("No HL agent for this account");

      // v1 (plaintext): return the key directly + prompt migration in
      // parallel so the user encrypts before next session.
      if (!meta.encrypted) {
        const pk = await getAgentPrivateKey(address, "" /* unused */);
        return pk;
      }

      // v2 (encrypted): try cached PIN first.
      if (pinRef.current) {
        try {
          const pk = await getAgentPrivateKey(address, pinRef.current);
          setLastActivityAt(Date.now());
          return pk;
        } catch {
          // cached PIN no longer matches (e.g., user rotated) — fall through
          pinRef.current = null;
        }
      }

      // Need to prompt. Open modal in unlock mode.
      const pin = await new Promise<string | null>((resolve, reject) => {
        setActiveRequest({ mode: "unlock", resolve, reject });
      });
      if (!pin) throw new Error("PIN entry cancelled");
      const pk = await getAgentPrivateKey(address, pin);
      pinRef.current = pin;
      setLastActivityAt(Date.now());
      force((n) => n + 1);
      return pk;
    },
    [],
  );

  const value: AgentPinCtxValue = useMemo(
    () => ({
      isUnlocked: !!pinRef.current,
      lastActivityAt,
      lockNow,
      getSigningKey,
      __activeRequest: activeRequest,
      __setActiveRequest: setActiveRequest,
      __cachePin: cachePin,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lastActivityAt, lockNow, getSigningKey, activeRequest, cachePin, pinRef.current],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAgentPin(): AgentPinCtxValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAgentPin must be inside <AgentPinProvider>");
  return v;
}

/** Convenience: request a setup-or-migration prompt from a settings flow.
 *  Returns the new PIN after the user enters + confirms it. */
export async function promptSetupPin(
  ctx: AgentPinCtxValue,
  mode: "setup" | "migrate",
): Promise<string> {
  const pin = await new Promise<string | null>((resolve, reject) => {
    ctx.__setActiveRequest({ mode, resolve, reject });
  });
  if (!pin || !isValidPin(pin)) throw new Error("PIN setup cancelled");
  return pin;
}

// Re-export helpers callers might want
export { getEncryptedBlob, needsMigration, migrateLegacyAgent, decryptWithPin };
