import { cn } from "@/lib/utils";

export function Step({
  n,
  children,
  className,
}: {
  n: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-3", className)}>
      <div
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--mint)]/10 text-xs font-semibold text-[var(--mint)] ring-1 ring-[var(--mint)]/30"
        aria-hidden
      >
        {n}
      </div>
      <div className="pt-0.5 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground [&_strong]:font-semibold">
        {children}
      </div>
    </div>
  );
}

export function Steps({ children }: { children: React.ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}
