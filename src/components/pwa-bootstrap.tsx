"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/logo-mark";

// Service worker registration + install prompt handler.
// Shows a subtle floating banner after the user's 2nd visit.

const VISIT_KEY = "getlyfe.visits.v1";
const DISMISSED_KEY = "getlyfe.installDismissed.v1";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function PwaBootstrap() {
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [online, setOnline] = useState(true);

  // Register service worker
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((e) => console.warn("[sw] register failed", e));
  }, []);

  // Track visits, surface install banner from 2nd visit
  useEffect(() => {
    if (typeof window === "undefined") return;
    const visits = Number(localStorage.getItem(VISIT_KEY) ?? "0") + 1;
    localStorage.setItem(VISIT_KEY, String(visits));
    if (visits >= 2 && !localStorage.getItem(DISMISSED_KEY)) {
      setShowPrompt(true);
    }
  }, []);

  // Capture install prompt
  useEffect(() => {
    function onBefore(e: Event) {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onBefore);
    return () => window.removeEventListener("beforeinstallprompt", onBefore);
  }, []);

  // Online/offline indicator
  useEffect(() => {
    function update() {
      setOnline(navigator.onLine);
    }
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, "1");
    setShowPrompt(false);
  }

  async function install() {
    if (!installEvent) {
      // iOS Safari: fall back to instructions
      alert(
        "On iPhone: tap Share → 'Add to Home Screen'. On Android: tap browser menu → 'Install app'."
      );
      dismiss();
      return;
    }
    try {
      await installEvent.prompt();
      const { outcome } = await installEvent.userChoice;
      if (outcome === "accepted") dismiss();
    } catch {}
  }

  return (
    <>
      {!online && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-50 rounded-full bg-rose-500/20 border border-rose-500/40 px-3 py-1 text-xs text-rose-300"
          style={{ top: "calc(env(safe-area-inset-top) + 4rem)" }}
        >
          ● Offline · showing cached data
        </div>
      )}

      {showPrompt && (
        <div
          className="fixed left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 rounded-xl border border-[var(--mint)]/30 bg-background/95 backdrop-blur-xl p-4 shadow-[0_8px_40px_rgba(0,255,163,0.2)]"
          style={{ bottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <div className="flex items-start gap-3">
            <LogoMark className="h-5 w-7 mt-0.5" />
            <div className="flex-1 space-y-2">
              <div className="text-sm font-medium">
                Install get lyfe
              </div>
              <div className="text-xs text-muted-foreground leading-relaxed">
                Add to home screen for a native app feel — works offline with
                cached data.
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={install}
                  className="btn-mint rounded-md px-3 py-1.5 text-[10px] uppercase tracking-[0.2em]"
                >
                  Install
                </button>
                <button
                  onClick={dismiss}
                  className="rounded-md border border-border px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground hover:text-foreground"
                >
                  Not now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
