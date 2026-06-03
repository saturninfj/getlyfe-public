// Sentry edge-runtime init — middleware, edge route handlers.

import * as Sentry from "@sentry/nextjs";
import { sentryBeforeSend } from "@/lib/sentry-sanitize";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? "development",
  tracesSampleRate: 0.1,
  enabled: !!process.env.SENTRY_DSN && process.env.NODE_ENV !== "development",
  sendDefaultPii: false,
  beforeSend: sentryBeforeSend,
});
