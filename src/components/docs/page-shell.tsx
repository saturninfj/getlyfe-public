import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AudienceBadge, type Audience } from "./audience-badge";

export function DocPageHeader({
  title,
  audience,
  intro,
}: {
  title: string;
  audience: Audience;
  intro: string;
}) {
  return (
    <header className="space-y-4">
      <AudienceBadge audience={audience} />
      <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-base text-muted-foreground leading-relaxed">
        {intro}
      </p>
    </header>
  );
}

export function DocSection({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      {title && (
        <h2 className="text-xl md:text-2xl font-semibold tracking-tight">
          {title}
        </h2>
      )}
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground [&_strong]:font-semibold">
        {children}
      </div>
    </section>
  );
}

export function DocProse({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground [&_strong]:font-semibold">
      {children}
    </div>
  );
}

export function RelatedLinks({
  links,
}: {
  links: { href: string; label: string }[];
}) {
  return (
    <section className="mt-12 space-y-3 border-t border-border pt-8">
      <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
        Related
      </div>
      <ul className="space-y-1.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="group inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-[var(--mint)] transition-colors"
            >
              <span>{l.label}</span>
              <ArrowRight
                className="size-3.5 opacity-0 transition-all group-hover:opacity-100 group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DocBody({ children }: { children: React.ReactNode }) {
  return <div className="space-y-10 pb-4">{children}</div>;
}
