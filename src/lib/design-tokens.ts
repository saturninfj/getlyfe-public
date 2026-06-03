/**
 * Design tokens — single source of truth for Getlyfe brand.
 *
 * Two modes:
 *  - lite: minimal sleek (Polymarket / Linear / Vercel). Default for new visitors.
 *  - pro:  edgy crypto-native (dYdX / Hyperliquid). Power-user opt-in.
 *
 * Shape mirrors CSS variables in src/app/globals.css. Mobile app reads
 * these directly via lib/design-tokens.ts (same shape, no JSX dependency).
 */

export type Mode = "lite" | "pro";

export interface Tokens {
  color: {
    background: string;
    surface: string;       // cards / panels
    surfaceElev: string;   // raised cards
    border: string;
    text: string;
    textDim: string;
    textMuted: string;

    accent: string;        // primary action color (mint family)
    accentBright: string;
    accentDim: string;
    accentForeground: string;

    success: string;
    danger: string;
    warning: string;
  };
  radius: { sm: string; md: string; lg: string; xl: string };
  shadow: { sm: string; md: string; lg: string; glow: string };
  motion: { fast: string; base: string; slow: string };
}

export const tokens: Record<Mode, Tokens> = {
  lite: {
    color: {
      background: "#fafafa",
      surface: "#ffffff",
      surfaceElev: "#ffffff",
      border: "#e6e6e8",
      text: "#0a0a0b",
      textDim: "#4a4a52",
      textMuted: "#8a8a93",

      accent: "#00b377",        // mint dimmed for light bg readability
      accentBright: "#00cc82",
      accentDim: "#009566",
      accentForeground: "#ffffff",

      success: "#00b377",
      danger: "#d92d2d",
      warning: "#d97a00",
    },
    radius: { sm: "6px", md: "10px", lg: "14px", xl: "20px" },
    shadow: {
      sm: "0 1px 2px rgba(10, 10, 11, 0.04)",
      md: "0 4px 12px rgba(10, 10, 11, 0.06)",
      lg: "0 20px 48px rgba(10, 10, 11, 0.08)",
      glow: "0 0 32px rgba(0, 179, 119, 0.25)",
    },
    motion: { fast: "120ms", base: "180ms", slow: "320ms" },
  },

  pro: {
    color: {
      background: "#050505",
      surface: "rgba(20, 20, 22, 0.7)",       // glassmorphism — semi-transparent
      surfaceElev: "rgba(28, 28, 32, 0.85)",
      border: "#262626",
      text: "#ffffff",
      textDim: "#a0a0a8",
      textMuted: "#606068",

      accent: "#00ffa3",        // electric mint
      accentBright: "#5cffc1",
      accentDim: "#00cc82",
      accentForeground: "#050505",

      success: "#00ffa3",
      danger: "#ff3b3b",
      warning: "#ffb800",
    },
    radius: { sm: "4px", md: "6px", lg: "10px", xl: "16px" },
    shadow: {
      sm: "0 1px 2px rgba(0, 0, 0, 0.4)",
      md: "0 8px 24px rgba(0, 0, 0, 0.5)",
      lg: "0 30px 80px rgba(0, 0, 0, 0.6)",
      glow: "0 0 32px rgba(0, 255, 163, 0.4), 0 0 80px rgba(0, 255, 163, 0.15)",
    },
    motion: { fast: "100ms", base: "150ms", slow: "260ms" },
  },
};

/** Shared spacing (mode-independent — consistent rhythm matters more than mode here). */
export const spacing = {
  xs: "4px",
  sm: "8px",
  md: "16px",
  lg: "24px",
  xl: "40px",
  "2xl": "64px",
  "3xl": "96px",
};

/** Type scale (mode-independent). */
export const typography = {
  display: { size: "clamp(2.5rem, 5vw, 4.5rem)", lineHeight: "0.95", weight: 700 },
  h1: { size: "clamp(2rem, 3.5vw, 3rem)", lineHeight: "1.05", weight: 600 },
  h2: { size: "clamp(1.5rem, 2.5vw, 2rem)", lineHeight: "1.15", weight: 600 },
  h3: { size: "1.25rem", lineHeight: "1.3", weight: 600 },
  body: { size: "0.95rem", lineHeight: "1.55", weight: 400 },
  small: { size: "0.8125rem", lineHeight: "1.5", weight: 400 },
  micro: { size: "0.6875rem", lineHeight: "1.4", weight: 500 },
};
