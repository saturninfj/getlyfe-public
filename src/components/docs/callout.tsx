import { Info, AlertTriangle, Lightbulb, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type CalloutType = "info" | "warn" | "tip" | "important";

const STYLES: Record<
  CalloutType,
  { box: string; icon: string; label: string; Icon: typeof Info }
> = {
  info: {
    box: "border-blue-400/30 bg-blue-500/5",
    icon: "text-blue-300",
    label: "Info",
    Icon: Info,
  },
  warn: {
    box: "border-amber-400/30 bg-amber-500/5",
    icon: "text-amber-300",
    label: "Heads up",
    Icon: AlertTriangle,
  },
  tip: {
    box: "border-[var(--mint)]/30 bg-[var(--mint)]/5",
    icon: "text-[var(--mint)]",
    label: "Tip",
    Icon: Lightbulb,
  },
  important: {
    box: "border-rose-400/30 bg-rose-500/5",
    icon: "text-rose-300",
    label: "Important",
    Icon: AlertCircle,
  },
};

export function Callout({
  type = "info",
  title,
  children,
}: {
  type?: CalloutType;
  title?: string;
  children: React.ReactNode;
}) {
  const s = STYLES[type];
  const Icon = s.Icon;
  return (
    <div
      className={cn(
        "flex gap-3 rounded-lg border px-4 py-3 text-sm",
        s.box,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", s.icon)} aria-hidden />
      <div className="space-y-1 leading-relaxed">
        <div
          className={cn(
            "text-[10px] font-semibold uppercase tracking-[0.2em]",
            s.icon,
          )}
        >
          {title ?? s.label}
        </div>
        <div className="text-foreground/90 [&_strong]:font-semibold">
          {children}
        </div>
      </div>
    </div>
  );
}
