import { cn } from "@/lib/utils";

export type Audience = "Newbie" | "Advanced" | "Both";

const STYLES: Record<Audience, string> = {
  Newbie: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/20",
  Advanced: "bg-violet-500/15 text-violet-300 ring-violet-400/20",
  Both: "bg-blue-500/15 text-blue-300 ring-blue-400/20",
};

export function AudienceBadge({
  audience,
  className,
}: {
  audience: Audience;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] ring-1 ring-inset",
        STYLES[audience],
        className,
      )}
    >
      <span
        className={cn(
          "inline-block size-1.5 rounded-full",
          audience === "Newbie" && "bg-emerald-300",
          audience === "Advanced" && "bg-violet-300",
          audience === "Both" && "bg-blue-300",
        )}
      />
      {audience}
    </span>
  );
}
