// Sentry client-side init — browser errors, React errors, replays.
// Loaded automatically by @sentry/nextjs.

import * as Sentry from "@sentry/nextjs";
import { sentryBeforeSend } from "@/lib/sentry-sanitize";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? "development",

  // Adjust this value in production, or use tracesSampler for greater control
  tracesSampleRate: 0.1,

  // Session replay — sample 10% of sessions, 100% of those with errors
  replaysSessionSampleRate: 0,        // off by default (privacy + bandwidth)
  replaysOnErrorSampleRate: 1.0,       // record session if error fires

  // Only send errors in production / preview — skip local dev noise
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN && process.env.NODE_ENV !== "development",

  // Filter known noise
  ignoreErrors: [
    // Browser extensions
    /extension\//,
    /^chrome-extension:\/\//,
    // Wallet popup cancellations (user closed wallet)
    /User rejected/i,
    /user denied/i,
    /User closed/i,
  ],

  // Privacy
  sendDefaultPii: false,
  beforeSend: sentryBeforeSend,
  beforeBreadcrumb(crumb) {
    // Drop body/data from fetch + xhr breadcrumbs since trade routes carry
    // privateKey + signature payloads.
    if (crumb.category === "fetch" || crumb.category === "xhr") {
      if (crumb.data) {
        const safe = { ...crumb.data } as Record<string, unknown>;
        delete safe.body;
        delete safe.data;
        delete safe.payload;
        crumb.data = safe as typeof crumb.data;
      }
    }
    return crumb;
  },
});
