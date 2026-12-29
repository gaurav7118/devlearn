import { scrubSentryEvent } from "./lib/sentryScrub";
import {
  isErrorCaptureReady,
  registerErrorCapture,
  reportError,
} from "./lib/errorQueue";

// Error tracking only: no session replay, no tracing, no PII, and
// session tracking disabled (see integrations below) so Sentry only
// sends when an error happens, matching the privacy copy.
// Sentry loads lazily after first paint so the guest landing bundle
// stays lean. A crash before it loads is queued by errorQueue and
// flushed after init (see ErrorBoundary + the listeners below), so
// early crashes are reported instead of dropped.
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
        // The SDK enables BrowserSession by default, which sends a
        // session envelope on every page load (release-health stats
        // we don't use). Removing it keeps Sentry error-only.
        integrations: (defaultIntegrations) =>
          defaultIntegrations.filter(
            (integration) => integration.name !== "BrowserSession",
          ),
        beforeSend: (event) => scrubSentryEvent(event),
      });
      registerErrorCapture(({ error, componentStack }) => {
        Sentry.captureException(
          error,
          componentStack
            ? { contexts: { react: { componentStack } } }
            : undefined,
        );
      });
    })
    .catch(() => {
      // Error tracking must never break the app.
    });
}

if (typeof window !== "undefined") {
  // Queue unhandled errors that beat the idle init, and start Sentry
  // immediately so they flush. Once Sentry is ready its own global
  // handlers own these events, so we step aside to avoid duplicates.
  const queueEarly = (error: unknown) => {
    if (!error || isErrorCaptureReady()) return;
    reportError(error);
    initSentry();
  };
  window.addEventListener("error", (event) => queueEarly(event.error ?? event.message));
  window.addEventListener("unhandledrejection", (event) => queueEarly(event.reason));

  const start = () => initSentry();
  const idle = (window as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void })
    .requestIdleCallback;
  if (idle) idle(start, { timeout: 3000 });
  else window.setTimeout(start, 1500);
}
