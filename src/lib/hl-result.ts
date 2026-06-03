/**
 * HL order response shape (per the SDK + HL exchange docs):
 *   { status: "ok",  response: { type: "order", data: { statuses: [...] } } }
 *   { status: "err", response: "<error string>" }
 *
 * Each status entry is one of:
 *   { resting:  { oid } }              — limit order on book
 *   { filled:   { totalSz, avgPx, oid } } — taker fill
 *   { error:    "..." }                — per-leg rejection (HL still returns 200)
 *
 * We only want to log to trade-log when at least one status is a real
 * resting/filled — never on per-leg errors or top-level err.
 */

type StatusEntry = {
  resting?: { oid: number };
  filled?: { totalSz: string; avgPx: string; oid: number };
  error?: string;
};

export function hlOrderAccepted(result: unknown): boolean {
  if (!result || typeof result !== "object") return false;
  const r = result as {
    status?: string;
    response?: { data?: { statuses?: StatusEntry[] } } | string;
  };
  if (r.status !== "ok") return false;
  if (typeof r.response !== "object" || !r.response?.data?.statuses) return false;
  const statuses = r.response.data.statuses;
  if (!Array.isArray(statuses) || statuses.length === 0) return false;
  // Accept if AT LEAST ONE leg landed (resting or filled). If every leg is
  // an error, count the order as rejected.
  return statuses.some((s) => s && (s.resting || s.filled) && !s.error);
}
