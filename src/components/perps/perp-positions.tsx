"use client";

import { useEffect, useState } from "react";
import { useHlAgent } from "@/lib/use-hl-agent";
import {
  fetchClearinghouseState,
  fetchUserFills,
  type PerpPosition,
  type UserFill,
} from "@/lib/hl-api";
import { AssetLogo } from "@/components/asset-logo";

type Tab = "positions" | "orders" | "history" | "balances";

export function PerpPositionsPanel({ dex }: { dex?: string }) {
  const { address } = useHlAgent();
  const [tab, setTab] = useState<Tab>("positions");
  const [positions, setPositions] = useState<PerpPosition[]>([]);
  const [fills, setFills] = useState<UserFill[]>([]);
  const [accountValue, setAccountValue] = useState<number | null>(null);
  const [marginUsed, setMarginUsed] = useState<number | null>(null);

  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        const [chs, fl] = await Promise.all([
          fetchClearinghouseState(address as string, dex).catch(() => null),
          fetchUserFills(address as string).catch(() => [] as UserFill[]),
        ]);
        if (!alive) return;
        if (chs) {
          setPositions(chs.assetPositions.map((p) => p.position));
          setAccountValue(Number(chs.marginSummary.accountValue));
          setMarginUsed(Number(chs.marginSummary.totalMarginUsed));
        }
        setFills(fl);
      } catch {}
    }
    load();
    const t = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address, dex]);

  return (
    <div className="term-card rounded-md flex flex-col text-xs">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex gap-1">
          <Tab active={tab === "positions"} onClick={() => setTab("positions")}>
            Positions {positions.length > 0 && <Count n={positions.length} />}
          </Tab>
          <Tab active={tab === "orders"} onClick={() => setTab("orders")}>
            Open orders
          </Tab>
          <Tab active={tab === "history"} onClick={() => setTab("history")}>
            Trade history
          </Tab>
          <Tab active={tab === "balances"} onClick={() => setTab("balances")}>
            Balances
          </Tab>
        </div>
        {accountValue !== null && (
          <div className="flex items-center gap-4 text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
            <span>
              Equity: <span className="text-foreground font-mono">${accountValue.toFixed(2)}</span>
            </span>
            {marginUsed !== null && (
              <span>
                Used: <span className="text-foreground font-mono">${marginUsed.toFixed(2)}</span>
              </span>
            )}
          </div>
        )}
      </div>

      <div className="overflow-x-auto min-h-[160px]">
        {!address ? (
          <Empty msg="Connect wallet to see positions." />
        ) : tab === "positions" ? (
          <PositionsTable positions={positions} />
        ) : tab === "history" ? (
          <FillsTable fills={fills.slice(0, 30)} />
        ) : (
          <Empty msg="Coming soon." />
        )}
      </div>
    </div>
  );
}

