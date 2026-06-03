"use client";

import { useCallback, useEffect, useState } from "react";
import { useHlAgent } from "@/lib/use-hl-agent";
import { Sparkles, Copy, Check } from "lucide-react";

type MeResponse = {
  user: { handle: string; createdAt: number } | null;
  earnings: { earned: number; claimed: number; available: number };
  referrer: string | null;
  pct: number;
};

export function ReferralSection() {
  const { address } = useHlAgent();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!address) return;
    try {
      const r = await fetch(`/api/referral/me?address=${address.toLowerCase()}`, {
        cache: "no-store",
      });
      if (!r.ok) return;
      const data = (await r.json()) as MeResponse;
      setMe(data);
    } catch {}
  }, [address]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  async function submit() {
    if (!address) return;
    if (!handle.trim()) {
      setError("Pick a handle (3–20 chars).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/referral/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, handle: handle.trim() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "generate failed");
      await load();
      setHandle("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!address) {
    return (
      <div className="term-card rounded-md p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-[var(--mint)]" />
          <h3 className="font-semibold text-sm">Referral</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Connect wallet to set up your referral code.
        </p>
      </div>
    );
  }

  const link =
    me?.user && typeof window !== "undefined"
      ? `${window.location.origin}/?ref=${me.user.handle}`
      : "";

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <div className="term-card rounded-md p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-[var(--mint)]" />
        <h3 className="font-semibold text-sm">Referral</h3>
        <span className="ml-auto text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
          {Math.round((me?.pct ?? 0.1) * 100)}% of fees
        </span>
      </div>

      {me?.user ? (
        <>
          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
              Your code
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-base font-semibold text-[var(--mint)]">
                {me.user.handle}
              </span>
              {link && (
                <button
                  onClick={copyLink}
                  className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.15em] px-2 py-1 rounded border border-border hover:border-[var(--mint)]/40 transition"
                >
                  {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                  {copied ? "Copied" : "Copy link"}
                </button>
              )}
            </div>
            {link && (
              <div className="text-[10px] text-muted-foreground font-mono break-all">
                {link}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border">
            <Stat label="Earned" value={`$${(me.earnings.earned ?? 0).toFixed(4)}`} />
            <Stat label="Claimed" value={`$${(me.earnings.claimed ?? 0).toFixed(4)}`} />
            <Stat
              label="Available"
              value={`$${(me.earnings.available ?? 0).toFixed(4)}`}
              accent
            />
          </div>
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            Earnings = {Math.round((me?.pct ?? 0.1) * 100)}% of the builder fee
            your referees pay on every trade. To claim, contact us in Discord.
          </p>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Pick a handle and earn 10% of the trading fees from anyone who
            signs up via your link. Min $10 USDC in your account to generate.
          </p>
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="your-handle"
                maxLength={20}
                className="flex-1 bg-[var(--muted)] border border-border rounded px-3 py-2 text-sm font-mono"
              />
              <button
                onClick={submit}
                disabled={busy}
                className="btn-mint inline-flex items-center justify-center px-4 py-2 rounded-md text-xs uppercase tracking-[0.15em] disabled:opacity-50"
              >
                {busy ? "..." : "Generate"}
              </button>
            </div>
            {error && (
              <div className="text-[11px] text-[var(--crimson)] bg-[var(--crimson)]/5 border border-[var(--crimson)]/30 rounded px-2 py-1.5">
                {error}
              </div>
            )}
            <p className="text-[10px] text-muted-foreground/80">
              3–20 chars · letters, numbers, dashes, underscores.
            </p>
          </div>
        </>
      )}

      {me?.referrer && (
        <div className="pt-2 border-t border-border text-[10px] text-muted-foreground">
          Referred by{" "}
          <span className="font-mono text-foreground">
            {me.referrer.slice(0, 6)}…{me.referrer.slice(-4)}
          </span>
        </div>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div>
      <div className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
        {label}
      </div>
      <div
        className={`font-mono text-sm font-semibold tabular-nums ${accent ? "text-[var(--mint)]" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}
