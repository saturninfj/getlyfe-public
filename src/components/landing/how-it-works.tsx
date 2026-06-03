import { Wallet, TrendingUp, CheckCircle2 } from "lucide-react";

/** Three-step explainer for new users.
 *  Adapts to both Lite + Pro modes via CSS vars. */
export function HowItWorks() {
  return (
    <section className="space-y-6">
      <div className="text-center space-y-2 max-w-xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--mint)]/30 bg-[var(--mint)]/8 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-[var(--mint)]">
          How it works in 3 steps
        </div>
        <h2 className="text-2xl md:text-3xl font-semibold tracking-tight">
          Three steps. No middleman.
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Step
          n={1}
          icon={<Wallet className="size-5" />}
          title="Sign in"
          body="Email, Google, or wallet. Takes seconds. We never touch your money — you hold the keys."
        />
        <Step
          n={2}
          icon={<TrendingUp className="size-5" />}
          title="Trade"
          body="Pick what you want — crypto, stocks, oil, gold, or bet on real events. Your loss caps at what you put in."
        />
        <Step
          n={3}
          icon={<CheckCircle2 className="size-5" />}
          title="Get paid"
          body="Win and USDC lands in your wallet automatically. No claim button, no waiting."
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
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="term-card hover-mint rounded-2xl p-6 flex flex-col gap-4 relative overflow-hidden">
      {/* Big step number watermark */}
      <div
        aria-hidden
        className="absolute -top-2 -right-1 text-[6rem] font-bold leading-none tracking-tight opacity-[0.05] select-none pointer-events-none"
        style={{ color: "var(--mint)" }}
      >
        {n}
      </div>
      <div className="relative flex items-center gap-3">
        <div className="size-10 rounded-lg border border-[var(--mint)]/30 bg-[var(--mint)]/8 text-[var(--mint)] flex items-center justify-center">
          {icon}
        </div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-mono">
          Step {n}
        </div>
      </div>
      <h3 className="relative text-lg font-semibold tracking-tight">
        {title}
      </h3>
      <p className="relative text-sm text-muted-foreground leading-relaxed">
        {body}
      </p>
    </div>
  );
}
