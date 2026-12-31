/**
 * OAuth cancel/error return handling.
 *
 * Supabase OAuth always redirects back to the fixed site root
 * (redirectTo), whether the learner picked an account or closed the
 * Google chooser. On cancel, Google returns error=access_denied to
 * Supabase, which redirects to the root with the error in the URL
 * fragment — so the learner landed on Home/Roadmap with the sign-in
 * popup gone and no explanation.
 *
 * Fix: remember where sign-in started (page) in sessionStorage before
 * leaving for the provider. On load, an auth error in the URL means
 * "cancelled/failed": restore that page, reopen the sign-in popup and
 * clean the error out of the URL. A token/code means success: clear
 * the memory and keep the existing landing behaviour untouched.
 * redirectTo itself stays the root because the Supabase redirect
 * allowlist is dashboard-managed; a per-page redirectTo that is not
 * allowlisted would silently fall back to the site URL anyway.
 */

export const AUTH_RETURN_KEY = "devlearn.authReturn";
export const AUTH_RETURN_MAX_AGE_MS = 10 * 60_000;

type FlagStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type AuthReturnMemory = { page: string; startedAt: number };

export type AuthReturnDecision =
  | { action: "restore"; page: string | null; cancelled: boolean }
  | { action: "clear" }
  | { action: "none" };

const defaultStorage = (): FlagStorage | null => {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null; // private mode / blocked storage
  }
};

export function rememberAuthReturn(
  page: string,
  storage: FlagStorage | null = defaultStorage(),
  now: number = Date.now(),
): void {
  try {
    storage?.setItem(AUTH_RETURN_KEY, JSON.stringify({ page, startedAt: now }));
  } catch {
    // Non-fatal: cancel then lands on Home as before.
  }
}

export function clearAuthReturn(storage: FlagStorage | null = defaultStorage()): void {
  try {
    storage?.removeItem(AUTH_RETURN_KEY);
  } catch {
    // ignore
  }
}

function readMemory(storage: FlagStorage | null, now: number): AuthReturnMemory | null {
  try {
    const raw = storage?.getItem(AUTH_RETURN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthReturnMemory>;
    if (typeof parsed.page !== "string" || typeof parsed.startedAt !== "number") return null;
    if (now - parsed.startedAt > AUTH_RETURN_MAX_AGE_MS) return null;
    return { page: parsed.page, startedAt: parsed.startedAt };
  } catch {
    return null;
  }
}

/** Auth params arrive in the fragment (implicit flow) or query. */
export function parseAuthParams(search: string, hash: string): URLSearchParams {
  const params = new URLSearchParams(search.replace(/^\?/, ""));
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  fragment.forEach((value, key) => params.set(key, value));
  return params;
}

/**
 * Decide what an app load means for a remembered sign-in start.
 * Consumes (clears) the memory whenever auth params are present, so a
 * later manual reload never reopens the popup unexpectedly. A plain
 * load with no auth params leaves the memory alone: closing the
 * provider sheet without a redirect returns to the still-open popup,
 * and the memory is cleared when that popup is closed manually.
 */
export function consumeAuthReturn(
  search: string,
  hash: string,
  storage: FlagStorage | null = defaultStorage(),
  now: number = Date.now(),
): AuthReturnDecision {
  const params = parseAuthParams(search, hash);
  const hasToken = params.has("access_token") || params.has("code");
  const error = params.get("error") ?? params.get("error_code");
  if (!hasToken && !error) return { action: "none" };
  const memory = readMemory(storage, now);
  clearAuthReturn(storage);
  if (hasToken) return { action: "clear" };
  return {
    action: "restore",
    page: memory?.page ?? null,
    cancelled: error === "access_denied",
  };
}
