import { scrubSentryEvent } from "./lib/sentryScrub";

// Error tracking only: no session replay, no tracing, no PII.
// Sentry loads lazily after first paint so the guest landing bundle
// stays lean; a crash before it loads is still caught by the
// ErrorBoundary, which dynamically imports Sentry to report it.
// Release is the commit SHA injected at build time
// (VITE_SENTRY_RELEASE, set by the deploy workflow); local/dev builds
// simply omit it. beforeSend strips URL query/fragment so Supabase
// auth tokens can never reach Sentry.
let started = false;

export function initSentry(): void {
  if (started) return;
  started = true;
  void import("@sentry/react")
    .then((Sentry) => {
      Sentry.init({
        dsn: "https://57d252f67a0bc3f73490e5017ba7bdae@o4512673295761408.ingest.us.sentry.io/4512673306443776",
        environment: import.meta.env.MODE,
        release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
        beforeSend: (event) => scrubSentryEvent(event),
      });
    })
    .catch(() => {
      // Error tracking must never break the app.
    });
}

if (typeof window !== "undefined") {
  const start = () => initSentry();
  const idle = (window as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
    .requestIdleCallback;
  if (idle) idle(start, { timeout: 3000 });
  else window.setTimeout(start, 1500);
}
