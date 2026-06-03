"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Activity,
  Smartphone,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { fetchBuilderPerpMetaAndCtxs } from "@/lib/hl-api";
import { useHlAgent } from "@/lib/use-hl-agent";
import { AssetLogo } from "@/components/asset-logo";

/** Bento Grid hero — anchors the redesigned landing page.
 *  Headline narrative: self-custody on Hyperliquid.
 *  Adapts to lite/pro mode via globals.css variables; no per-mode logic here. */
// Tickers featured in the hero live-pulse card. Each must exist in HL's
// xyz HIP-3 dex (trade.xyz tokenized stocks/commodities/indices).
const HERO_TICKERS = ["SP500", "NVDA", "SPCX", "CL"] as const;
type HeroTicker = (typeof HERO_TICKERS)[number];

export function HeroBento() {
  const { ready, isAuthHydrating } = useHlAgent();
  const [prices, setPrices] = useState<Record<HeroTicker, number | null>>({
    SP500: null,
    NVDA: null,
    SPCX: null,
    CL: null,
  });

  // Primary CTA routes to setup if user isn't ready (no agent / not connected),
  // otherwise straight to markets. Avoids the "click trade → dead end" trap.
  // While wagmi is rehydrating from persisted session we don't yet know which
  // bucket the user falls into — default to the authenticated copy so the
  // label doesn't flip mid-refresh. Either link is safe to render early.
  const ctaHref = ready || isAuthHydrating ? "/markets" : "/settings";
  const ctaLabel = ready || isAuthHydrating ? "Start trading" : "Get started";

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [meta, ctxs] = await fetchBuilderPerpMetaAndCtxs("xyz");
        if (!alive) return;
        const pick = (sym: HeroTicker): number | null => {
          const i = meta.universe.findIndex((u) => u.name === `xyz:${sym}`);
          if (i < 0) return null;
          const raw = ctxs[i]?.midPx ?? ctxs[i]?.markPx;
          const n = raw ? parseFloat(raw) : NaN;
          return Number.isFinite(n) ? n : null;
        };
        setPrices({
          SP500: pick("SP500"),
          NVDA: pick("NVDA"),
          SPCX: pick("SPCX"),
          CL: pick("CL"),
        });
      } catch {}
    }
    load();
    const t = setInterval(load, 8_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 lg:pt-10">
      {/* HEADLINE + CTA — spans 8 cols on desktop, full width on Lite/mobile.
          min-h shrinks in narrow column so the hero doesn't feel like a wall. */}
      <div className="lg:col-span-8 term-card rounded-2xl p-6 lg:p-10 flex flex-col justify-between min-h-[260px] lg:min-h-[380px] relative overflow-hidden">
        {/* Animated mint blob — slow pulse for ambient motion */}
        <div
          aria-hidden
          className="hero-glow absolute -top-32 -right-32 size-96 rounded-full blur-3xl pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, var(--mint) 0%, transparent 65%)",
          }}
        />
        <div className="relative space-y-4">
          <h1
            className="font-display text-[2.5rem] sm:text-5xl md:text-6xl lg:text-7xl font-bold leading-[0.95] tracking-tight"
            style={{ letterSpacing: "-0.02em" }}
          >
            {["Trade", "anything,", "anytime,", "anywhere."].map((w, i) => (
              <span
                key={w}
                className={`kinetic-word ${
                  i === 3 ? "mint-shimmer" : ""
                } mr-3 lg:mr-4`}
                style={{ animationDelay: `${100 + i * 140}ms` }}
              >
                {w}
              </span>
            ))}
          </h1>
          <p className="text-sm md:text-base lg:text-lg text-muted-foreground leading-relaxed max-w-md kinetic-word"
             style={{ animationDelay: "700ms" }}>
            Trade stocks, gold, crypto. Bet on whether BTC hits $100k or who
            wins the election. No ID, no middleman — just you and the market.
          </p>
        </div>
        <div className="relative flex items-center pt-6 kinetic-word"
             style={{ animationDelay: "900ms", gap: "2.5rem", display: "flex" }}>
          <Link
            href={ctaHref}
            className="btn-mint inline-flex items-center gap-2 rounded-md px-5 py-3 text-sm uppercase tracking-[0.15em]"
          >
            {ctaLabel} <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/perps"
            className="inline-flex items-center gap-2 rounded-md border border-border px-5 py-3 text-sm uppercase tracking-[0.15em] text-foreground/80 hover:text-foreground hover:border-[var(--mint)]/40 transition"
          >
            Explore perps
          </Link>
        </div>
      </div>

      {/* LIVE PULSE — spans 4 cols on desktop. Tighter min-h in narrow. */}
      <div className="lg:col-span-4 term-card rounded-2xl p-5 lg:p-6 flex flex-col gap-3 lg:gap-4 min-h-[220px] lg:min-h-[380px]">
        <div className="flex items-center justify-end">
          <Activity className="size-3.5 text-[var(--mint)]" />
        </div>
        <div className="flex flex-col gap-2.5 flex-1 justify-center">
          {HERO_TICKERS.map((t) => (
            <PriceRow key={t} label={t} price={prices[t]} />
          ))}
        </div>
        <div className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground/60 font-mono text-center pt-2 border-t border-border">
          Updates every 8s · No login
        </div>
      </div>

      {/* BENTO CARDS — 4 across on desktop */}
      <BentoCard
        icon={<TrendingUp className="size-4" />}
        eyebrow="Predict"
        title="Bet on real events"
        body="Will BTC hit $100k by Friday? Will ETH flip BTC? Pick yes or no. Win money if you're right — never lose more than you put in."
        href="/markets"
        cta="See live questions"
        className="lg:col-span-3"
      />
      <BentoCard
        icon={<Activity className="size-4" />}
        eyebrow="Trade"
        title="Multiply your bet on any price"
        body="BTC, NVDA, oil, gold — bet on the move. Multiply up to 50× when you're confident."
        href="/perps"
        cta="Browse markets"
        className="lg:col-span-3"
      />
      <BentoCard
        icon={<Smartphone className="size-4" />}
        eyebrow="Mobile"
        title="Same account, in your pocket"
        body="iPhone and Android apps coming. Log in once, trade anywhere — phone, laptop, same wallet."
        href="#"
        cta="Get notified"
        className="lg:col-span-3"
        soon
      />
      <BentoCard
        icon={<ShieldCheck className="size-4" />}
        eyebrow="Easy start"
        title="Sign up with email"
        body="No ID check, no waitlist, no exchange account. Email or Google login — start in seconds."
        href="/deposit"
        cta="Start now"
        className="lg:col-span-3"
      />
    </section>
  );
}

