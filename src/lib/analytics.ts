/**
 * Privacy-respecting funnel events via Plausible. No personal data:
 * event names only, plus the sign-in provider name for `signed_in`.
 * Once-per-device events are guarded by a local flag so React
 * StrictMode double-effects and repeat visits cannot double-count.
 */

export type FunnelEvent =
  | "onboarding_started"
  | "onboarding_completed"
  | "path_saved"
  | "first_skill_completed"
  | "signed_in"
  | "returned_week2";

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

/**
 * Pure once-guard: returns true (and records the flag) only the first
 * time an event is claimed on this device. Storage failures fail open
 * for counting but never throw.
 */
export const claimOnceEvent = (
  event: FunnelEvent,
  storage: OnceStorage | null = defaultStorage(),
): boolean => {
  if (!storage) return true;
  try {
    const key = ONCE_PREFIX + event;
    if (storage.getItem(key)) return false;
    storage.setItem(key, "1");
    return true;
  } catch {
    return true;
  }
};

/** Fire a once-per-device funnel event. */
export const trackFunnelEventOnce = (event: FunnelEvent): void => {
  if (claimOnceEvent(event)) trackFunnelEvent(event);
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
