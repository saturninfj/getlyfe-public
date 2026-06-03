import Link from "next/link";
import { LogoMark } from "@/components/brand/logo-mark";

// Multi-column footer — SaaS-style. Links use # placeholder where pages don't exist yet.

const COLS = [
  {
    title: "Company",
    links: [
      { label: "Docs", href: "/docs" },
      { label: "Discord ↗", href: "https://discord.gg/YwRhJtXESx" },
      { label: "X (Twitter) ↗", href: "https://x.com/usegetlyfe" },
      { label: "Instagram ↗", href: "https://www.instagram.com/usegetlyfe" },
      { label: "YouTube ↗", href: "https://youtube.com/@getlyfe_xyz" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border mt-32 relative z-10">
      <div className="container mx-auto px-6 py-14">
        <div className="grid gap-10 md:grid-cols-[2fr_1fr]">
          {/* Brand col */}
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2">
              <LogoMark className="h-4 w-6" />
              <span className="font-[family-name:var(--font-display)] font-bold text-lg tracking-tight">
                get lyfe
              </span>
            </Link>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-xs">
              Trade anything. Even your grandma can.
            </p>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
              Built on Hyperliquid · No custody
            </div>
          </div>

          {/* Link cols */}
          {COLS.map((col) => (
            <div key={col.title} className="space-y-3">
              <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--mint)]">
                {col.title}
              </div>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      target={l.href.startsWith("http") ? "_blank" : undefined}
                      rel={l.href.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-6 border-t border-border flex flex-wrap items-center justify-between gap-4 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
          <div>© 2026 get lyfe · MIT</div>
          <div className="flex gap-5">
            <Link href="#" className="hover:text-foreground transition-colors">
              Terms
            </Link>
            <Link href="#" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link
              href="https://hyperliquid.xyz"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              Hyperliquid ↗
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
