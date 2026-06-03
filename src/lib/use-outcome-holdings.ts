"use client";

import { useEffect, useState, useCallback } from "react";
import { useHlAgent } from "@/lib/use-hl-agent";
import { fetchSpotState } from "@/lib/hl-api";

// Returns YES/NO share count for a given outcome id from the user's spot state.
// Coin format on HL: "+<encoding>" where encoding = 10*outcome + sideBit (0=YES, 1=NO).

export function useOutcomeHoldings(outcome: number) {
  const { address } = useHlAgent();
  const [yes, setYes] = useState(0);
  const [no, setNo] = useState(0);

  const load = useCallback(async () => {
    if (!address) {
      setYes(0);
      setNo(0);
      return;
    }
    try {
      const spot = await fetchSpotState(address);
      const yesCoin = `+${10 * outcome}`;
      const noCoin = `+${10 * outcome + 1}`;
      const y = spot.balances.find((b) => b.coin === yesCoin);
      const n = spot.balances.find((b) => b.coin === noCoin);
      setYes(y ? Number(y.total) : 0);
      setNo(n ? Number(n.total) : 0);
    } catch {}
  }, [address, outcome]);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  return { yes, no, refresh: load };
}
