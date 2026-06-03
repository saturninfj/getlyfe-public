"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Share2 } from "lucide-react";
import { SharePositionModal } from "@/components/share-position-modal";
import { useHlAgent } from "@/lib/use-hl-agent";
import { getAgent } from "@/lib/hl-agent";
import { useAgentPin } from "@/components/agent-pin-context";
import { useTheme } from "@/components/theme-provider";
import { buildShareUrl, useReferralHandle } from "@/lib/share-pnl";
import { CARD_VERSION } from "@/lib/share-card";
import {
  fetchClearinghouseState,
  fetchSpotState,
  fetchUserFills,
  fetchOpenOrders,
  type PerpPosition,
  type UserFill,
  type SpotBalance,
  type OpenOrder,
} from "@/lib/hl-api";
import { AssetLogo } from "@/components/asset-logo";

type Tab = "perp" | "outcomes" | "orders" | "history";

// Unified positions panel — shows both perp positions (clearinghouseState) and
// outcome token holdings (spotClearinghouseState filtering for +<n> coins).

export function PositionsPanel({ defaultTab = "perp" }: { defaultTab?: Tab }) {
  const { address } = useHlAgent();
  const [tab, setTab] = useState<Tab>(defaultTab);
  const [perpPositions, setPerpPositions] = useState<PerpPosition[]>([]);
  const [outcomeBalances, setOutcomeBalances] = useState<SpotBalance[]>([]);
  const [openOrders, setOpenOrders] = useState<OpenOrder[]>([]);
  const [fills, setFills] = useState<UserFill[]>([]);

  useEffect(() => {
    if (!address) return;
    let alive = true;
    async function load() {
      try {
        // Native HL + HIP-3 builder DEX (xyz) positions / open orders live in
        // separate responses — fetch all in parallel and merge.
        const [chs, chsXyz, spot, fl, ordNative, ordXyz] = await Promise.all([
          fetchClearinghouseState(address as string).catch(() => null),
          fetchClearinghouseState(address as string, "xyz").catch(() => null),
          fetchSpotState(address as string).catch(() => null),
          fetchUserFills(address as string).catch(() => [] as UserFill[]),
          fetchOpenOrders(address as string).catch(() => [] as OpenOrder[]),
          fetchOpenOrders(address as string, "xyz").catch(() => [] as OpenOrder[]),
        ]);
        if (!alive) return;
        const nativePos = chs?.assetPositions.map((p) => p.position) ?? [];
        const xyzPos = chsXyz?.assetPositions.map((p) => p.position) ?? [];
        setPerpPositions([...nativePos, ...xyzPos]);
        if (spot) {
          setOutcomeBalances(
            spot.balances.filter(
              (b) => b.coin.startsWith("+") && Math.abs(Number(b.total)) > 0,
            ),
          );
        }
        setOpenOrders([...ordNative, ...ordXyz]);
        setFills(fl);
      } catch {}
    }
    load();
    const t = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [address]);

  return (
    <div className="term-card rounded-md flex flex-col text-xs">
      <div className="flex items-center justify-between border-b border-border px-3 py-2 flex-wrap gap-2">
        <div className="flex gap-1 flex-wrap">
          <TabBtn active={tab === "perp"} onClick={() => setTab("perp")}>
            Perp positions
            {perpPositions.length > 0 && <Count n={perpPositions.length} />}
          </TabBtn>
          <TabBtn active={tab === "outcomes"} onClick={() => setTab("outcomes")}>
            Outcome holdings
            {outcomeBalances.length > 0 && <Count n={outcomeBalances.length} />}
          </TabBtn>
          <TabBtn active={tab === "orders"} onClick={() => setTab("orders")}>
            Open orders
            {openOrders.length > 0 && <Count n={openOrders.length} />}
          </TabBtn>
          <TabBtn active={tab === "history"} onClick={() => setTab("history")}>
            History
          </TabBtn>
        </div>
      </div>

      <div className="overflow-x-auto min-h-[160px]">
        {!address ? (
          <Empty msg="Connect wallet to see your positions." />
        ) : tab === "perp" ? (
          <PerpPositionsTable positions={perpPositions} />
        ) : tab === "outcomes" ? (
          <OutcomeBalancesTable balances={outcomeBalances} />
        ) : tab === "orders" ? (
          <OpenOrdersTable orders={openOrders} />
        ) : (
          <FillsTable fills={fills.slice(0, 30)} />
        )}
      </div>
    </div>
  );
}

function PerpPositionsTable({ positions }: { positions: PerpPosition[] }) {
  const [modalPosition, setModalPosition] = useState<PerpPosition | null>(null);
  const [sharePosition, setSharePosition] = useState<PerpPosition | null>(null);
  const { address } = useHlAgent();
  const handle = useReferralHandle(address);

  // Pre-warm Vercel edge cache for each position's OG image the moment
  // the positions table mounts/refreshes. By the time the user clicks
  // Share, the card is rendered + cached → <100ms response instead of
  // the cold-render ~2-5s wait that made the modal feel broken.
  useEffect(() => {
    if (!handle || positions.length === 0) return;
    for (const p of positions) {
      const sz = Number(p.szi);
      const isLong = sz >= 0;
      const entryPx = Number(p.entryPx);
      const pnl = Number(p.unrealizedPnl);
      const roe = Number(p.returnOnEquity) * 100;
      const size = Math.abs(sz);
      const mark =
        size > 0
          ? entryPx + (pnl / size) * (isLong ? 1 : -1)
          : entryPx;
      const og = new URL("/api/share/pnl", window.location.origin);
      og.searchParams.set("pnl", pnl.toFixed(2));
      og.searchParams.set("pct", roe.toFixed(2));
      og.searchParams.set("asset", p.coin);
      og.searchParams.set("side", isLong ? "LONG" : "SHORT");
      og.searchParams.set("lev", String(Number(p.leverage.value)));
      og.searchParams.set("entry", String(entryPx));
      og.searchParams.set("exit", String(mark));
      og.searchParams.set("handle", handle);
      og.searchParams.set("live", "1");
      og.searchParams.set("cv", CARD_VERSION);
      // Warm the synthwave square (modal preview + download) + the
      // 1200×630 OG (X/WA crawlers). 2 fetches per position, fire and
      // forget. Browser parallelizes them in the background.
      for (const fmt of ["square", "og"] as const) {
        const u = new URL(og);
        u.searchParams.set("fmt", fmt);
        fetch(u.toString(), { method: "GET", cache: "force-cache" }).catch(
          () => {},
        );
      }
    }
  }, [positions, handle]);

  return (
    <>
      <table className="w-full font-mono text-xs">
        <thead className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70 border-b border-border">
          <tr>
            <Th>Coin</Th>
            <Th align="right">Size</Th>
            <Th align="right">Entry</Th>
            <Th align="right">Liq</Th>
            <Th align="right">Margin</Th>
            <Th align="right">PnL</Th>
            <Th align="right">ROE</Th>
            <Th align="right"> </Th>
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
                  <Link
                    href={`/perps/${encodeURIComponent(p.coin)}`}
                    className="inline-flex items-center gap-2 hover:text-[var(--mint)] transition-colors"
                  >
                    <AssetLogo
                      ticker={p.coin}
                      isBuilder={p.coin.includes(":")}
                      size={18}
                    />
                    <span className="font-semibold">{p.coin}</span>
                    <span className={`text-[9px] uppercase ${isLong ? "text-[var(--mint)]" : "text-[var(--crimson)]"}`}>
                      {isLong ? "LONG" : "SHORT"}
                    </span>
                  </Link>
                </Td>
                <Td align="right">{Math.abs(sz).toFixed(4)}</Td>
                <Td align="right">${Number(p.entryPx).toFixed(2)}</Td>
                <Td align="right" cls="text-[var(--crimson)]/80">
                  {p.liquidationPx ? `$${Number(p.liquidationPx).toFixed(2)}` : "—"}
                </Td>
                <Td align="right">${Number(p.marginUsed).toFixed(2)}</Td>
                <Td align="right" cls={pnlClass}>{pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}</Td>
                <Td align="right" cls={pnlClass}>{roe >= 0 ? "+" : ""}{roe.toFixed(2)}%</Td>
                <Td align="right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      onClick={() => setSharePosition(p)}
                      className="px-2 py-1 rounded text-[10px] uppercase tracking-[0.1em] bg-[#ff00ff]/15 text-[#ff00ff] hover:bg-[#ff00ff]/25 inline-flex items-center gap-1"
                      title="Share trade"
                    >
                      <Share2 className="size-3" />
                    </button>
                    <button
                      onClick={() => setModalPosition(p)}
                      className="px-2 py-1 rounded text-[10px] uppercase tracking-[0.1em] bg-[var(--crimson)]/15 text-[var(--crimson)] hover:bg-[var(--crimson)]/25"
                    >
                      Close
                    </button>
                  </div>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {modalPosition && (
        <ClosePositionModal
          position={modalPosition}
          onClose={() => setModalPosition(null)}
        />
      )}
      {sharePosition && (() => {
        const sz = Number(sharePosition.szi);
        const isLong = sz >= 0;
        const entryPx = Number(sharePosition.entryPx);
        const pnl = Number(sharePosition.unrealizedPnl);
        const roe = Number(sharePosition.returnOnEquity) * 100;
        const size = Math.abs(sz);
        // Derive mark price from pnl: pnl = (mark - entry) × size × (long?1:-1)
        const mark = size > 0
          ? entryPx + (pnl / size) * (isLong ? 1 : -1)
          : entryPx;
        return (
          <SharePositionModal
            payload={{
              pnl,
              pct: roe,
              asset: sharePosition.coin,
              side: isLong ? "LONG" : "SHORT",
              lev: Number(sharePosition.leverage.value),
              entry: entryPx,
              exit: mark,
              ctx: "trade",
              live: true,
            }}
            onClose={() => setSharePosition(null)}
          />
        );
      })()}
    </>
  );
}

function ClosePositionModal({
  position,
  onClose,
}: {
  position: PerpPosition;
  onClose: () => void;
}) {
  const { address, approve } = useHlAgent();
  const { getSigningKey } = useAgentPin();
  const { mode } = useTheme();
  const isPro = mode === "pro";
  const handle = useReferralHandle(address);

  const [pct, setPct] = useState(100);
  const [closeType, setCloseType] = useState<"market" | "limit">("market");
  const [limitPx, setLimitPx] = useState("");
  const [tif, setTif] = useState<"Gtc" | "Ioc" | "Alo">("Gtc");
  const [markPx, setMarkPx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [reauthing, setReauthing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // After a successful close with profit, transition to share state instead
  // of dismissing — capture trade snapshot to populate the OG card.
  const [filled, setFilled] = useState<{
    pnl: number;
    pct: number;
    exit: number;
  } | null>(null);

  const sz = Math.abs(Number(position.szi));
  const entryPx = Number(position.entryPx);
  const isLong = Number(position.szi) >= 0;
  const totalPnl = Number(position.unrealizedPnl);

  // Fetch mark price for the asset
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const r = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "allMids",
            ...(position.coin.includes(":") ? { dex: "xyz" } : {}),
          }),
        });
        const mids = (await r.json()) as Record<string, string>;
        if (!alive) return;
        const px = parseFloat(mids[position.coin] ?? "");
        if (Number.isFinite(px)) setMarkPx(px);
      } catch {}
    }
    load();
    const t = setInterval(load, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [position.coin]);

  const closeSize = useMemo(() => sz * (pct / 100), [sz, pct]);
  const exitPxNum =
    closeType === "limit" && limitPx
      ? Number(limitPx)
      : markPx;
  const projectedPnl =
    exitPxNum && Number.isFinite(exitPxNum)
      ? (exitPxNum - entryPx) * closeSize * (isLong ? 1 : -1)
      : null;
  const projectedNotional =
    exitPxNum && Number.isFinite(exitPxNum) ? closeSize * exitPxNum : null;

  async function submit() {
    if (!address) {
      setError("Connect wallet first");
      return;
    }
    const a = getAgent(address as string);
    if (!a?.approved) {
      setError("HL agent not approved");
      return;
    }
    if (closeSize <= 0) {
      setError("Close size = 0");
      return;
    }
    if (closeType === "limit") {
      const lp = Number(limitPx);
      if (!Number.isFinite(lp) || lp <= 0) {
        setError("Enter a valid limit price");
        return;
      }
    }
    setBusy(true);
    setError(null);

    // Inner fn so we can retry after re-approve.
    async function postOrder(): Promise<{ ok: boolean; status: number; data: { error?: string } }> {
      const signingKey = await getSigningKey(address as string);
      const r = await fetch("/api/perp-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privateKey: signingKey,
          accountAddress: address,
          coin: position.coin,
          isBuilder: position.coin.includes(":"),
          isBuy: !isLong, // opposite side closes
          size: closeSize,
          limitPx: closeType === "limit" ? Number(limitPx) : null,
          leverage: position.leverage.value,
          marginMode: position.leverage.type,
          reduceOnly: true,
          tif: closeType === "limit" ? tif : undefined,
        }),
      });
      const data = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, data };
    }

    try {
      let res = await postOrder();

      // Detect stale-agent error: HL doesn't recognize our local agent for
      // this accountAddress (expired, overwritten, or never approved on this
      // device). Auto-trigger re-approval and retry once.
      if (!res.ok && res.status === 403 && res.data?.error?.toLowerCase().includes("agent not authorized")) {
        setBusy(false);
        setReauthing(true);
        try {
          await approve();
        } catch (e) {
          setReauthing(false);
          setError("Re-auth gagal: " + (e as Error).message);
          return;
        }
        setReauthing(false);
        setBusy(true);
        // Small delay to let HL's extraAgents index settle after approve tx.
        await new Promise((r) => setTimeout(r, 1500));
        res = await postOrder();
      }

      if (!res.ok) throw new Error(res.data?.error || "close failed");

      // Compute realized P&L for the closed slice — present share affordance
      // if winning, otherwise close silently.
      const exit = exitPxNum ?? entryPx;
      const realizedPnl =
        (exit - entryPx) * closeSize * (isLong ? 1 : -1);
      const realizedPct =
        entryPx > 0
          ? (realizedPnl / (entryPx * closeSize)) * 100 * position.leverage.value
          : 0;
      if (realizedPnl > 0) {
        setFilled({ pnl: realizedPnl, pct: realizedPct, exit });
      } else {
        onClose();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setReauthing(false);
    }
  }

  // Share state — closed at profit, show flex CTA before dismissing.
  if (filled) {
    const shareUrl = buildShareUrl({
      pnl: filled.pnl,
      pct: filled.pct,
      asset: position.coin,
      side: isLong ? "LONG" : "SHORT",
      lev: position.leverage.value,
      entry: entryPx,
      exit: filled.exit,
      ctx: "trade",
      handle: handle ?? undefined,
    });
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        onClick={onClose}
      >
        <div
          className="bg-[var(--popover)] border border-[var(--mint)]/40 rounded-lg w-full max-w-sm p-6 text-foreground shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="text-center space-y-2 mb-4">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[var(--mint)] font-mono">
              Closed at profit
            </div>
            <div className="font-mono text-4xl tabular-nums font-bold text-[var(--mint)]">
              +${filled.pnl.toFixed(2)}
            </div>
            <div className="font-mono text-sm text-[var(--mint)]">
              {filled.pct >= 0 ? "+" : ""}
              {filled.pct.toFixed(2)}%
            </div>
            <div className="text-xs text-muted-foreground">
              {isLong ? "LONG" : "SHORT"} {position.coin} · {position.leverage.value}×
            </div>
          </div>
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-mint w-full inline-flex items-center justify-center gap-2 rounded-md py-3 text-sm font-semibold uppercase tracking-[0.12em] mb-2"
          >
            Share this win →
          </a>
          <button
            onClick={onClose}
            className="w-full text-[11px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground py-2"
          >
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-[var(--popover)] border border-border rounded-lg w-full max-w-sm p-5 text-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm">Close {position.coin}</span>
            <span
              className={`text-[10px] uppercase tracking-[0.15em] ${isLong ? "text-[var(--mint)]" : "text-[var(--crimson)]"}`}
            >
              {isLong ? "LONG" : "SHORT"}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-lg leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Slider + chips */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2 text-[11px] text-muted-foreground">
            <span>Close amount</span>
            <span className="font-mono text-foreground">{pct}%</span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            className="w-full accent-[var(--crimson)]"
          />
          <div className="flex gap-2 mt-2">
            {[25, 50, 100].map((v) => (
              <button
                key={v}
                onClick={() => setPct(v)}
                className={`flex-1 px-2 py-1 rounded text-[11px] ${pct === v ? "bg-[var(--crimson)]/20 text-[var(--crimson)]" : "bg-[var(--muted)] text-muted-foreground hover:text-foreground"}`}
              >
                {v}%
              </button>
            ))}
          </div>
          <div className="mt-2 text-[11px] text-muted-foreground font-mono">
            → {closeSize.toFixed(4)} {position.coin}
            {projectedNotional !== null && (
              <span> · ${projectedNotional.toFixed(2)}</span>
            )}
          </div>
        </div>

        {/* Pro-only: Market/Limit toggle + Limit input + TIF */}
        {isPro && (
          <>
            <div className="mb-3 flex gap-1 rounded bg-[var(--muted)] p-0.5">
              {(["market", "limit"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setCloseType(t)}
                  className={`flex-1 px-3 py-1.5 rounded text-[11px] uppercase tracking-[0.12em] ${closeType === t ? "bg-[var(--card)] text-foreground shadow-sm" : "text-muted-foreground"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            {closeType === "limit" && (
              <>
                <div className="mb-3">
                  <label className="text-[11px] text-muted-foreground block mb-1">
                    Limit price
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={limitPx}
                    onChange={(e) => setLimitPx(e.target.value)}
                    placeholder={markPx ? markPx.toString() : "Price"}
                    className="w-full bg-[var(--muted)] border border-border rounded px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="mb-3">
                  <label className="text-[11px] text-muted-foreground block mb-1">
                    Time in force
                  </label>
                  <select
                    value={tif}
                    onChange={(e) => setTif(e.target.value as "Gtc" | "Ioc" | "Alo")}
                    className="w-full bg-[var(--muted)] border border-border rounded px-3 py-2 text-sm"
                  >
                    <option value="Gtc">GTC — rest until filled</option>
                    <option value="Ioc">IOC — fill or cancel</option>
                    <option value="Alo">ALO — post-only</option>
                  </select>
                </div>
              </>
            )}
          </>
        )}

        {/* PnL preview */}
        <div className="mb-4 rounded border border-border bg-[var(--muted)]/40 p-3 text-[12px] space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Entry</span>
            <span className="font-mono">${entryPx.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {closeType === "limit" ? "Exit (limit)" : "Exit (mark)"}
            </span>
            <span className="font-mono">
              {exitPxNum && Number.isFinite(exitPxNum) ? `$${exitPxNum.toFixed(2)}` : "—"}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-1 mt-1">
            <span className="text-muted-foreground">
              {closeType === "limit" ? "Projected P&L" : "Est. P&L"}
            </span>
            <span
              className={`font-mono ${projectedPnl === null ? "" : projectedPnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]"}`}
            >
              {projectedPnl === null
                ? "—"
                : `${projectedPnl >= 0 ? "+" : ""}$${projectedPnl.toFixed(2)}`}
            </span>
          </div>
          {pct < 100 && (
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>(Total unrealized)</span>
              <span className="font-mono">
                {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {reauthing && (
          <div className="mb-3 text-[11px] text-amber-300 bg-amber-300/5 border border-amber-300/30 rounded px-3 py-2">
            Agent expired — re-registering with HL. Sign in wallet popup.
          </div>
        )}
        {error && (
          <div className="mb-3 text-[11px] text-[var(--crimson)] bg-[var(--crimson)]/5 border border-[var(--crimson)]/30 rounded px-3 py-2">
            {error}
          </div>
        )}

        <button
          onClick={submit}
          disabled={busy || reauthing || closeSize <= 0}
          className="w-full bg-[var(--crimson)] hover:bg-[var(--crimson)]/90 text-white rounded py-2.5 text-sm font-semibold uppercase tracking-[0.12em] disabled:opacity-50"
        >
          {reauthing ? "Re-auth..." : busy ? "Closing..." : `Close ${pct}%`}
        </button>
      </div>
    </div>
  );
}

function OutcomeBalancesTable({ balances }: { balances: SpotBalance[] }) {
  const [sellTarget, setSellTarget] = useState<SpotBalance | null>(null);

  if (balances.length === 0) return <Empty msg="No outcome holdings." />;
  return (
    <>
      <table className="w-full font-mono text-xs">
        <thead className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70 border-b border-border">
          <tr>
            <Th>Coin</Th>
            <Th>Side</Th>
            <Th align="right">Size</Th>
            <Th align="right">Entry $ value</Th>
            <Th align="right">Outcome ID</Th>
            <Th align="right"> </Th>
          </tr>
        </thead>
        <tbody>
          {balances.map((b) => {
            // coin is "+10" / "+11" etc, encoding 10*outcome+side
            const enc = Number(b.coin.replace("+", ""));
            const outcomeId = Math.floor(enc / 10);
            const side = enc % 2 === 0 ? "YES" : "NO";
            const sideClass = side === "YES" ? "text-[var(--mint)]" : "text-[var(--crimson)]";
            return (
              <tr key={b.coin} className="border-b border-border/40 hover:bg-[var(--mint)]/5">
                <Td>
                  <Link
                    href={`/markets/${outcomeId}`}
                    className="hover:text-[var(--mint)] transition-colors"
                  >
                    {b.coin}
                  </Link>
                </Td>
                <Td cls={sideClass}>{side}</Td>
                <Td align="right">{Number(b.total).toFixed(2)}</Td>
                <Td align="right">${Number(b.entryNtl).toFixed(2)}</Td>
                <Td align="right">
                  <a
                    href={`/markets/${outcomeId}`}
                    className="text-[var(--mint)] underline hover:text-[var(--mint)]/80"
                  >
                    #{outcomeId}
                  </a>
                </Td>
                <Td align="right">
                  <button
                    onClick={() => setSellTarget(b)}
                    className="px-2 py-1 rounded text-[10px] uppercase tracking-[0.1em] bg-[var(--crimson)]/15 text-[var(--crimson)] hover:bg-[var(--crimson)]/25"
                  >
                    Sell
                  </button>
                </Td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {sellTarget && (
        <SellOutcomeModal
          balance={sellTarget}
          onClose={() => setSellTarget(null)}
        />
      )}
    </>
  );
}

function SellOutcomeModal({
  balance,
  onClose,
}: {
  balance: SpotBalance;
  onClose: () => void;
}) {
  const { address } = useHlAgent();
  const { getSigningKey } = useAgentPin();
  const { mode } = useTheme();
  const isPro = mode === "pro";
  const enc = Number(balance.coin.replace("+", ""));
  const outcomeId = Math.floor(enc / 10);
  const side: "YES" | "NO" = enc % 2 === 0 ? "YES" : "NO";
  const sideClass = side === "YES" ? "text-[var(--mint)]" : "text-[var(--crimson)]";
  const held = Number(balance.total);
  const entryUsd = Number(balance.entryNtl);

  const [pct, setPct] = useState(100);
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [limitPx, setLimitPx] = useState("");
  const [tif, setTif] = useState<"Gtc" | "Ioc" | "Alo">("Gtc");
  const [bestBid, setBestBid] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Poll best bid for live market preview
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const r = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "l2Book", coin: balance.coin }),
        });
        const data = await r.json();
        if (!alive) return;
        const bids = data?.levels?.[0] ?? [];
        const best = bids[0] ? Number(bids[0].px) : null;
        if (Number.isFinite(best)) setBestBid(best);
      } catch {}
    }
    load();
    const t = setInterval(load, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [balance.coin]);

  const sellSize = useMemo(() => held * (pct / 100), [held, pct]);
  const exitPx =
    orderType === "limit" && limitPx ? Number(limitPx) : bestBid;
  const projectedUsdh =
    exitPx && Number.isFinite(exitPx) ? sellSize * exitPx : null;
  const entrySlice = entryUsd * (pct / 100);
  const projectedPnl =
    projectedUsdh !== null ? projectedUsdh - entrySlice : null;

  async function submit() {
    if (!address) {
      setError("Connect wallet first");
      return;
    }
    const a = getAgent(address as string);
    if (!a?.approved) {
      setError("HL agent not approved");
      return;
    }
    if (sellSize <= 0) {
      setError("Size = 0");
      return;
    }
    if (orderType === "limit") {
      const lp = Number(limitPx);
      if (!Number.isFinite(lp) || lp <= 0 || lp >= 1) {
        setError("Limit price must be between 0 and 1 (in dollars)");
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const assetId = 100_000_000 + enc;
      const signingKey = await getSigningKey(address as string);
      const r = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privateKey: signingKey,
          accountAddress: address,
          asset: assetId,
          isBuy: false,
          size: sellSize,
          limitPx: orderType === "limit" ? Number(limitPx) : null,
          tif: orderType === "limit" ? tif : undefined,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "sell failed");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-[var(--popover)] border border-border rounded-lg w-full max-w-sm p-5 text-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm">Sell {balance.coin}</span>
            <span className={`text-[10px] uppercase tracking-[0.15em] ${sideClass}`}>
              {side}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-lg leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2 text-[11px] text-muted-foreground">
            <span>Sell amount</span>
            <span className="font-mono text-foreground">{pct}%</span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            className="w-full accent-[var(--crimson)]"
          />
          <div className="flex gap-2 mt-2">
            {[25, 50, 100].map((v) => (
              <button
                key={v}
                onClick={() => setPct(v)}
                className={`flex-1 px-2 py-1 rounded text-[11px] ${pct === v ? "bg-[var(--crimson)]/20 text-[var(--crimson)]" : "bg-[var(--muted)] text-muted-foreground hover:text-foreground"}`}
              >
                {v}%
              </button>
            ))}
          </div>
          <div className="mt-2 text-[11px] text-muted-foreground font-mono">
            → {sellSize.toFixed(2)} {balance.coin}
          </div>
        </div>

        {isPro && (
          <>
            <div className="mb-3 flex gap-1 rounded bg-[var(--muted)] p-0.5">
              {(["market", "limit"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setOrderType(t)}
                  className={`flex-1 px-3 py-1.5 rounded text-[11px] uppercase tracking-[0.12em] ${orderType === t ? "bg-[var(--card)] text-foreground shadow-sm" : "text-muted-foreground"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            {orderType === "limit" && (
              <>
                <div className="mb-3">
                  <label className="text-[11px] text-muted-foreground block mb-1">
                    Limit price (in dollars, 0–1)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={limitPx}
                    onChange={(e) => setLimitPx(e.target.value)}
                    placeholder={bestBid ? bestBid.toFixed(4) : "0.45"}
                    className="w-full bg-[var(--muted)] border border-border rounded px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="mb-3">
                  <label className="text-[11px] text-muted-foreground block mb-1">
                    Time in force
                  </label>
                  <select
                    value={tif}
                    onChange={(e) => setTif(e.target.value as "Gtc" | "Ioc" | "Alo")}
                    className="w-full bg-[var(--muted)] border border-border rounded px-3 py-2 text-sm"
                  >
                    <option value="Gtc">GTC — rest until filled</option>
                    <option value="Ioc">IOC — fill or cancel</option>
                    <option value="Alo">ALO — post-only</option>
                  </select>
                </div>
              </>
            )}
          </>
        )}

        <div className="mb-4 rounded border border-border bg-[var(--muted)]/40 p-3 text-[12px] space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground">
              {orderType === "limit" ? "Sell at (limit)" : "Best bid"}
            </span>
            <span className="font-mono">
              {exitPx && Number.isFinite(exitPx) ? `${(exitPx * 100).toFixed(1)}¢` : "—"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">You receive</span>
            <span className="font-mono text-[var(--mint)] font-semibold">
              {projectedUsdh !== null ? `$${projectedUsdh.toFixed(2)} USDH` : "—"}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-1 mt-1">
            <span className="text-muted-foreground">Projected P&L</span>
            <span
              className={`font-mono ${projectedPnl === null ? "" : projectedPnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]"}`}
            >
              {projectedPnl === null
                ? "—"
                : `${projectedPnl >= 0 ? "+" : ""}$${projectedPnl.toFixed(2)}`}
            </span>
          </div>
        </div>

        {error && (
          <div className="mb-3 text-[11px] text-[var(--crimson)] bg-[var(--crimson)]/5 border border-[var(--crimson)]/30 rounded px-3 py-2">
            {error}
          </div>
        )}

        <button
          onClick={submit}
          disabled={busy || sellSize <= 0}
          className="w-full bg-[var(--crimson)] hover:bg-[var(--crimson)]/90 text-white rounded py-2.5 text-sm font-semibold uppercase tracking-[0.12em] disabled:opacity-50"
        >
          {busy ? "Selling..." : `Sell ${pct}%`}
        </button>
      </div>
    </div>
  );
}

function OpenOrdersTable({ orders }: { orders: OpenOrder[] }) {
  const { address } = useHlAgent();
  const { getSigningKey } = useAgentPin();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function cancel(targets: OpenOrder[]) {
    if (!address) return setErr("Connect wallet first");
    const a = getAgent(address as string);
    if (!a?.approved) return setErr("HL agent not approved");
    const key = targets.map((t) => t.oid).join(",");
    setBusy(key);
    setErr(null);
    try {
      const signingKey = await getSigningKey(address as string);
      const r = await fetch("/api/cancel-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          privateKey: signingKey,
          accountAddress: address,
          cancels: targets.map((t) => ({
            coin: t.coin,
            oid: t.oid,
            isBuilder: t.coin.includes(":"),
          })),
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "cancel failed");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (orders.length === 0) return <Empty msg="No open orders." />;

  // Group orders by coin for the per-coin cancel header.
  const byCoin = new Map<string, OpenOrder[]>();
  for (const o of orders) {
    if (!byCoin.has(o.coin)) byCoin.set(o.coin, []);
    byCoin.get(o.coin)!.push(o);
  }

  return (
    <>
      {err && (
        <div className="px-3 py-2 text-[11px] text-[var(--crimson)] border-b border-[var(--crimson)]/30 bg-[var(--crimson)]/5">
          {err}
        </div>
      )}
      <div className="flex justify-end px-3 py-2 border-b border-border/40">
        <button
          onClick={() => cancel(orders)}
          disabled={busy !== null}
          className="px-2.5 py-1 rounded text-[10px] uppercase tracking-[0.1em] bg-[var(--crimson)]/15 text-[var(--crimson)] hover:bg-[var(--crimson)]/25 disabled:opacity-50"
        >
          {busy === orders.map((o) => o.oid).join(",") ? "..." : `Cancel all (${orders.length})`}
        </button>
      </div>
      <table className="w-full font-mono text-xs">
        <thead className="text-[9px] uppercase tracking-[0.15em] text-muted-foreground/70 border-b border-border">
          <tr>
            <Th>Coin</Th>
            <Th>Type</Th>
            <Th>Side</Th>
            <Th align="right">Px</Th>
            <Th align="right">Size</Th>
            <Th>TIF</Th>
            <Th align="right"> </Th>
          </tr>
        </thead>
        <tbody>
          {[...byCoin.entries()].flatMap(([coin, list]) => {
            const isOutcome = coin.startsWith("+");
            const isXyz = coin.includes(":");
            const groupKey = list.map((o) => o.oid).join(",");
            return [
              list.length > 1 && (
                <tr key={`group-${coin}`} className="bg-[var(--muted)]/30">
                  <td colSpan={7} className="px-3 py-1.5 text-[10px] uppercase tracking-[0.15em] text-muted-foreground flex items-center justify-between">
                    <span>{coin} · {list.length} orders</span>
                    <button
                      onClick={() => cancel(list)}
                      disabled={busy !== null}
                      className="px-2 py-0.5 rounded text-[9px] uppercase tracking-[0.1em] bg-[var(--crimson)]/10 text-[var(--crimson)] hover:bg-[var(--crimson)]/20 disabled:opacity-50"
                    >
                      {busy === groupKey ? "..." : `Cancel ${coin}`}
                    </button>
                  </td>
                </tr>
              ),
              ...list.map((o) => {
                const isBuy = o.side === "B";
                const typeLabel = o.isPositionTpsl
                  ? o.orderType.includes("Take Profit") ? "TP" : "SL"
                  : o.isTrigger ? o.orderType.replace("Take Profit", "TP").replace("Stop", "SL")
                  : o.reduceOnly ? "Close (limit)"
                  : "Limit";
                const cancelKey = String(o.oid);
                return (
                  <tr key={o.oid} className="border-b border-border/40 hover:bg-[var(--mint)]/5">
                    <Td>
                      {isOutcome ? (
                        <Link
                          href={`/markets/${Math.floor(Number(coin.replace("+", "")) / 10)}`}
                          className="hover:text-[var(--mint)] transition-colors"
                        >
                          {coin}
                        </Link>
                      ) : (
                        <Link
                          href={`/perps/${encodeURIComponent(coin)}`}
                          className="inline-flex items-center gap-2 hover:text-[var(--mint)] transition-colors"
                        >
                          <AssetLogo ticker={coin} isBuilder={isXyz} size={16} />
                          <span>{coin}</span>
                        </Link>
                      )}
                    </Td>
                    <Td cls="text-muted-foreground text-[10px] uppercase tracking-[0.1em]">{typeLabel}</Td>
                    <Td cls={isBuy ? "text-[var(--mint)]" : "text-[var(--crimson)]"}>{isBuy ? "Buy" : "Sell"}</Td>
                    <Td align="right">
                      ${Number(o.isTrigger ? o.triggerPx : o.limitPx).toFixed(2)}
                    </Td>
                    <Td align="right">{Number(o.sz).toFixed(4)}</Td>
                    <Td cls="text-muted-foreground text-[10px]">{o.tif ?? "—"}</Td>
                    <Td align="right">
                      <button
                        onClick={() => cancel([o])}
                        disabled={busy !== null}
                        className="px-2 py-1 rounded text-[10px] uppercase tracking-[0.1em] bg-[var(--crimson)]/15 text-[var(--crimson)] hover:bg-[var(--crimson)]/25 disabled:opacity-50"
                      >
                        {busy === cancelKey ? "..." : "Cancel"}
                      </button>
                    </Td>
                  </tr>
                );
              }),
            ].filter(Boolean);
          })}
        </tbody>
      </table>
    </>
  );
}

function FillsTable({ fills }: { fills: UserFill[] }) {
  const { address } = useHlAgent();
  const handle = useReferralHandle(address);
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
          <Th align="right"> </Th>
        </tr>
      </thead>
      <tbody>
        {fills.map((f) => {
          const isBuy = f.side === "B";
          const pnl = Number(f.closedPnl);
          const pnlClass = pnl >= 0 ? "text-[var(--mint)]" : "text-[var(--crimson)]";
          const px = Number(f.px);
          const sz = Number(f.sz);
          const notional = px * sz;
          const pct = pnl !== 0 && notional > 0 ? (pnl / notional) * 100 : 0;
          const shareUrl = buildShareUrl({
            pnl,
            pct,
            asset: f.coin,
            side: f.dir.includes("Long") ? "LONG" : f.dir.includes("Short") ? "SHORT" : (isBuy ? "BUY" : "SELL"),
            exit: px,
            ctx: "trade",
            handle: handle ?? undefined,
          });
          return (
            <tr key={f.oid + ":" + f.time} className="border-b border-border/40 hover:bg-[var(--mint)]/5">
              <Td>
                {f.coin.startsWith("+") ? (
                  <Link
                    href={`/markets/${Math.floor(Number(f.coin.replace("+", "")) / 10)}`}
                    className="hover:text-[var(--mint)] transition-colors"
                  >
                    {f.coin}
                  </Link>
                ) : (
                  <Link
                    href={`/perps/${encodeURIComponent(f.coin)}`}
                    className="hover:text-[var(--mint)] transition-colors"
                  >
                    {f.coin}
                  </Link>
                )}
              </Td>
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
              <Td align="right">
                {pnl !== 0 && (
                  <Link
                    href={shareUrl}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.1em] text-muted-foreground hover:text-[var(--mint)] transition"
                    aria-label="Share P&L"
                  >
                    <Share2 className="size-3" />
                  </Link>
                )}
              </Td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Th({ children, align }: { children: React.ReactNode; align?: "right" }) {
  return <th className={`px-3 py-2 ${align === "right" ? "text-right" : "text-left"}`}>{children}</th>;
}
function Td({ children, align, cls }: { children: React.ReactNode; align?: "right"; cls?: string }) {
  return (
    <td className={`px-3 py-2 ${align === "right" ? "text-right" : "text-left"} tabular-nums ${cls ?? "text-foreground/90"}`}>
      {children}
    </td>
  );
}
function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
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
  return <span className="ml-1 text-[9px] opacity-70">{n}</span>;
}
function Empty({ msg }: { msg: string }) {
  return <div className="px-4 py-8 text-center text-muted-foreground/60 text-xs">{msg}</div>;
}
