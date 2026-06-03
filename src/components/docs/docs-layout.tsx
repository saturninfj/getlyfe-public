"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

type DocLink = { href: string; label: string };
type DocSection = { title: string; links: DocLink[] };

export const DOCS_NAV: DocSection[] = [
  {
    title: "Getting Started",
    links: [
      { href: "/docs", label: "Overview" },
      { href: "/docs/what-is-get-lyfe", label: "What is get lyfe?" },
      { href: "/docs/sign-up", label: "How to sign up" },
      { href: "/docs/self-custody", label: "Self-custody explained" },
      { href: "/docs/glossary", label: "Glossary" },
    ],
  },
  {
    title: "Money Flow",
    links: [
      { href: "/docs/deposit", label: "Deposit USDC" },
      { href: "/docs/withdraw", label: "Withdraw USDC" },
      { href: "/docs/usdc-usdh-swap", label: "USDC ↔ USDH swap" },
      { href: "/docs/unified-account", label: "Unified Account" },
    ],
  },
  {
    title: "Trading",
    links: [
      { href: "/docs/trading/lite", label: "Lite mode" },
      { href: "/docs/trading/pro", label: "Pro mode" },
      { href: "/docs/trading/predict", label: "Prediction markets" },
      { href: "/docs/trading/builder-fee", label: "Builder fee" },
    ],
  },
  {
    title: "Advanced",
    links: [
      { href: "/docs/hl-agent", label: "HL agent system" },
      { href: "/docs/wallet-security", label: "Wallet security" },
      { href: "/docs/troubleshooting", label: "Troubleshooting" },
    ],
  },
  {
    title: "Rewards",
    links: [
      { href: "/docs/referral", label: "Referral program" },
      { href: "/docs/leaderboard", label: "Leaderboard" },
    ],
  },
  {
    title: "Press & Partners",
    links: [
      { href: "/docs/brand", label: "Brand kit" },
    ],
  },
];

function findCurrent(pathname: string): {
  section?: DocSection;
  link?: DocLink;
} {
  for (const section of DOCS_NAV) {
    const link = section.links.find((l) => l.href === pathname);
    if (link) return { section, link };
  }
  return {};
}

function Breadcrumb({ pathname }: { pathname: string }) {
  const { section, link } = findCurrent(pathname);
  if (!section || !link) return null;
  const isIndex = link.href === "/docs";
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground"
    >
      <Link href="/docs" className="hover:text-[var(--mint)] transition-colors">
        Docs
      </Link>
      {!isIndex && (
        <>
          <ChevronRight className="size-3 opacity-50" aria-hidden />
          <span>{section.title}</span>
          <ChevronRight className="size-3 opacity-50" aria-hidden />
          <span className="text-foreground/80">{link.label}</span>
        </>
      )}
    </nav>
  );
}

function SidebarContent({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="space-y-7">
      {DOCS_NAV.map((section) => (
        <div key={section.title} className="space-y-2">
          <div className="px-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            {section.title}
          </div>
          <ul className="space-y-0.5">
            {section.links.map((link) => {
              const active = pathname === link.href;
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={onNavigate}
                    className={cn(
                      "block rounded-md px-2 py-1.5 text-sm transition-colors",
                      active
                        ? "bg-[var(--mint)]/10 text-[var(--mint)] font-medium"
                        : "text-muted-foreground hover:bg-card hover:text-foreground",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/docs";
  const [mobileOpen, setMobileOpen] = useState(false);

  // Lock scroll when mobile drawer open
  useEffect(() => {
    if (mobileOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [mobileOpen]);

  return (
    <div className="mx-auto w-full max-w-7xl px-1 py-6 md:py-10">
      {/* Mobile top bar — hamburger + breadcrumb */}
      <div className="md:hidden mb-4 flex items-center justify-between gap-3">
        <Breadcrumb pathname={pathname} />
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open docs navigation"
          className="flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground hover:border-[var(--mint)]/40"
        >
          <Menu className="size-4" />
        </button>
      </div>

      <div className="md:grid md:grid-cols-[14rem_1fr] md:gap-10 lg:grid-cols-[16rem_1fr] lg:gap-14">
        {/* Sidebar (desktop) */}
        <aside className="hidden md:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pb-10 pr-2">
            <SidebarContent pathname={pathname} />
          </div>
        </aside>

        {/* Main content */}
        <div className="min-w-0">
          {/* Desktop breadcrumb (hidden on mobile, already shown above) */}
          <div className="hidden md:block mb-4">
            <Breadcrumb pathname={pathname} />
          </div>

          <article className="mx-auto w-full max-w-3xl">{children}</article>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <button
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            className="md:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150"
          />
          <div
            className="md:hidden fixed inset-y-0 left-0 z-50 w-72 max-w-[80vw] overflow-y-auto border-r border-border bg-background px-4 py-5 animate-in slide-in-from-left duration-150"
            style={{ paddingTop: "calc(env(safe-area-inset-top) + 1rem)" }}
          >
            <div className="mb-5 flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)]">
                Documentation
              </span>
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close docs navigation"
                className="flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <SidebarContent
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </>
      )}
    </div>
  );
}
