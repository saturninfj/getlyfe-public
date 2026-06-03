import type { Metadata } from "next";
import {
  DocBody,
  DocPageHeader,
  DocSection,
  RelatedLinks,
} from "@/components/docs/page-shell";
import { VideoPlaceholder } from "@/components/docs/video-placeholder";
import { Step, Steps } from "@/components/docs/step";
import { Callout } from "@/components/docs/callout";

export const metadata: Metadata = {
  title: "Pro mode — Docs",
  description:
    "Orderbook, limit orders, TP/SL, reduce-only, and post-only ALO orders on get lyfe Pro mode.",
};

export default function ProTradingPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Pro mode (orderbook + limits)"
        audience="Advanced"
        intro="Pro mode exposes the full trading surface: live orderbook, limit and market orders, TP/SL configuration, reduce-only, and post-only flags."
      />

      <VideoPlaceholder title="Pro mode walkthrough (5 min)" youtubeId="Z1I44_c0zM0" />

      <DocSection title="Switching to Pro">
        <p>
          Toggle Lite/Pro from the top nav (mode switcher) or{" "}
          <strong>Settings → Display</strong>. Pro stays sticky across
          sessions until you switch back.
        </p>
        <p>
          Pro uses a darker, denser layout with the orderbook visible at all
          times. Better on desktop; usable but tight on mobile.
        </p>
      </DocSection>

      <DocSection title="The orderbook">
        <p>
          The orderbook shows every open limit order in the market, grouped
          by price level. <strong>Bids</strong> (buyers) on the green side,{" "}
          <strong>asks</strong> (sellers) on the red side. The gap in the
          middle is the <strong>spread</strong>.
        </p>
        <p>
          Reading it: a fat green wall just below current price = strong
          buy interest, hard to push price down. A thin book on both sides =
          low liquidity, market orders will slip.
        </p>
      </DocSection>

      <DocSection title="Order types">
        <ul className="space-y-3 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Market</strong> — buy/sell at whatever the best
            available price is, right now. Fills instantly. Pays taker fee.
          </li>
          <li>
            <strong>Limit</strong> — set a specific price; the order only
            fills at that price or better. Can sit on the book forever (or
            until you cancel). Pays maker fee (or earns rebate).
          </li>
          <li>
            <strong>Stop-market</strong> — triggers a market order when
            price hits your trigger. Used for stop-losses.
          </li>
          <li>
            <strong>Stop-limit</strong> — triggers a limit order at a
            specified price when trigger hits. More control, but can miss
            fast moves.
          </li>
        </ul>
      </DocSection>

      <DocSection title="TP / SL configuration">
        <Steps>
          <Step n={1}>
            In the trade panel, expand <strong>Advanced &amp; brackets</strong>.
          </Step>
          <Step n={2}>
            Enable <strong>Take Profit</strong>. Set the target price or %
            gain. When price hits, position closes at market.
          </Step>
          <Step n={3}>
            Enable <strong>Stop Loss</strong>. Set the max-loss price or %.
            When price hits, position closes at market.
          </Step>
          <Step n={4}>
            Both fire as <strong>reduce-only</strong> by default — they
            can&apos;t accidentally open a new opposite-side position.
          </Step>
        </Steps>
      </DocSection>

      <DocSection title="Flags">
        <ul className="space-y-3 list-disc pl-5 marker:text-[var(--mint)]">
          <li>
            <strong>Reduce-only</strong> — order can only reduce or close
            your existing position. Prevents flips. Use when you want a
            certain exit and not a new direction.
          </li>
          <li>
            <strong>Post-only (ALO &mdash; Add Liquidity Only)</strong> — limit
            order that&apos;s rejected if it would cross the book and fill
            immediately. Guarantees maker fee/rebate. Useful for fee-aware
            market makers and large passive bids.
          </li>
          <li>
            <strong>IOC (Immediate or Cancel)</strong> — fill whatever can
            fill instantly, cancel the rest.
          </li>
          <li>
            <strong>GTC (Good Till Canceled)</strong> — sits on the book
            until you cancel or it fills. Default for limit orders.
          </li>
        </ul>
      </DocSection>

      <Callout type="tip" title="Post-only for big orders">
        If you&apos;re placing a sizeable bid, use post-only. Worst case
        it&apos;s rejected and you re-price; best case you earn the maker
        rebate and avoid slippage.
      </Callout>

      <Callout type="warn" title="Stop orders aren&apos;t guaranteed">
        Stop-market triggers convert to market orders, which slip in fast
        moves. In a gap (e.g. weekend stock open, sudden news), your fill
        can be meaningfully worse than your stop price. Size accordingly.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/trading/lite", label: "Lite mode" },
          {
            href: "/docs/trading/builder-fee",
            label: "Builder fee + maker rebates",
          },
          { href: "/docs/glossary", label: "Glossary" },
        ]}
      />
    </DocBody>
  );
}
