import { scrubSentryEvent } from "./lib/sentryScrub";
import {
  resolveSentryEnvironment,
  shouldSendSentryEvents,
  SENTRY_DENY_URLS,
  SENTRY_IGNORE_ERRORS,
} from "./lib/sentryConfig";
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
//
// Environment comes from the hostname, not Vite MODE (staging and
// production builds are both "production" mode): devlearner.co.in
// is production, Amplify/other public hosts are staging, localhost
// is development and sends nothing at all — local crashes belong in
// the dev console, not in the error quota or the alert inbox.
// Alert rules filter on environment=production (dashboard-side).
const environment =
  typeof window === "undefined"
    ? "development"
    : resolveSentryEnvironment(window.location.hostname);
const sendingEnabled = shouldSendSentryEvents(environment);

let started = false;

export function initSentry(): void {
  if (started || !sendingEnabled) return;
  started = true;
  void import("@sentry/react")
    .then((Sentry) => {
      Sentry.init({
        dsn: "https://57d252f67a0bc3f73490e5017ba7bdae@o4512673295761408.ingest.us.sentry.io/4512673306443776",
        environment,
        release: import.meta.env.VITE_SENTRY_RELEASE || undefined,
        // Explicit, not SDK-default-dependent. SDK v11 replaced
        // sendDefaultPii with dataCollection, and its defaults
        // collect user info, cookies, headers, query params, HTTP
        // bodies and stack-frame variables — none of which the
        // privacy copy allows. Turn every category off; beforeSend
        // scrubbing below is the second line of defence.
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          httpBodies: [],
          urlQueryParams: false,
          graphQL: { document: false, variables: false },
          genAI: { inputs: false, outputs: false },
          mcp: { inputs: false, outputs: false },
          databaseQueryData: false,
          queues: false,
          stackFrameVariables: false,
        },
        // No tracesSampleRate/tracesSampler at all: in this SDK,
        // defining either enables span recording (even at rate 0),
        // while omitting both disables tracing. No replay either.
        // Known non-actionable noise only (see sentryConfig.ts for
        // the justification of each entry). Real app errors —
        // including unrecovered chunk failures — still report.
        ignoreErrors: SENTRY_IGNORE_ERRORS,
        denyUrls: SENTRY_DENY_URLS,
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

if (typeof window !== "undefined" && sendingEnabled) {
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
