import type { Metadata } from "next";
import {
  DocBody,
  DocPageHeader,
  RelatedLinks,
} from "@/components/docs/page-shell";

export const metadata: Metadata = {
  title: "Glossary — Docs",
  description:
    "Plain-English definitions of crypto + trading terms you'll see on get lyfe.",
};

type TermDef = { term: string; def: React.ReactNode };

const TERMS: TermDef[] = [
  {
    term: "Perp (Perpetual future)",
    def: "A derivative that tracks the spot price of an asset without an expiry date. You can go long or short with leverage. Funding payments between longs and shorts keep the price tethered to spot.",
  },
  {
    term: "Leverage",
    def: "Borrowed exposure. 10× leverage means $100 of margin controls $1,000 of position. Bigger gains and losses, both scaled by the leverage factor.",
  },
  {
    term: "Long / Short",
    def: "Long = bet price goes up. Short = bet price goes down. On a perp, both work the same way mechanically.",
  },
  {
    term: "Margin",
    def: "The collateral you put up to open a position. If the trade goes against you and your margin runs low, you get liquidated.",
  },
  {
    term: "Liquidation",
    def: "Forced close of your position by the exchange when your margin can't cover the loss. You lose your margin (or most of it). Lower leverage = lower liquidation risk.",
  },
  {
    term: "TP / SL (Take Profit / Stop Loss)",
    def: "Pre-set exit orders. TP closes the position at a profit target; SL closes at a max-loss limit. Both work as triggers — set once, fire when price hits.",
  },
  {
    term: "Funding rate",
    def: "Periodic payment between longs and shorts on a perp to keep it pinned to spot price. If funding is +0.01%/hr, longs pay shorts. Can flip negative.",
  },
  {
    term: "Orderbook",
    def: "The list of all open buy (bid) and sell (ask) orders at each price level. Pro mode shows you the live book; Lite mode hides it for simplicity.",
  },
  {
    term: "Limit order vs Market order",
    def: "Market = buy/sell at whatever the current best price is, fills instantly. Limit = buy/sell only at a specific price or better, fills only when the market reaches you.",
  },
  {
    term: "Builder fee",
    def: "A fee paid to the app routing your order (in this case, get lyfe). Hyperliquid charges its own fee on top. get lyfe's builder fee is 0.05% — see the builder fee doc.",
  },
  {
    term: "USDC",
    def: "A US dollar-backed stablecoin issued by Circle. The default collateral on Hyperliquid perps. On get lyfe, deposits and withdrawals are in USDC on Arbitrum.",
  },
  {
    term: "USDH",
    def: "Hyperliquid's native stablecoin, used for spot trading (including prediction markets). get lyfe auto-routes between USDC and USDH so you usually don't think about it.",
  },
  {
    term: "Self-custody",
    def: "You hold the keys to your funds. No company can move them without your authorization. get lyfe is self-custodial — your USDC sits in a Privy-managed embedded wallet you control.",
  },
  {
    term: "Agent (HL agent)",
    def: "A scoped, throwaway signing key that lets the platform place orders on your behalf without prompting you for a signature each time. Expires after 180 days, revocable any time.",
  },
  {
    term: "PIN",
    def: "A 6-digit code you set on signup. Used to encrypt the agent key locally. Not a recovery seed — losing it just means re-signing the agent next session.",
  },
  {
    term: "Prediction market",
    def: "A market where shares pay $1 if a real-world event happens (YES) and $0 if it doesn't (NO). Price = market-implied probability. e.g. NO trading at $0.30 implies ~30% chance the event doesn't happen.",
  },
  {
    term: "Unified Account",
    def: "A Hyperliquid feature that pools perp and spot collateral into one balance. Simplifies margining but has trade-offs — see the unified account doc.",
  },
  {
    term: "Slippage",
    def: "The difference between the price you expected and what you actually got. Larger orders into thin liquidity = more slippage.",
  },
  {
    term: "Maker / Taker",
    def: "Maker = adds liquidity to the book (a resting limit order). Taker = removes liquidity (a market or marketable order). Hyperliquid rebates makers.",
  },
];

export default function GlossaryPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Glossary"
        audience="Newbie"
        intro="Plain-English definitions of the crypto + trading terms you'll bump into. Skim, bookmark, come back."
      />

      <dl className="space-y-5">
        {TERMS.map(({ term, def }) => (
          <div
            key={term}
            className="border-b border-border pb-5 last:border-b-0"
          >
            <dt className="text-base font-semibold text-foreground">{term}</dt>
            <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {def}
            </dd>
          </div>
        ))}
      </dl>

      <RelatedLinks
        links={[
          { href: "/docs/what-is-get-lyfe", label: "What is get lyfe?" },
          { href: "/docs/trading/lite", label: "Open your first trade (Lite mode)" },
          { href: "/docs/trading/pro", label: "Pro mode (orderbook + limits)" },
        ]}
      />
    </DocBody>
  );
}
