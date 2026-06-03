"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, TrendingUp, Sparkles, Briefcase, Trophy } from "lucide-react";

const TABS = [
  { href: "/", label: "Home", icon: Home, matches: (p: string) => p === "/" },
  {
    href: "/markets",
    label: "Predict",
    icon: Sparkles,
    matches: (p: string) => p.startsWith("/markets") || p.startsWith("/screener"),
  },
  {
    href: "/perps",
    label: "Perps",
    icon: TrendingUp,
    matches: (p: string) => p.startsWith("/perps"),
  },
  {
    href: "/portfolio",
    label: "Portfolio",
    icon: Briefcase,
    matches: (p: string) => p.startsWith("/portfolio") || p.startsWith("/deposit") || p.startsWith("/withdraw"),
  },
  {
    href: "/leaderboard",
    label: "Leaders",
    icon: Trophy,
    matches: (p: string) => p.startsWith("/leaderboard") || p.startsWith("/points"),
  },
] as const;

/** Lite-mode bottom navigation. Sticky, safe-area aware. Hidden via parent
 *  on focused task routes (e.g. /perps/[symbol]/[side]). */
export function BottomTabBar() {
  const pathname = usePathname() || "/";
  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-border"
      style={{ background: "#0a0a0a", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto max-w-[480px] grid grid-cols-5 h-14">
        {TABS.map((t) => {
          const active = t.matches(pathname);
          const Icon = t.icon;
          return (
            <li key={t.href} className="flex">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 flex-1 text-[10px] uppercase tracking-[0.1em] transition-colors ${
                  active
                    ? "text-[var(--mint)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="size-5" />
                <span className="font-medium">{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
