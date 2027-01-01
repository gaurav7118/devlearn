/**
 * Pure Sentry configuration helpers: which environment an event
 * belongs to, and which known-noise errors never reach Sentry.
 * Kept free of the Sentry SDK so the rules are unit-testable and
 * add negligible weight to the main bundle (instrument.ts loads
 * the SDK lazily; these helpers load with the shell).
 */

export type SentryEnvironment = "production" | "staging" | "development";

/**
 * Map the serving hostname to a Sentry environment.
 *
 * Vite's MODE cannot do this job: the Amplify staging build and the
 * GitHub Pages production build are both "production" mode, so
 * staging crashes used to arrive labelled production and could
 * page like real user crashes. The hostname is the ground truth.
 *
 * - production: only the real domain (and its www form).
 * - staging: Amplify hostnames, and any other public host
 *   (redirect domains, github.io) — an unknown host must never be
 *   able to fire a production alert.
 * - development: localhost and friends. Events are not sent at
 *   all from development (see instrument.ts): local crashes are
 *   already visible in the dev console, and sending them burns
 *   the free-tier error quota and trains us to ignore alerts.
 */
export const resolveSentryEnvironment = (
  hostname: string,
): SentryEnvironment => {
  const host = hostname.trim().toLowerCase();
  if (host === "devlearner.co.in" || host === "www.devlearner.co.in") {
    return "production";
  }
  if (
    host === "" ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]"
  ) {
    return "development";
  }
  // Amplify staging/preview hostnames (*.amplifyapp.com) land here,
  // along with every other non-production public host.
  return "staging";
};

/** Development events are dropped before the SDK even loads. */
export const shouldSendSentryEvents = (
  environment: SentryEnvironment,
): boolean => environment !== "development";

/**
 * Known non-actionable noise. Deliberately narrow: every entry is
 * an error we cannot fix in our code and that carries no signal
 * about DevLearner health. Generic TypeErrors, Supabase/network
 * failures and unrecovered chunk-load failures are NOT filtered —
 * those can be real bugs (a chunk error that survives the
 * automatic reload is reported by ErrorBoundary on purpose; only
 * the recovered reload is silent, and that path never reports).
 */
export const SENTRY_IGNORE_ERRORS: RegExp[] = [
  // Benign browser layout notice: the browser deferred a
  // ResizeObserver callback to the next frame. No app state is
  // lost and there is no code change that "fixes" it.
  /ResizeObserver loop (limit exceeded|completed with undelivered notifications)/i,
  // Opaque cross-origin error: the browser hides message, file and
  // line for scripts from another origin, so there is nothing to
  // act on. Same-origin errors always carry a real message.
  /^Script error\.?$/i,
];

/**
 * Stack frames from code we do not ship: browser extensions
 * injecting scripts into the page, and the Plausible analytics
 * script. An error whose stack lives there is not a DevLearner
 * bug. Our own bundles are same-origin, so they never match.
 */
export const SENTRY_DENY_URLS: RegExp[] = [
  /^chrome-extension:\/\//i,
  /^moz-extension:\/\//i,
  /^safari-web-extension:\/\//i,
  /^https:\/\/plausible\.io\/js\//i,
];
