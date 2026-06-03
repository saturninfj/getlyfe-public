// Server component: render trader's outcome token holdings as compact pills.

type Position = { coin: string; size: number; entryNtl: number };

export function Positions({ positions }: { positions: Position[] }) {
  if (positions.length === 0) {
    return <span className="text-muted-foreground/60">—</span>;
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      {positions.slice(0, 4).map((p) => {
        // encoding = 10*outcome + side. side 1 = YES, side 0 = NO
        const enc = Number(p.coin.replace("+", ""));
        const isYes = enc % 2 === 0;
        const accent = isYes
          ? "border-[var(--mint)]/40 text-[var(--mint)] bg-[var(--mint)]/5"
          : "border-rose-500/40 text-rose-300 bg-rose-500/5";
        const label = isYes ? "YES" : "NO";
        return (
          <span
            key={p.coin}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] ${accent}`}
            title={`${p.coin} entry ntl $${p.entryNtl.toFixed(2)}`}
          >
            <span className="opacity-70">{label}</span>
            <span>{p.size.toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
          </span>
        );
      })}
      {positions.length > 4 && (
        <span className="text-[10px] text-muted-foreground">
          +{positions.length - 4}
        </span>
      )}
    </div>
  );
}
