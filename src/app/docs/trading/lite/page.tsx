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
  title: "Lite mode — Docs",
  description:
    "Open and close perp positions on get lyfe Lite mode — the simple flow for newcomers.",
};

export default function LiteTradingPage() {
  return (
    <DocBody>
      <DocPageHeader
        title="Lite mode (open & close perps)"
        audience="Newbie"
        intro="Lite is the streamlined trading flow: pick asset, pick direction, pick size, click. No orderbook, no order types to learn."
      />

      <VideoPlaceholder title="Your first trade on Lite mode (90 seconds)" youtubeId="9NN2XB_ANmA" />

      <DocSection title="When to use Lite">
        <ul className="space-y-2 list-disc pl-5 marker:text-[var(--mint)]">
          <li>First-time traders</li>
          <li>Mobile trading</li>
          <li>Simple directional bets</li>
          <li>You don&apos;t care about limit orders or slippage tuning</li>
        </ul>
        <p>
          If you want orderbook, limit orders, TP/SL configuration, or
          reduce-only flags — use <strong>Pro mode</strong> instead.
        </p>
      </DocSection>

      <DocSection title="Opening a position">
        <Steps>
          <Step n={1}>
            From the home screen, tap the asset you want to trade (BTC, ETH,
            NVDA, gold, etc.). The Lite trade panel slides up.
          </Step>
          <Step n={2}>
            Pick <strong>Long</strong> (price goes up = you win) or{" "}
            <strong>Short</strong> (price goes down = you win).
          </Step>
          <Step n={3}>
            Enter the <strong>$ amount</strong> of margin you want to commit.
            Min $5. Whole numbers fine, decimals fine.
          </Step>
          <Step n={4}>
            Adjust <strong>leverage</strong> with the slider. Lower leverage
            = lower liquidation risk. Default is conservative; only crank it
            up if you know what you&apos;re doing.
          </Step>
          <Step n={5}>
            Review the preview: notional size, entry price (best market),
            liquidation price, fees.
          </Step>
          <Step n={6}>
            Tap <strong>Open Long</strong> or <strong>Open Short</strong>.
            The order routes as a market order via the agent — no signature
            popup, fills in &lt;1 second.
          </Step>
          <Step n={7}>
            See your position appear in <strong>Portfolio → Positions</strong>{" "}
            with live PnL.
          </Step>
        </Steps>
      </DocSection>

      <DocSection title="Closing a position">
        <Steps>
          <Step n={1}>
            Open <strong>Portfolio</strong> and tap the position you want to
            close.
          </Step>
          <Step n={2}>
            Choose <strong>Close 100%</strong> for a full exit, or{" "}
            <strong>Partial</strong> to scale out (25 / 50 / 75 / custom %).
          </Step>
          <Step n={3}>
            Confirm. The opposite market order fires. Realized PnL hits your
            balance instantly.
          </Step>
        </Steps>
      </DocSection>

      <Callout type="tip" title="Pro tip">
        Partial closes are great for taking profit in tranches — close 50%
        at your first target, leave the rest running with a moved-up stop.
        Manual version of a trailing TP.
      </Callout>

      <Callout type="warn" title="Leverage isn&apos;t free">
        Higher leverage = closer liquidation price. A 50× leveraged BTC long
        gets liquidated on a ~2% drawdown. Be honest about your risk
        tolerance.
      </Callout>

      <RelatedLinks
        links={[
          { href: "/docs/trading/pro", label: "Pro mode (orderbook + limits)" },
          {
            href: "/docs/trading/builder-fee",
            label: "How the builder fee works",
          },
          { href: "/docs/glossary", label: "Glossary (leverage, liquidation, etc.)" },
        ]}
      />
    </DocBody>
  );
}
