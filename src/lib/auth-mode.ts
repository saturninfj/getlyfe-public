// Single source of truth for which auth stack is active.
// Set NEXT_PUBLIC_PRIVY_APP_ID in env to enable Privy (Google/email + embedded wallet).
// Otherwise falls back to RainbowKit (external wallet only).

export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "";
export const USING_PRIVY = !!PRIVY_APP_ID;
