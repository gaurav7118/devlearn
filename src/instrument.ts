import * as Sentry from "@sentry/react";
import { scrubSentryEvent } from "./lib/sentryScrub";

// Error tracking only: no session replay, no tracing, no PII.
// Release is the commit SHA injected at build time
// (VITE_SENTRY_RELEASE, set by the deploy workflow); local/dev builds
// simply omit it. beforeSend strips URL query/fragment so Supabase
// auth tokens can never reach Sentry. To verify a crash arrives:
// trigger the ErrorBoundary fallback in a preview build, then check
// Sentry Issues for the event with the matching release.
Sentry.init({
  dsn: "https://57d252f67a0bc3f73490e5017ba7bdae@o4512673295761408.ingest.us.sentry.io/4512673306443776",
  environment: import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
  beforeSend: (event) => scrubSentryEvent(event),
});
