// Formatting helpers used across UI.

export function fmtMoney(n: number, opts: { sig?: number } = {}): string {
  const sig = opts.sig ?? (n >= 1000 ? 2 : 4);
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: sig,
  });
}

export function fmtPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

export function fmtCountdown(target: Date | undefined): string {
  if (!target) return "—";
  const ms = target.getTime() - Date.now();
  if (ms <= 0) return "settled";
  const sec = Math.floor(ms / 1000);
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

export function fmtRelativeTime(date: Date): string {
  const ms = date.getTime() - Date.now();
  const sec = Math.round(ms / 1000);
  const abs = Math.abs(sec);
  if (abs < 60) return `${sec}s`;
  if (abs < 3600) return `${Math.round(sec / 60)}m`;
  if (abs < 86400) return `${Math.round(sec / 3600)}h`;
  return `${Math.round(sec / 86400)}d`;
}

/** Parse a user-typed decimal that may use either "." or "," as the
 *  separator. Mobile keyboards in locales like Indonesia / EU often only
 *  expose "," — `parseFloat("0,45")` returns 0, which breaks limit-price
 *  inputs. Use this for any free-form numeric input that gets routed to
 *  math downstream. Returns NaN on a string with no leading digit. */
export function parseDecimal(s: string): number {
  if (!s) return NaN;
  return parseFloat(s.replace(",", "."));
}

/** Parse a user-typed MONEY/SIZE amount that may carry thousands separators.
 *  Indonesian (Getlyfe's primary audience) writes 20 thousand as "20.000" and
 *  EU/US as "20,000" — `parseFloat`/`parseDecimal` read those as 20.0, which
 *  silently under-sized real orders ~1000× (e.g. a $20.000 perp opened at $20).
 *
 *  Rules (amount fields only — NOT prices; use parseDecimal for px):
 *   - Both "." and "," present → the LAST one is the decimal sep, the other is
 *     thousands. "20.000,50"→20000.5, "20,000.50"→20000.5
 *   - One separator type appearing >1× → all thousands. "1.000.000"→1000000
 *   - A single separator with exactly 3 trailing digits and a non-zero integer
 *     part → thousands. "20.000"→20000, "1.000"→1000 (but "0.500"→0.5)
 *   - Otherwise → decimal. "0.2"→0.2, "12.50"→12.5, "2500.75"→2500.75
 *  Returns NaN on empty / non-numeric input. */
export function parseAmount(s: string): number {
  if (!s) return NaN;
  const t = s.trim().replace(/[^\d.,]/g, "");
  if (!t) return NaN;
  const hasDot = t.includes(".");
  const hasComma = t.includes(",");

  if (hasDot && hasComma) {
    const decIsDot = t.lastIndexOf(".") > t.lastIndexOf(",");
    const cleaned = t.replace(decIsDot ? /,/g : /\./g, "");
    return parseFloat(decIsDot ? cleaned : cleaned.replace(",", "."));
  }

  const sep = hasDot ? "." : hasComma ? "," : "";
  if (!sep) return parseFloat(t);

  const parts = t.split(sep);
  if (parts.length > 2) return parseFloat(parts.join("")); // 1.000.000 → thousands

  const [intPart, fracPart] = parts;
  const looksThousands =
    fracPart.length === 3 && intPart !== "" && intPart !== "0";
  return parseFloat(looksThousands ? intPart + fracPart : `${intPart}.${fracPart}`);
}
