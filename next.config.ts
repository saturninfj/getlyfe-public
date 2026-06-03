import type { NextConfig } from "next";

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.privy.io https://*.privy.systems https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://api.hyperliquid.xyz wss://api.hyperliquid.xyz https://*.walletconnect.com wss://*.walletconnect.com https://*.walletconnect.org wss://*.walletconnect.org https://*.vercel-insights.com https://relay.walletconnect.org wss://relay.walletconnect.org https://*.privy.io wss://*.privy.io https://auth.privy.io https://*.privy.systems https://*.rpc.privy.systems https://api.web3modal.org https://api.web3modal.com https://*.web3modal.org https://*.web3modal.com https://*.coinbase.com wss://*.coinbase.com https://*.googleapis.com https://accounts.google.com https://www.googletagmanager.com https://arb1.arbitrum.io https://*.arbitrum.io https://api.pimlico.io https://*.pimlico.io https://*.alchemy.com https://*.infura.io https://*.quicknode.com https://*.ankr.com https://eth.llamarpc.com https://arbitrum.llamarpc.com https://*.publicnode.com",
  // youtube-nocookie.com + youtube.com required for docs tutorial embeds.
  // www.youtube.com is the iframe player itself; the cookie-less variant
  // proxies through that domain for some chunks.
  "frame-src 'self' https://*.walletconnect.com https://*.walletconnect.org https://*.privy.io https://auth.privy.io https://challenges.cloudflare.com https://accounts.google.com https://www.youtube-nocookie.com https://www.youtube.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

// Sentry plugin — sourcemaps upload + error tracking wiring.
// Only activates when SENTRY_AUTH_TOKEN is present (CI/Vercel). Locally,
// Sentry init is read-only (logs to console) without auth token.
import { withSentryConfig } from "@sentry/nextjs";

export default withSentryConfig(config, {
  // Sentry CLI options — auto-detect org+project from .env or these:
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,                 // suppress build logs in dev
  widenClientFileUpload: true,
  disableLogger: true,                     // strip sentry logger from prod (smaller bundle)
  sourcemaps: { disable: false },
});
