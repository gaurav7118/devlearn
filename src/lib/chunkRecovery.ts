/**
 * Recovery for stale-shell chunk failures.
 *
 * Every deploy replaces the content-hashed lazy-route chunks on
 * GitHub Pages. A tab (or installed PWA) opened before the deploy
 * still holds the old shell, so its first navigation to a lazy
 * route whose chunk was never cached asks for a file that no
 * longer exists: "Failed to fetch dynamically imported module"
 * (Sentry, 31 Dec 2026, /mypath after three releases that day).
 * The service worker deliberately waits for the user's Reload tap
 * before swapping shells, so it cannot prevent this on its own.
 *
 * The fix is one automatic reload, which fetches the fresh shell
 * and matching chunk names. A sessionStorage timestamp guards
 * against reload loops: if a chunk fails again within the window
 * (offline, or the deploy itself is broken), we stop reloading
 * and let the ErrorBoundary show a friendly manual-reload screen
 * instead. Pure helpers with injectable storage/clock/reload so
 * the guard logic is unit-testable.
 */

export const CHUNK_RELOAD_KEY = "devlearn:chunk-reload-at";
export const CHUNK_RELOAD_WINDOW_MS = 60_000;

const CHUNK_ERROR_PATTERNS = [
  // Chrome / Edge
  /failed to fetch dynamically imported module/i,
  // Safari
  /importing a module script failed/i,
  // Firefox
  /error loading dynamically imported module/i,
  // Webpack-style name, kept for safety if the bundler ever changes
  /chunkloaderror/i,
  /loading chunk [\w-]+ failed/i,
  // Vite preload helper wrapping a failed chunk/CSS preload
  /unable to preload css/i,
];

/** True when an error looks like a stale/missing lazy chunk. */
export const isChunkLoadError = (error: unknown): boolean => {
  if (!error) return false;
  const name =
    typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name ?? "")
      : "";
  if (name === "ChunkLoadError") return true;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : typeof error === "object" && "message" in error
          ? String((error as { message?: unknown }).message ?? "")
          : "";
  if (!message) return false;
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
};

type ReloadDeps = {
  storage: Pick<Storage, "getItem" | "setItem">;
  now: () => number;
  reload: () => void;
};

/**
 * Reload once to pick up the fresh shell. Returns true when a
 * reload was triggered; false when the guard says we already
 * reloaded inside the window (caller should show manual UI).
 * If storage is unavailable we cannot prove we will not loop,
 * so we do not reload.
 */
export const attemptChunkReload = ({ storage, now, reload }: ReloadDeps): boolean => {
  let last: number | null;
  try {
    const raw = storage.getItem(CHUNK_RELOAD_KEY);
    last = raw === null ? null : Number(raw);
  } catch {
    return false;
  }
  const current = now();
  if (last !== null && Number.isFinite(last) && current - last < CHUNK_RELOAD_WINDOW_MS) {
    return false;
  }
  try {
    storage.setItem(CHUNK_RELOAD_KEY, String(current));
  } catch {
    return false;
  }
  reload();
  return true;
};

/** Browser wiring: sessionStorage + real clock + location.reload. */
export const attemptChunkReloadInBrowser = (): boolean => {
  if (typeof window === "undefined") return false;
  return attemptChunkReload({
    storage: window.sessionStorage,
    now: () => Date.now(),
    reload: () => window.location.reload(),
  });
};

/**
 * Manual reload from the fallback screen: clear the guard first
 * so the learner's explicit tap always reloads, even inside the
 * automatic-reload window.
 */
export const manualChunkReload = (): void => {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // Reload anyway; the tap was explicit.
  }
  window.location.reload();
};
