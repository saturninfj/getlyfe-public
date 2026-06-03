"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { ConnectWalletBtn } from "@/components/connect-wallet-btn";
import { LogoMark } from "@/components/brand/logo-mark";
import { ModeToggle } from "@/components/mode-toggle";

const LINKS = [
  { href: "/", label: "Predict", accent: false },
  { href: "/perps", label: "Perps", accent: false },
  { href: "/leaderboard", label: "Leaderboard", accent: false },
  { href: "/portfolio", label: "Portfolio", accent: true },
  { href: "/settings", label: "Settings", accent: false },
];

export function SiteNav() {
  const [open, setOpen] = useState(false);

  // Close drawer when route changes (basic — listen to popstate, also close on link click)
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, [open]);

  // Lock body scroll when drawer open
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [open]);

  return (
    <header
      className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div
        className="container mx-auto flex h-14 items-center justify-between gap-3"
        style={{
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
      >
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group shrink-0">
          <LogoMark className="h-4 w-6" />
          <span
            className="font-[family-name:var(--font-display)] font-bold text-lg tracking-tight"
            style={{ letterSpacing: "-0.02em" }}
          >
            get lyfe
          </span>
        </Link>

        {/* Desktop nav (md+) */}
        <nav className="hidden md:flex items-center gap-6 text-xs uppercase tracking-[0.15em] flex-1 justify-center">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={
                l.accent
                  ? "text-[var(--mint)]/80 hover:text-[var(--mint)] transition-colors"
                  : "text-muted-foreground hover:text-[var(--mint)] transition-colors"
              }
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {/* Right side: Mode toggle (always visible, icon on mobile) +
            Connect + hamburger (mobile only) */}
        <div className="flex items-center gap-2 shrink-0">
          <ModeToggle />
          <ConnectWalletBtn />
          <button
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
            className="md:hidden flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground hover:text-foreground hover:border-[var(--mint)]/40"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <>
          <button
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="md:hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
            style={{ top: "calc(env(safe-area-inset-top) + 3.5rem)" }}
          />
          <nav
            className="md:hidden fixed left-0 right-0 z-40 border-b border-border bg-background animate-in slide-in-from-top-2 duration-150"
            style={{ top: "calc(env(safe-area-inset-top) + 3.5rem)" }}
          >
            <div className="container mx-auto px-4 py-3 flex flex-col gap-1">
              {LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`px-4 py-3 rounded-md text-sm uppercase tracking-[0.15em] transition ${
                    l.accent
                      ? "text-[var(--mint)] hover:bg-[var(--mint)]/10"
                      : "text-foreground/90 hover:bg-card hover:text-[var(--mint)]"
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
