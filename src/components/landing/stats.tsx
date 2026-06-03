// Aspirational stats with explicit caveat — no fake numbers.

export function Stats() {
  return (
    <section className="text-center space-y-6">
      <div className="text-[10px] uppercase tracking-[0.3em] text-[var(--mint)]">
        Targets · 2026
      </div>
      <div className="grid grid-cols-3 gap-6 max-w-3xl mx-auto term-card rounded-md py-7 px-6">
        <Stat value="$10M+" label="Volume target" />
        <Stat value="1,000+" label="Active traders" />
        <Stat value="100+" label="Outcome markets" />
      </div>
      <p className="text-[10px] text-muted-foreground/60 max-w-md mx-auto">
        Aspirational targets, not current numbers. get lyfe is a fresh build on
        Hyperliquid HIP-4 — these are what we&apos;re working toward in the next
        12 months.
      </p>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="space-y-1">
      <div className="text-3xl md:text-4xl font-semibold mint-text font-mono tabular-nums">
        {value}
      </div>
      <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
        {label}
      </div>
    </div>
  );
}
