"use client";

import { useEffect, useState } from "react";
import { useHlAgent } from "@/lib/use-hl-agent";

const HL_API = "https://api.hyperliquid.xyz/info";

/** Aggregated setup state — derived from useHlAgent + a balance probe.
 *  Builder fee authorization is intentionally NOT a setup step — it
 *  auto-triggers inline on the first trade so users don't see a "fee"
 *  step in the wizard. */
export function useSetupProgress() {
  const { isConnected, agent, ready, isAuthHydrating } = useHlAgent();
  const [hasFunds, setHasFunds] = useState<boolean | null>(null);
  const address = agent && isConnected ? agent.address : null;

  // Probe HL balance every 30s once connected. Treat null = unknown so the
  // step shows as pending rather than incomplete on first paint.
  useEffect(() => {
    if (!ready || !isConnected) {
      setHasFunds(null);
      return;
    }
    let alive = true;
    async function load() {
      try {
        const [spot, perp] = await Promise.all([
          fetch(HL_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "spotClearinghouseState",
              user: address?.toLowerCase(),
            }),
          }).then((r) => r.json()),
          fetch(HL_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "clearinghouseState",
              user: address?.toLowerCase(),
            }),
          }).then((r) => r.json()),
        ]);
        if (!alive) return;
        const usdc = Number(
          (spot?.balances ?? []).find(
            (b: { coin: string; total: string }) => b.coin === "USDC"
          )?.total ?? 0
        );
        const accountValue = Number(perp?.marginSummary?.accountValue ?? 0);
        setHasFunds(usdc + accountValue > 0.01);
      } catch {
        // leave previous state — transient network failure shouldn't reset
      }
    }
    load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address, isConnected, ready]);

  const steps = [
    { id: "connect", label: "Connect", done: Boolean(isConnected) },
    { id: "agent", label: "Agent", done: Boolean(agent?.approved) },
    { id: "funds", label: "Funds", done: hasFunds === true },
  ];
  const done = steps.filter((s) => s.done).length;
  const total = steps.length;
  const complete = done === total;
  // Next incomplete step — pointers tell nudge what to highlight.
  const nextStepIndex = steps.findIndex((s) => !s.done);

  return { steps, done, total, complete, nextStepIndex, isAuthHydrating };
}
