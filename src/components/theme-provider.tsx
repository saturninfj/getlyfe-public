"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { Mode } from "@/lib/design-tokens";

const STORAGE_KEY = "getlyfe.mode";
const DEFAULT_MODE: Mode = "lite";

interface ThemeContextValue {
  mode: Mode;
  setMode: (mode: Mode) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Start with whatever the inline script wrote to <html>. This avoids
  // a state mismatch on first render. If we read localStorage here at SSR
  // time, server and client would differ.
  const [mode, setModeState] = useState<Mode>(DEFAULT_MODE);

  // After hydration, sync state with whatever the inline script picked.
  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-mode");
    if (attr === "pro" || attr === "lite") setModeState(attr);
  }, []);

  const setMode = useCallback((next: Mode) => {
    setModeState(next);
    document.documentElement.setAttribute("data-mode", next);
    // Keep legacy `.dark` class in sync so any leftover utilities still work.
    document.documentElement.classList.toggle("dark", next === "pro");
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }, []);

  const toggle = useCallback(() => {
    setMode(mode === "pro" ? "lite" : "pro");
  }, [mode, setMode]);

  return (
    <ThemeContext.Provider value={{ mode, setMode, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}

/** NOTE: the no-flash inline script lives in src/app/layout.tsx (server
 *  component) because exporting it from this "use client" file would make
 *  React treat it as a module reference and break SSR injection. Keep
 *  STORAGE_KEY and DEFAULT_MODE here in sync with that inlined string. */
