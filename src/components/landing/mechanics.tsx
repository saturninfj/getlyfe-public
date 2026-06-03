// Trading mechanics diagram — 3-step visual: pick → buy → settle.
// Server component, all static.

import { ArrowRight, Coins, MousePointerClick, ShieldCheck } from "lucide-react";

export function Mechanics() {
  return (
    <section className="space-y-8">
      <div className="text-center space-y-1 max-w-2xl mx-auto">
        <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)]">
          The mechanics
        </div>
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">
          See it. Size it. Settle it.
        </h2>
        <p className="text-sm text-muted-foreground pt-2">
          Every market is a binary contract that settles to $1 (winning side) or
          $0 (losing side). You buy shares between $0–$1; the price is the
          market&apos;s implied probability.
        </p>
      </div>

      {/* Diagram */}
      <div className="grid md:grid-cols-[1fr_auto_1fr_auto_1fr] gap-4 items-stretch max-w-5xl mx-auto">
        <Step
          n="01"
          icon={<MousePointerClick className="size-4 text-[var(--mint)]" />}
          title="Pick a side"
          body="Will BTC be ≥ $78,213 at 06:00 UTC? Browse all live markets."
          mock={
            <div className="text-xs space-y-1.5 font-mono mt-2">
              <div className="flex justify-between text-muted-foreground">
                <span>YES</span>
                <span className="text-[var(--mint)]">35.5¢</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>NO</span>
                <span className="text-[var(--crimson)]">64.5¢</span>
              </div>
            </div>
          }
        />
        <Arrow />
        <Step
          n="02"
          icon={<Coins className="size-4 text-[var(--mint)]" />}
          title="Size the position"
          body="Enter shares; total USDC cost previews instantly with fee."
          mock={
            <div className="text-xs space-y-1.5 font-mono mt-2">
              <div className="flex justify-between text-muted-foreground">
                <span>Shares</span>
                <span className="text-foreground">50</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Pay</span>
                <span className="text-[var(--mint)]">$17.78</span>
              </div>
            </div>
          }
        />
        <Arrow />
        <Step
          n="03"
          icon={<ShieldCheck className="size-4 text-[var(--mint)]" />}
          title="Auto-settle"
          body="Mark-price interpolation at expiry. Winners get $1/share. No oracle disputes."
          mock={
            <div className="text-xs space-y-1.5 font-mono mt-2">
              <div className="flex justify-between text-muted-foreground">
                <span>If YES wins</span>
                <span className="text-[var(--mint)]">+$32.22</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>If NO wins</span>
                <span className="text-[var(--crimson)]">−$17.78</span>
              </div>
            </div>
          }
        />
      </div>
    </section>
  );
}

function Step({
  n,
  icon,
  title,
  body,
  mock,
}: {
  n: string;
  icon: React.ReactNode;
  title: string;
  body: string;
  mock?: React.ReactNode;
}) {
  return (
    <div className="term-card rounded-md p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex size-8 items-center justify-center rounded bg-[var(--mint)]/10 border border-[var(--mint)]/20">
          {icon}
        </div>
        <span className="font-mono text-xs text-muted-foreground">{n}</span>
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="text-xs text-muted-foreground leading-relaxed">{body}</p>
      {mock && (
        <div className="border-t border-border pt-3">{mock}</div>
      )}
    </div>
  );
}

function Arrow() {
  return (
    <div className="hidden md:flex items-center justify-center text-[var(--mint)]/60">
      <ArrowRight className="size-5" />
    </div>
  );
}
