export type SignInMethod = "google" | "github" | "email";

export type SignInPendingState = {
  method: SignInMethod;
  /** True once the page lost focus/visibility after the attempt started. */
  leftPage: boolean;
} | null;

export type SignInPendingEvent =
  | { type: "start"; method: SignInMethod }
  | { type: "left-page" }
  | { type: "returned-to-page"; restoredFromCache?: boolean }
  | { type: "timeout" }
  | { type: "finished"; method: SignInMethod };

/**
 * Safety net: a genuine OAuth redirect leaves within a couple of seconds.
 * If we are still here after this long, the sheet was closed, navigation
 * was aborted, or the request hung — re-enable the buttons so the learner
 * can retry without closing the sign-in popup.
 */
export const SIGN_IN_PENDING_TIMEOUT_MS = 15_000;

const isOAuth = (method: SignInMethod) => method === "google" || method === "github";

/**
 * Pending-state machine for the sign-in buttons.
 *
 * OAuth success normally redirects away, so the busy state is kept while
 * the provider sheet is open. But on iOS/PWA the learner can close that
 * sheet and land back on a page whose button still says "Opening Google…"
 * and stays disabled forever. So: once the page has lost focus/visibility
 * (sheet opened) and then regains it (sheet closed / back-forward cache
 * restore), the pending state resets. A focus event that arrives before
 * the page ever left (e.g. the tap itself) must not reset early, or a
 * double-tap could start two OAuth flows. Email sending is not reset by
 * focus changes — it finishes on its own — only by the safety timeout.
 */
export function signInPendingReducer(
  state: SignInPendingState,
  event: SignInPendingEvent,
): SignInPendingState {
  switch (event.type) {
    case "start":
      return state ? state : { method: event.method, leftPage: false };
    case "left-page":
      return state && isOAuth(state.method) && !state.leftPage
        ? { ...state, leftPage: true }
        : state;
    case "returned-to-page":
      if (!state || !isOAuth(state.method)) return state;
      return state.leftPage || event.restoredFromCache ? null : state;
    case "timeout":
      return null;
    case "finished":
      return state?.method === event.method ? null : state;
  }
}
