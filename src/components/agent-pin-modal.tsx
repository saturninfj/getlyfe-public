"use client";

import { useCallback, useEffect, useState } from "react";
import { useAgentPin } from "@/components/agent-pin-context";
import {
  decryptWithPin,
  isValidPin,
} from "@/lib/agent-crypto";
import {
  getEncryptedBlob,
  migrateLegacyAgent,
  needsMigration,
} from "@/lib/hl-agent";
import { useHlAgent } from "@/lib/use-hl-agent";

/** Numpad PIN modal driven by AgentPinContext. Renders nothing when no PIN
 *  request is active. Three modes:
 *    - unlock  : verify PIN against the stored encrypted blob, resolve with PIN
 *    - setup   : enter twice → confirm → resolve with chosen PIN
 *    - migrate : same as setup, but caller is expected to encrypt the existing
 *                v1 plaintext agent in place after this resolves
 */
export function AgentPinModal() {
  const ctx = useAgentPin();
  const { address } = useHlAgent();
  const req = ctx.__activeRequest;

  const [stage, setStage] = useState<"enter" | "confirm">("enter");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reset state every time a new request arrives.
  useEffect(() => {
    setStage("enter");
    setPin("");
    setConfirmPin("");
    setError(null);
    setBusy(false);
  }, [req]);

  const cancel = useCallback(() => {
    if (!req) return;
    req.resolve(null);
    ctx.__setActiveRequest(null);
  }, [req, ctx]);

  // Short tactile haptic on each tap (mobile only — desktop ignores).
  const haptic = useCallback(() => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(8);
    }
  }, []);

  const push = useCallback(
    (digit: string) => {
      haptic();
      setError(null);
      if (stage === "enter") {
        if (pin.length < 6) setPin(pin + digit);
      } else {
        if (confirmPin.length < 6) setConfirmPin(confirmPin + digit);
      }
    },
    [stage, pin, confirmPin, haptic],
  );

  const back = useCallback(() => {
    haptic();
    if (stage === "enter") setPin(pin.slice(0, -1));
    else setConfirmPin(confirmPin.slice(0, -1));
  }, [stage, pin, confirmPin, haptic]);

  const submitUnlock = useCallback(async () => {
    if (!req || !address) return;
    if (!isValidPin(pin)) {
      setError("Enter all 6 digits");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const blob = getEncryptedBlob(address as string);
      if (!blob) throw new Error("No encrypted agent");
      await decryptWithPin(blob, pin); // throws if wrong
      req.resolve(pin);
      ctx.__setActiveRequest(null);
    } catch {
      setError("Wrong PIN");
      setPin("");
    } finally {
      setBusy(false);
    }
  }, [req, address, pin, ctx]);

  const submitSetup = useCallback(async () => {
    if (!req || !address) return;
    if (stage === "enter") {
      if (!isValidPin(pin)) {
        setError("Enter all 6 digits");
        return;
      }
      setStage("confirm");
      return;
    }
    if (confirmPin !== pin) {
      setError("PINs don't match");
      setConfirmPin("");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (req.mode === "migrate" && needsMigration(address as string)) {
        await migrateLegacyAgent(address as string, pin);
      }
      req.resolve(pin);
      ctx.__setActiveRequest(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [req, address, stage, pin, confirmPin, ctx]);

  if (!req) return null;

  const isUnlock = req.mode === "unlock";
  const isSetup = req.mode === "setup" || req.mode === "migrate";
  const showingConfirm = isSetup && stage === "confirm";
  const currentVal = showingConfirm ? confirmPin : pin;
  const canSubmit = currentVal.length === 6 && !busy;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={cancel}
    >
      <div
        className="bg-[var(--popover)] border border-border rounded-2xl w-full max-w-xs p-6 text-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center space-y-1 mb-4">
          <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] font-mono">
            {isUnlock ? "Unlock agent" : "Set agent PIN"}
          </div>
          <div className="text-sm font-semibold">
            {isUnlock
              ? "Enter your 6-digit PIN"
              : showingConfirm
                ? "Confirm your PIN"
                : req.mode === "migrate"
                  ? "Protect your trading agent"
                  : "Choose a 6-digit PIN"}
          </div>
          {req.mode === "migrate" && stage === "enter" && (
            <p className="text-[11px] text-muted-foreground leading-snug pt-2">
              Your agent key is currently stored in plaintext. Set a PIN so it
              gets encrypted at rest. You&apos;ll enter this PIN to unlock once
              per trading session.
            </p>
          )}
        </div>

        {/* Dot indicators */}
        <div className="flex justify-center gap-3 my-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={`size-3 rounded-full border ${
                i < currentVal.length
                  ? "bg-[var(--mint)] border-[var(--mint)]"
                  : "bg-transparent border-border"
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="text-center text-[11px] text-[var(--crimson)] mb-3">
            {error}
          </div>
        )}

        {/* Numpad — mint flash + scale-down on tap, haptic on press */}
        <div className="grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button
              key={d}
              onClick={() => push(d)}
              className="h-12 rounded-lg bg-[var(--muted)] text-lg font-mono hover:bg-[var(--muted)]/70 active:bg-[var(--mint)]/30 active:scale-95 transition-all duration-150 select-none"
            >
              {d}
            </button>
          ))}
          <div />
          <button
            onClick={() => push("0")}
            className="h-12 rounded-lg bg-[var(--muted)] text-lg font-mono hover:bg-[var(--muted)]/70 active:bg-[var(--mint)]/30 active:scale-95 transition-all duration-150 select-none"
          >
            0
          </button>
          <button
            onClick={back}
            className="h-12 rounded-lg bg-[var(--muted)] text-sm text-muted-foreground hover:bg-[var(--muted)]/70 active:bg-[var(--crimson)]/20 active:scale-95 transition-all duration-150 select-none"
            aria-label="Backspace"
          >
            ←
          </button>
        </div>

        <button
          onClick={isUnlock ? submitUnlock : submitSetup}
          disabled={!canSubmit}
          className="mt-4 w-full btn-mint rounded-lg py-3 text-sm font-semibold uppercase tracking-[0.12em] disabled:opacity-40"
        >
          {busy
            ? "Working…"
            : isUnlock
              ? "Unlock"
              : showingConfirm
                ? "Set PIN"
                : "Next"}
        </button>

        <button
          onClick={cancel}
          className="mt-2 w-full text-[11px] text-muted-foreground hover:text-foreground py-2"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