function PositionsTable({ positions }: { positions: PerpPosition[] }) {
  if (positions.length === 0)
    return <Empty msg="No open positions." />;
  return (
    <table className="w-full font-mono text-xs">
      <thead className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70 border-b border-border">
        <tr>
          <Th>Coin</Th>
          <Th align="right">Size</Th>
          <Th align="right">Entry</Th>
          <Th align="right">Mark</Th>
          <Th align="right">Liq</Th>
          <Th align="right">Margin</Th>
          <Th align="right">PnL</Th>
          <Th align="right">ROE</Th>
          <Th align="right">Lev</Th>
        </tr>
      </thead>
      <tbody>
        {positions.map((p) => {
          const sz = Number(p.szi);
          const isLong = sz >= 0;
          const pnl = Number(p.unrealizedPnl);
          const pnlClass = pnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";
          const roe = Number(p.returnOnEquity) * 100;
          return (
            <tr key={p.coin} className="border-b border-border/40 hover:bg-[var(--mint)]/5">
              <Td>
                <span className="inline-flex items-center gap-2">
                  <AssetLogo
                    ticker={p.coin}
                    isBuilder={p.coin.includes(":")}
                    size={18}
                  />
                  <span className="font-semibold">{p.coin}</span>
                  <span className={`text-[9px] uppercase ${isLong ? "text-[var(--mint)]" : "text-[var(--crimson)]"}`}>
                    {isLong ? "LONG" : "SHORT"}
                  </span>
                </span>
              </Td>
              <Td align="right">{Math.abs(sz).toFixed(4)}</Td>
              <Td align="right">${Number(p.entryPx).toFixed(2)}</Td>
              <Td align="right">${(Number(p.positionValue) / Math.abs(sz)).toFixed(2)}</Td>
              <Td align="right" cls="text-[var(--crimson)]/80">
                {p.liquidationPx ? `$${Number(p.liquidationPx).toFixed(2)}` : "—"}
              </Td>
              <Td align="right">${Number(p.marginUsed).toFixed(2)}</Td>
              <Td align="right" cls={pnlClass}>{pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}</Td>
              <Td align="right" cls={pnlClass}>{roe >= 0 ? "+" : ""}{roe.toFixed(2)}%</Td>
              <Td align="right">{p.leverage.value}× {p.leverage.type}</Td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function FillsTable({ fills }: { fills: UserFill[] }) {
  if (fills.length === 0) return <Empty msg="No recent fills." />;
  return (
    <table className="w-full font-mono text-xs">
      <thead className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70 border-b border-border">
        <tr>
          <Th>Coin</Th>
          <Th>Side</Th>
          <Th>Dir</Th>
          <Th align="right">Px</Th>
          <Th align="right">Size</Th>
          <Th align="right">PnL</Th>
          <Th align="right">Time</Th>
        </tr>
      </thead>
      <tbody>
        {fills.map((f) => {
          const isBuy = f.side === "B";
          const pnl = Number(f.closedPnl);
          const pnlClass = pnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";
          return (
            <tr key={f.oid + ":" + f.time} className="border-b border-border/40 hover:bg-[var(--mint)]/5">
              <Td>{f.coin}</Td>
              <Td cls={isBuy ? "text-[var(--mint)]" : "text-[var(--crimson)]"}>{isBuy ? "Buy" : "Sell"}</Td>
              <Td cls="text-muted-foreground">{f.dir}</Td>
              <Td align="right">${Number(f.px).toFixed(4)}</Td>
              <Td align="right">{Number(f.sz).toFixed(4)}</Td>
              <Td align="right" cls={pnl !== 0 ? pnlClass : "text-muted-foreground"}>
                {pnl !== 0 ? `${pnl >= 0 ? "+" : ""}$${pnl.toFixed(2)}` : "—"}
              </Td>
              <Td align="right" cls="text-muted-foreground text-[10px]">
                {new Date(f.time).toLocaleTimeString("en-US", { hour12: false })}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Th({ children, align }: { children: React.ReactNode; align?: "right" }) {
  return (
    <th className={`px-3 py-2 ${align === "right" ? "text-right" : "text-left"}`}>{children}</th>
  );
}
function Td({ children, align, cls }: { children: React.ReactNode; align?: "right"; cls?: string }) {
  return (
    <td className={`px-3 py-2 ${align === "right" ? "text-right" : "text-left"} tabular-nums ${cls ?? "text-foreground/90"}`}>
      {children}
    </td>
  );
}
function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-2.5 py-1 rounded text-[10px] uppercase tracking-[0.15em] transition ${
        active ? "bg-[var(--mint)]/15 text-[var(--mint)]" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
function Count({ n }: { n: number }) {
  return (
    <span className="ml-1 text-[9px] opacity-70">{n}</span>
  );
}
function Empty({ msg }: { msg: string }) {
  return (
    <div className="px-4 py-8 text-center text-muted-foreground/60 text-xs">{msg}</div>
  );
}
