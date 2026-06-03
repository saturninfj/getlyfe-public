"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { useHlAgent } from "@/lib/use-hl-agent";

export default function AdminLoginPage() {
  const router = useRouter();
  const { address, isConnected } = useHlAgent();
  const [pw, setPw] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!address) {
      setErr("Connect wallet first.");
      return;
    }
    setSubmitting(true);
    setErr(null);
    try {
      const r = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, password: pw }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Login failed");
      router.replace("/admin");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-md mx-auto py-16">
      <div className="term-card rounded-2xl p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-full bg-[var(--mint)]/15 border border-[var(--mint)]/40 text-[var(--mint)] flex items-center justify-center">
            <Shield className="size-5" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] font-mono">
              Operator
            </div>
            <div className="text-xl font-semibold">Admin sign-in</div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Two-factor: connect a whitelisted wallet, then enter the operator
          password. Session lasts 24 hours.
        </p>

        <form onSubmit={submit} className="space-y-3">
          <div className="text-[11px] font-mono text-muted-foreground">
            Wallet:{" "}
            {isConnected && address ? (
              <span className="text-[var(--mint)]">
                {address.slice(0, 6)}…{address.slice(-4)}
              </span>
            ) : (
              <span className="text-[var(--crimson)]">not connected</span>
            )}
          </div>
          <label className="block space-y-1">
            <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Password
            </span>
            <input
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              className="w-full h-10 px-3 rounded-md bg-secondary border border-border focus:border-[var(--mint)]/60 outline-none font-mono text-sm"
              autoComplete="current-password"
              required
            />
          </label>
          <button
            type="submit"
            disabled={submitting || !isConnected || !pw}
            className="btn-mint w-full rounded-md py-2.5 text-xs uppercase tracking-[0.15em] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "Verifying…" : "Sign in"}
          </button>
          {err && (
            <div className="text-xs text-[var(--crimson)] bg-[var(--crimson)]/10 border border-[var(--crimson)]/30 rounded-md p-2.5">
              {err}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
