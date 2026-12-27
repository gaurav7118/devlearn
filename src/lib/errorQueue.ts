/**
 * Early-error queue for lazy Sentry.
 *
 * Sentry loads on idle to keep the guest bundle lean, so a crash in
 * the first moments would otherwise be captured by an uninitialised
 * client and dropped. Errors reported before init are queued here
 * (capped, in-memory only) and flushed by instrument.ts once Sentry
 * is ready — scrubbing and the release tag apply at send time, as
 * for every other event. This module imports nothing, so it adds
 * negligible weight to the main bundle.
 */

export type QueuedError = {
  error: unknown;
  componentStack?: string;
};

export type ErrorCapture = (queued: QueuedError) => void;

const MAX_QUEUED = 10;

let queue: QueuedError[] = [];
let capture: ErrorCapture | null = null;

/**
 * Report an error. Sends immediately once Sentry is ready; before
 * that, queues for the post-init flush. Returns true when the error
 * was handed to Sentry now, false when queued (or dropped past cap).
 */
export const reportError = (error: unknown, componentStack?: string): boolean => {
  if (capture) {
    try {
      capture({ error, componentStack });
      return true;
    } catch {
      return false;
    }
  }
  if (queue.length < MAX_QUEUED) queue.push({ error, componentStack });
  return false;
};

/** True once Sentry has initialised and registered its capture fn. */
export const isErrorCaptureReady = (): boolean => capture !== null;

/**
 * Called by instrument.ts after Sentry.init: registers the capture
 * function and flushes everything queued before init, in order.
 * Returns how many queued errors were flushed.
 */
export const registerErrorCapture = (fn: ErrorCapture): number => {
  capture = fn;
  const pending = queue;
  queue = [];
  let flushed = 0;
  for (const queued of pending) {
    try {
      fn(queued);
      flushed += 1;
    } catch {
      // Error tracking must never break the app.
    }
  }
  return flushed;
};

/** Test-only: reset queue and capture between cases. */
export const resetErrorQueueForTests = (): void => {
  queue = [];
  capture = null;
};