function PriceRow({ label, price }: { label: string; price: number | null }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-2 last:border-0">
      <div className="flex items-center gap-2 min-w-0">
        <AssetLogo ticker={label} isBuilder size={22} className="shrink-0" />
        <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </span>
      </div>
      <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
        {price === null
          ? "—"
          : `$${price.toLocaleString("en-US", {
              maximumFractionDigits: price < 10 ? 4 : price < 1000 ? 2 : 0,
            })}`}
      </span>
    </div>
  );
}

function BentoCard({
  icon,
  eyebrow,
  title,
  body,
  href,
  cta,
  className = "",
  external = false,
  soon = false,
}: {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  body: string;
  href: string;
  cta: string;
  className?: string;
  external?: boolean;
  soon?: boolean;
}) {
  const head = (
    <div className="flex items-center justify-between">
      <div className="inline-flex items-center gap-2 text-[var(--mint)]">
        {icon}
        <span className="text-[10px] uppercase tracking-[0.2em]">
          {eyebrow}
        </span>
      </div>
      {soon ? (
        <span className="inline-flex items-center rounded-full border border-[var(--mint)]/30 bg-[var(--mint)]/10 px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-[var(--mint)] font-semibold">
          Soon
        </span>
      ) : (
        <ArrowRight className="size-3.5 text-muted-foreground group-hover:text-[var(--mint)] group-hover:translate-x-0.5 transition" />
      )}
    </div>
  );

  const body_ = (
    <>
      <h3 className="text-xl font-semibold leading-tight tracking-tight">
        {title}
      </h3>
      <p className="text-sm text-muted-foreground leading-relaxed flex-1">
        {body}
      </p>
      {!soon && (
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/80 group-hover:text-[var(--mint)] transition">
          {cta} →
        </div>
      )}
    </>
  );

  // 'soon' cards render as a static div — no link, no hover, no click.
  if (soon) {
    return (
      <div
        className={`term-card rounded-2xl p-6 flex flex-col gap-4 min-h-[200px] ${className}`}
      >
        {head}
        {body_}
      </div>
    );
  }

  const linkProps = external
    ? { target: "_blank", rel: "noopener noreferrer" }
    : {};
  return (
    <Link
      href={href}
      {...linkProps}
      className={`term-card group rounded-2xl p-6 flex flex-col gap-4 min-h-[200px] transition hover:border-[var(--mint)]/40 ${className}`}
    >
      {head}
      {body_}
    </Link>
  );
}
