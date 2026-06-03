"use client";

import { useState } from "react";
import { useHlAgent } from "@/lib/use-hl-agent";
import {
  promptSetupPin,
  useAgentPin,
} from "@/components/agent-pin-context";
import { getAgent, rotateAgentPin } from "@/lib/hl-agent";

/** Settings card for the PIN encryption layer. Shows lock state + lets the
 *  user lock immediately or rotate the PIN. Hidden until an agent exists. */
export function AgentPinSettings() {
  const { address, agent } = useHlAgent();
  const pinCtx = useAgentPin();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!address || !agent) return null;
  const meta = getAgent(address as string);
  if (!meta) return null;
  const isV2 = meta.encrypted;
  const isLegacy = !isV2;

  async function encryptNow() {
    if (!address) return;
    setBusy(true);
    setMsg(null);
    try {
      const pin = await promptSetupPin(pinCtx, "migrate");
      pinCtx.__cachePin(pin);
      setMsg("Agent key encrypted ✓");
    } catch {
      setMsg("Cancelled");
    } finally {
      setBusy(false);
    }
  }

  async function changePin() {
    if (!address) return;
    setBusy(true);
    setMsg(null);
    try {
      const currentPin = await new Promise<string | null>((resolve, reject) => {
        pinCtx.__setActiveRequest({ mode: "unlock", resolve, reject });
      });
      if (!currentPin) {
        setMsg("Cancelled");
        return;
      }
      const newPin = await promptSetupPin(pinCtx, "setup");
      await rotateAgentPin(address as string, currentPin, newPin);
      pinCtx.__cachePin(newPin);
      setMsg("PIN changed ✓");
    } catch (e) {
      setMsg(`Failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="term-card rounded-md p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">Agent encryption</h3>
        <span
          className={`text-[10px] uppercase tracking-[0.15em] font-mono px-2 py-0.5 rounded-full border ${
            isV2
              ? "text-[var(--mint)] border-[var(--mint)]/40 bg-[var(--mint)]/10"
              : "text-[var(--crimson)] border-[var(--crimson)]/40 bg-[var(--crimson)]/10"
          }`}
        >
          {isV2 ? "Encrypted" : "Plaintext"}
        </span>
      </div>

      {isLegacy ? (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your trading agent key is stored in plaintext localStorage. Set a
            6-digit PIN to encrypt it at rest. You&apos;ll enter the PIN once
            per session to unlock.
          </p>
          <button
            onClick={encryptNow}
            disabled={busy}
            className="btn-mint inline-flex items-center rounded-md px-4 py-2 text-xs uppercase tracking-[0.15em] disabled:opacity-50"
          >
            {busy ? "Working…" : "Encrypt now"}
          </button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-muted-foreground">Session lock</span>
            <span className="font-mono">
              {pinCtx.isUnlocked ? "Unlocked" : "Locked"}
            </span>
          </div>
          <div className="flex gap-2 flex-wrap pt-1">
            <button
              onClick={() => pinCtx.lockNow()}
              disabled={!pinCtx.isUnlocked || busy}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-[var(--muted)] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] hover:border-[var(--mint)]/40 disabled:opacity-40"
            >
              Lock now
            </button>
            <button
              onClick={changePin}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-[var(--muted)] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] hover:border-[var(--mint)]/40 disabled:opacity-40"
            >
              Change PIN
            </button>
          </div>
        </>
      )}

      {msg && <div className="text-[11px] text-muted-foreground">{msg}</div>}
    </div>
  );
}
