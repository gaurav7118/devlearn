/**
 * Privacy-respecting funnel events via Plausible. No personal data:
 * event names only, plus the sign-in provider name for `signed_in`
 * the overall self-rating for `micro_check_completed` (never the
 * phase, skill or any roadmap content), and the share method for
 * `proof_card_shared` (never the card's numbers or content). Once-per-device events are
 * guarded by a local flag so React StrictMode double-effects and
 * repeat visits cannot double-count.
 */

export type FunnelEvent =
  | "onboarding_started"
  | "onboarding_completed"
  | "path_saved"
  | "first_skill_completed"
  | "signed_in"
  | "returned_week2"
  | "micro_check_completed"
  | "stuck_used"
  | "proof_card_shared";

export type SignInProvider = "google" | "github" | "email" | "unknown";

type PlausibleFn = (
  event: string,
  options?: { props?: Record<string, string> },
) => void;

const ONCE_PREFIX = "devlearn.funnel.";

const plausible = (): PlausibleFn | null => {
  if (typeof window === "undefined") return null;
  const fn = (window as { plausible?: unknown }).plausible;
  return typeof fn === "function" ? (fn as PlausibleFn) : null;
};

/** Fire an event; silently no-ops when Plausible is absent/blocked. */
export const trackFunnelEvent = (
  event: FunnelEvent,
  props?: Record<string, string>,
): boolean => {
  try {
    const fn = plausible();
    if (!fn) return false;
    if (props && Object.keys(props).length > 0) fn(event, { props });
    else fn(event);
    return true;
  } catch {
    return false;
  }
};

export type OnceStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const defaultStorage = (): OnceStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** Has this once-per-device event already been sent from here? */
export const hasFiredOnceEvent = (
  event: FunnelEvent,
  storage: OnceStorage | null = defaultStorage(),
): boolean => {
  if (!storage) return false;
  try {
    return Boolean(storage.getItem(ONCE_PREFIX + event));
  } catch {
    return false;
  }
};

/** Record a once-per-device event as sent. Never throws. */
export const markOnceEventFired = (
  event: FunnelEvent,
  storage: OnceStorage | null = defaultStorage(),
): void => {
  if (!storage) return;
  try {
    storage.setItem(ONCE_PREFIX + event, "1");
  } catch {
    // Storage blocked: the event may recount next visit, never crash.
  }
};

export type OnceEventDeps = {
  storage?: OnceStorage | null;
  send?: (event: FunnelEvent) => boolean;
};

/**
 * Fire a once-per-device funnel event, claiming the flag only after
 * a successful send. If Plausible is absent/blocked the flag stays
 * unclaimed, so a later trigger can retry instead of the event being
 * permanently lost (one device is 10-20% of a small cohort).
 * Returns true when the event was sent now.
 */
export const trackFunnelEventOnce = (
  event: FunnelEvent,
  deps: OnceEventDeps = {},
): boolean => {
  const storage = deps.storage === undefined ? defaultStorage() : deps.storage;
  if (hasFiredOnceEvent(event, storage)) return false;
  const send = deps.send ?? sendWhenPlausibleReady;
  let sent = false;
  try {
    sent = send(event);
  } catch {
    sent = false;
  }
  if (!sent) return false;
  markOnceEventFired(event, storage);
  return true;
};

/**
 * The inline Plausible stub queues calls even when the real script
 * is blocked, so calling it is not proof of delivery. index.html
 * sets a flag + event when the real script loads; until then,
 * once-events wait here (deduplicated) and flush on ready. If the
 * script never loads, nothing is claimed and the next trigger on a
 * later visit retries.
 */
const pendingOnceEvents = new Set<FunnelEvent>();
let readyListenerArmed = false;

const plausibleReady = (): boolean =>
  typeof window !== "undefined" &&
  (window as { __devlearnPlausibleLoaded?: boolean }).__devlearnPlausibleLoaded === true &&
  plausible() !== null;

const flushPendingOnceEvents = (): void => {
  for (const event of [...pendingOnceEvents]) {
    pendingOnceEvents.delete(event);
    trackFunnelEventOnce(event);
  }
};

const sendWhenPlausibleReady = (event: FunnelEvent): boolean => {
  if (plausibleReady()) return trackFunnelEvent(event);
  if (typeof window === "undefined") return false;
  pendingOnceEvents.add(event);
  if (!readyListenerArmed) {
    readyListenerArmed = true;
    window.addEventListener("devlearn:plausible-ready", flushPendingOnceEvents);
  }
  // Queued, not sent: caller must not claim the once-flag yet. The
  // flush above re-runs trackFunnelEventOnce once Plausible is real.
  return false;
};

export const trackSignedIn = (provider: string | undefined): void => {
  const known: SignInProvider =
    provider === "google" || provider === "github" || provider === "email"
      ? provider
      : "unknown";
  trackFunnelEvent("signed_in", { provider: known });
};

/**
 * Week-2 return, derived locally from the saved profile's creation
 * date — no identity tracking. True when the path is at least 7 days
 * old. The once-guard makes it fire a single time per device.
 */
export const isWeek2Return = (createdAt: string | undefined, now: Date): boolean => {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return false;
  return now.getTime() - created >= 7 * 24 * 60 * 60 * 1000;
};

export const maybeTrackWeek2Return = (createdAt: string | undefined): void => {
  if (isWeek2Return(createdAt, new Date())) trackFunnelEventOnce("returned_week2");
};

/**
 * Week 2 learning-support events. Repeatable (not once-per-device):
 * a retaken micro-check and each stuck moment are real usage. The
 * only property ever sent is the micro-check's overall self-rating.
 */
export const trackMicroCheckCompleted = (
  rating: "got-it" | "shaky" | "revisit",
): void => {
  trackFunnelEvent("micro_check_completed", { rating });
};

export const trackStuckUsed = (): void => {
  trackFunnelEvent("stuck_used");
};

/**
 * Week 3 proof card: repeatable, method only (share/copy/download).
 * The card itself is built on-device and never sent anywhere by us;
 * this event carries none of its numbers or content.
 */
export const trackProofCardShared = (
  method: "share" | "copy" | "download",
): void => {
  trackFunnelEvent("proof_card_shared", { method });
};
