/**
 * Shared sync-status classification and precedence.
 *
 * Two sync systems run side by side: legacy progress (user_progress)
 * and Phase 2c core state (learner_core_state). The header pill shows
 * one combined status, so the rules for (a) turning a Supabase error
 * into a status and (b) combining the two statuses live here as pure
 * functions with tests, instead of being re-derived in each hook.
 *
 * The ordering that matters most: a missing learner_core_state table
 * (migration not run yet) must read "Sync paused" (setup-needed),
 * never "Offline" — the user is online, the table just is not there.
 * "Offline" is reserved for true network failure: the browser reports
 * offline, or the request itself fails to reach Supabase.
 */

export type LegacySyncStatus =
  | "local"
  | "syncing"
  | "synced"
  | "offline"
  | "error";

export type CoreSyncStatus = LegacySyncStatus | "setup-needed";

export type CombinedSyncStatus = CoreSyncStatus;

/**
 * True when a Supabase/PostgREST error means the learner_core_state
 * table does not exist yet (migration not run). 42P01 is Postgres
 * "undefined table"; PGRST205 is PostgREST "table not found in schema
 * cache" (HTTP 404, message "Could not find the table
 * 'public.learner_core_state' in the schema cache"). Message checks
 * cover clients that only surface text. A permission error (42501)
 * mentions the table too, so it is excluded explicitly: the table
 * exists, access is the problem, and that is a sync error, not setup.
 */
export const isMissingTableError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const { code, message, details, hint } = error as Record<string, unknown>;
  if (code === "42P01" || code === "PGRST205") return true;
  if (code === "42501") return false;
  const text = [message, details, hint]
    .filter((part): part is string => typeof part === "string")
    .join(" ")
    .toLowerCase();
  if (text.includes("permission denied")) return false;
  return (
    text.includes("could not find the table") ||
    text.includes("schema cache") ||
    (text.includes("learner_core_state") && text.includes("does not exist")) ||
    (text.includes("relation") && text.includes("does not exist"))
  );
};

const NETWORK_MESSAGE_PATTERNS = [
  "failed to fetch",
  "fetch failed",
  "networkerror",
  "network error",
  "network request failed",
  "load failed",
  "err_network",
  "err_internet_disconnected",
  "err_name_not_resolved",
  "err_connection",
  "the internet connection appears to be offline",
  "network unreachable",
];

/**
 * True when an error means the request never reached Supabase
 * (offline, DNS, connection reset, blocked fetch). supabase-js
 * surfaces these either as a thrown TypeError ("Failed to fetch" in
 * Chrome, "Load failed" in Safari, "NetworkError…" in Firefox) or as
 * a PostgREST error object carrying that message with no server code.
 * Server errors (RLS, constraints, 5xx with a code) are not network
 * errors and must not be reported as "Offline".
 */
export const isNetworkSyncError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const { code, message, name } = error as Record<string, unknown>;
  // A coded PostgREST/Postgres error came from the server: we are online.
  if (typeof code === "string" && code !== "") return false;
  const text = [name, message]
    .filter((part): part is string => typeof part === "string")
    .join(" ")
    .toLowerCase();
  return NETWORK_MESSAGE_PATTERNS.some((pattern) => text.includes(pattern));
};

export type SyncErrorStatus = "setup-needed" | "offline" | "error";

/**
 * Classify a core-sync error into the status the user should see.
 * Missing table wins over everything, including a browser that also
 * reports offline: setup is the actionable state. A network failure
 * is "offline" even when navigator.onLine claims otherwise (it only
 * reports a network interface, not reachability). Anything else from
 * the server is "error"; with no server response and the browser
 * reporting offline, "offline" is the honest label.
 */
export const classifyCoreSyncError = (
  error: unknown,
  browserOnline: boolean,
): SyncErrorStatus => {
  if (isMissingTableError(error)) return "setup-needed";
  if (isNetworkSyncError(error)) return "offline";
  return browserOnline ? "error" : "offline";
};

/** Legacy sync has no setup state: network failure or offline browser. */
export const classifyLegacySyncError = (
  error: unknown,
  browserOnline: boolean,
): "offline" | "error" =>
  isNetworkSyncError(error) || !browserOnline ? "offline" : "error";

/**
 * Combine legacy + core status into the single header pill.
 * Precedence: setup-needed (actionable, migration not run) beats
 * error, which beats offline, which beats syncing; "local" from
 * either side while signed in means that side is still starting, so
 * it reads as syncing rather than synced.
 */
export const combineSyncStatus = (
  signedIn: boolean,
  legacy: LegacySyncStatus,
  core: CoreSyncStatus,
): CombinedSyncStatus => {
  if (!signedIn) return "local";
  if (core === "setup-needed") return "setup-needed";
  if (legacy === "error" || core === "error") return "error";
  if (legacy === "offline" || core === "offline") return "offline";
  if (
    legacy === "syncing" ||
    core === "syncing" ||
    legacy === "local" ||
    core === "local"
  ) {
    return "syncing";
  }
  return "synced";
};
