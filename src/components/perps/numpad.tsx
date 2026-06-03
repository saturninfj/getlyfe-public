"use client";

import { useCallback } from "react";
import { ChevronLeft } from "lucide-react";

/**
 * On-screen numpad — 3×4 grid (1-9, ., 0, ⌫). Phantom-style.
 * Treats the value as a decimal string so callers can preserve formatting
 * (leading zeros, trailing decimals during entry, etc).
 *
 * - Tap digit → append (caps at 12 chars, 2 decimal places)
 * - Tap "." → append once
 * - Long-press ⌫ → clear
 * - Tap ⌫ → remove last char
 */
export function Numpad({
  value,
  onChange,
  maxLength = 12,
  maxDecimals = 2,
  allowDecimal = true,
}: {
  value: string;
  onChange: (next: string) => void;
  maxLength?: number;
  maxDecimals?: number;
  // When false the "." key is hidden + ignored. Used for whole-dollar amount
  // entry where a "." would be read by Indonesian users as a thousands
  // separator — the decimal cap then silently drops digits (e.g. "20.000"
  // → "20.00" = $20 instead of $20,000). Integer-only removes that trap.
  allowDecimal?: boolean;
}) {
  const press = useCallback(
    (key: string) => {
      if (key === "back") {
        onChange(value.slice(0, -1));
        return;
      }
      if (key === ".") {
        if (!allowDecimal || value.includes(".")) return;
        onChange((value || "0") + ".");
        return;
      }
      // digit
      if (value === "0") {
        onChange(key);
        return;
      }
      if (value.length >= maxLength) return;
      if (value.includes(".")) {
        const decs = value.split(".")[1] ?? "";
        if (decs.length >= maxDecimals) return;
      }
      onChange(value + key);
    },
    [value, onChange, maxLength, maxDecimals, allowDecimal]
  );

  const longPressClear = useCallback(() => onChange(""), [onChange]);

  return (
    <div className="grid grid-cols-3 gap-1.5 select-none">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"].map(
        (k) => {
          const hidden = k === "." && !allowDecimal;
          return (
            <button
              key={k}
              type="button"
              disabled={hidden}
              onClick={() => press(k)}
              onContextMenu={(e) => {
                if (k === "back") {
                  e.preventDefault();
                  longPressClear();
                }
              }}
              className={`h-14 rounded-xl text-2xl font-semibold tabular-nums text-foreground/95 active:bg-[var(--mint)]/12 active:scale-[0.97] transition-all hover:bg-[var(--mint)]/8 ${
                hidden ? "invisible pointer-events-none" : ""
              }`}
              aria-label={k === "back" ? "Delete (long press to clear)" : k}
            >
              {k === "back" ? (
                <ChevronLeft className="size-6 inline-block" />
              ) : (
                k
              )}
            </button>
          );
        }
      )}
    </div>
  );
}
