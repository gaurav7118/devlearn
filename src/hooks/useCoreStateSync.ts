import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "../lib/supabase";
import { emptyCoreState } from "../lib/coreStateSync";
import type { LocalOwnerChoice } from "../lib/localOwner";
import {
  coreStateToRow,
  hasCoreData,
  mergeCoreState,
  rowToCoreState,
  type CoreState,
} from "../lib/coreStateSync";
import {
  classifyCoreSyncError,
  type CoreSyncStatus,
} from "../lib/syncStatus";
import {
  CORE_STATE_CHANGED_EVENT,
  dispatchCoreStateApplied,
  loadCoreSyncMeta,
  persistCoreStateLocal,
  readCoreStateLocal,
  recordCoreSyncSuccess,
} from "../lib/learnerPathStorage";

export type { CoreSyncStatus };

const SETUP_MESSAGE =
  "Sync paused — table setup needed. Your roadmap stays saved on this device until the learner_core_state table is created in Supabase (run supabase/migrations/20261227000000_learner_core_state.sql in the SQL editor).";
const SYNCED_MESSAGE = "Your roadmap profile and progress are synced to your account.";
const OFFLINE_MESSAGE =
  "You're offline. Roadmap changes are saved on this device and will sync when you're online.";
const REPLACED_NOTE =
  "Your roadmap from your account replaced the one on this device (it was newer); completed work from both was kept.";

const isOnline = (): boolean =>
  typeof navigator === "undefined" || navigator.onLine;

/**
 * Phase 2c core sync: mirrors the learner profile, generated path, skill
 * and project completions and interview practice to the user's private
 * learner_core_state row. Local storage stays the UI's source of truth;
 * this hook claims local data on first sign-in, merges cloud + local
 * (see mergeCoreState), uploads local changes debounced, and refreshes
 * on focus/online like the legacy progress sync. If the table has not
 * been created yet it reports "setup-needed" and leaves local data
 * untouched — the app remains fully usable local-only. Never throws.
 */
export function useCoreStateSync(session: Session | null, ownerChoice: LocalOwnerChoice = "merge") {
  const [status, setStatus] = useState<CoreSyncStatus>("local");
  const [message, setMessage] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    () => loadCoreSyncMeta().lastSyncedAt || null,
  );

  const userIdRef = useRef<string | null>(null);
  const readyRef = useRef(false);
  const setupNeededRef = useRef(false);
  const busyRef = useRef(false);
  const dirtyRef = useRef(false);
  // Local changes not yet confirmed uploaded (survives a failed upload,
  // unlike dirtyRef which only tracks changes during an in-flight sync).
  const pendingRef = useRef(false);
  const versionRef = useRef<number | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const noteRef = useRef("");
  const lastAttemptRef = useRef(0);
  const ownerChoiceRef = useRef(ownerChoice);
  ownerChoiceRef.current = ownerChoice;

  const markSynced = useCallback((syncedMessage: string) => {
    pendingRef.current = false;
    // A completed request proves the table exists and Supabase is
    // reachable, whatever navigator.onLine claims: clear any earlier
    // setup-needed state so uploads resume without a reload, and
    // report synced rather than offline.
    setupNeededRef.current = false;
    const now = new Date().toISOString();
    recordCoreSyncSuccess(now);
    setLastSyncedAt(now);
    setStatus("synced");
    setMessage(noteRef.current ? `${noteRef.current} ${syncedMessage}` : syncedMessage);
    noteRef.current = "";
  }, []);

  const markSetupNeeded = useCallback(() => {
    setupNeededRef.current = true;
    readyRef.current = false;
    setStatus("setup-needed");
    setMessage(SETUP_MESSAGE);
  }, []);

  const markError = useCallback((error: unknown, fallback: string) => {
    const classified = classifyCoreSyncError(error, isOnline());
    if (classified === "setup-needed") {
      markSetupNeeded();
      return;
    }
    // Once setup-needed is known it stays the headline state: a later
    // network failure during a setup retry probe must not overwrite
    // "Sync paused" with "Offline" — the migration is still the
    // actionable step, and the next focus/online probe re-checks.
    if (setupNeededRef.current) {
      setStatus("setup-needed");
      setMessage(SETUP_MESSAGE);
      return;
    }
    if (classified === "offline") {
      setStatus("offline");
      setMessage(OFFLINE_MESSAGE);
      return;
    }
    setStatus("error");
    setMessage(
      error instanceof Error
        ? error.message
        : typeof (error as { message?: unknown })?.message === "string"
          ? ((error as { message: string }).message)
          : fallback,
    );
  }, [markSetupNeeded]);

  const fetchRow = useCallback(async (userId: string) => {
    return (await getSupabase())
      .from("learner_core_state")
      .select("user_id, profile, path, skill_completions, project_completions, interview_practice, updated_at, version")
      .eq("user_id", userId)
      .maybeSingle();
  }, []);

  // Upload with an optimistic version guard. Insert version 1 when no
  // cloud row is known; otherwise update only the version we last saw.
  // A lost race (0 rows updated / unique violation on insert) refetches,
  // re-merges and retries once, so two devices cannot clobber each other.
  const upload = useCallback(
    async (userId: string, state: CoreState, allowRetry: boolean): Promise<boolean> => {
      const retryAfterConflict = async (): Promise<boolean> => {
        const { data, error } = await fetchRow(userId);
        if (userIdRef.current !== userId) return false;
        if (error) {
          markError(error, "Roadmap sync failed.");
          return false;
        }
        if (!data) {
          versionRef.current = null;
          return upload(userId, readCoreStateLocal(), false);
        }
        const cloud = rowToCoreState(data);
        if (!cloud) {
          setStatus("error");
          setMessage("Cloud roadmap data has an unsupported format. Your local roadmap was left untouched.");
          return false;
        }
        versionRef.current = typeof data.version === "number" ? data.version : 1;
        const merged = mergeCoreState(readCoreStateLocal(), cloud);
        persistCoreStateLocal(merged.state);
        dispatchCoreStateApplied();
        if (merged.cloudReplacedLocal) noteRef.current = REPLACED_NOTE;
        return upload(userId, merged.state, false);
      };

      pendingRef.current = true;
      try {
        // Attempt the request instead of trusting navigator.onLine,
        // which can report offline on a working connection (VPN /
        // virtual adapters) and online with no route to Supabase.
        // The result classifies the status: network failure is
        // offline, missing table is setup-needed, server errors error.
        if (!setupNeededRef.current) setStatus("syncing");
        const knownVersion = versionRef.current;
        if (knownVersion === null) {
          const { data, error } = await (await getSupabase())
            .from("learner_core_state")
            .insert(coreStateToRow(userId, state, 1))
            .select("version")
            .maybeSingle();
          if (userIdRef.current !== userId) return false;
          if (error) {
            const code = (error as { code?: string }).code;
            if (allowRetry && code === "23505") return retryAfterConflict();
            markError(error, "Roadmap sync failed.");
            return false;
          }
          versionRef.current = typeof data?.version === "number" ? data.version : 1;
        } else {
          const { data, error } = await (await getSupabase())
            .from("learner_core_state")
            .update(coreStateToRow(userId, state, knownVersion + 1))
            .eq("user_id", userId)
            .eq("version", knownVersion)
            .select("version");
          if (userIdRef.current !== userId) return false;
          if (error) {
            markError(error, "Roadmap sync failed.");
            return false;
          }
          if (!data || data.length === 0) {
            if (allowRetry) return retryAfterConflict();
            setStatus("error");
            setMessage("Your roadmap changed on another device. It will merge on the next sync.");
            return false;
          }
          versionRef.current =
            typeof data[0]?.version === "number" ? data[0].version : knownVersion + 1;
        }
        markSynced(SYNCED_MESSAGE);
        return true;
      } catch (error) {
        if (userIdRef.current === userId) markError(error, "Roadmap sync failed.");
        return false;
      }
    },
    [fetchRow, markError, markSynced],
  );

  const scheduleFlush = useCallback((delayMs: number) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => void flushRef.current(), delayMs);
  }, []);

  const flushRef = useRef<() => Promise<void>>(async () => undefined);
  flushRef.current = async () => {
    const userId = userIdRef.current;
    if (!userId || !readyRef.current || setupNeededRef.current) return;
    if (busyRef.current) {
      scheduleFlush(300);
      return;
    }
    busyRef.current = true;
    dirtyRef.current = false;
    try {
      await upload(userId, readCoreStateLocal(), true);
    } finally {
      busyRef.current = false;
      if (dirtyRef.current && readyRef.current) scheduleFlush(250);
    }
  };

  const initialLoad = useCallback(
    async (userId: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      lastAttemptRef.current = Date.now();
      // A setup-needed retry probe keeps the "Sync paused" headline
      // until it actually succeeds; flipping to syncing (then possibly
      // offline on a network failure) would hide the actionable state.
      if (!setupNeededRef.current) {
        setStatus("syncing");
        setMessage("Loading your roadmap from your account…");
      }
      try {
        const { data, error } = await fetchRow(userId);
        if (userIdRef.current !== userId) return;
        if (error) {
          markError(error, "Roadmap sync failed.");
          return;
        }
        setupNeededRef.current = false;
        const local = readCoreStateLocal();
        if (!data) {
          versionRef.current = null;
          readyRef.current = true;
          if (ownerChoiceRef.current === "account") {
            // Explicit choice: account wins, and it has nothing stored,
            // so the other account's device copy is cleared locally.
            persistCoreStateLocal(emptyCoreState());
            dispatchCoreStateApplied();
            markSynced("Your account data was loaded on this device.");
          } else if (hasCoreData(local)) {
            // No cloud row yet: claim this device's roadmap.
            await upload(userId, local, true);
          } else {
            markSynced("Your roadmap will sync to your account as you build it.");
          }
          return;
        }
        const cloud = rowToCoreState(data);
        if (!cloud) {
          setStatus("error");
          setMessage("Cloud roadmap data has an unsupported format. Your local roadmap was left untouched.");
          return;
        }
        versionRef.current = typeof data.version === "number" ? data.version : 1;
        readyRef.current = true;
        if (ownerChoiceRef.current === "account") {
          persistCoreStateLocal(cloud);
          dispatchCoreStateApplied();
          markSynced("Your roadmap was loaded from your account.");
        } else if (ownerChoiceRef.current === "device") {
          // Explicit choice: device copy replaces the account's row
          // (version guard still applies via upload).
          await upload(userId, local, true);
        } else if (!hasCoreData(local) && hasCoreData(cloud)) {
          persistCoreStateLocal(cloud);
          dispatchCoreStateApplied();
          markSynced("Your roadmap was loaded from your account.");
        } else if (!hasCoreData(local) && !hasCoreData(cloud)) {
          markSynced("Your roadmap will sync to your account as you build it.");
        } else {
          const merged = mergeCoreState(local, cloud);
          persistCoreStateLocal(merged.state);
          dispatchCoreStateApplied();
          if (merged.cloudReplacedLocal) noteRef.current = REPLACED_NOTE;
          await upload(userId, merged.state, true);
        }
      } catch (error) {
        if (userIdRef.current === userId) markError(error, "Roadmap sync failed.");
      } finally {
        busyRef.current = false;
        if (dirtyRef.current && readyRef.current && userIdRef.current === userId) {
          scheduleFlush(250);
        }
      }
    },
    [fetchRow, markError, markSynced, scheduleFlush, upload],
  );

  const refresh = useCallback(async () => {
    const userId = userIdRef.current;
    if (!userId || busyRef.current) return;
    if (setupNeededRef.current || !readyRef.current) {
      // Setup-needed retries are throttled (one attempt per focus/online
      // event after the migration is run — never a retry loop); other
      // failures (e.g. coming back online) retry immediately.
      if (setupNeededRef.current && Date.now() - lastAttemptRef.current < 5000) return;
      await initialLoad(userId);
      return;
    }
    if (document.visibilityState !== "visible") return;
    busyRef.current = true;
    try {
      const { data, error } = await fetchRow(userId);
      if (userIdRef.current !== userId) return;
      if (error) {
        markError(error, "Roadmap refresh failed.");
        return;
      }
      setupNeededRef.current = false;
      if (!data) {
        versionRef.current = null;
        const local = readCoreStateLocal();
        if (hasCoreData(local)) await upload(userId, local, true);
        else markSynced(SYNCED_MESSAGE);
        return;
      }
      const cloudVersion = typeof data.version === "number" ? data.version : 1;
      if (cloudVersion === versionRef.current) {
        // Cloud unchanged; still push local changes whose upload failed.
        if (pendingRef.current) await upload(userId, readCoreStateLocal(), true);
        else setStatus("synced");
        return;
      }
      const cloud = rowToCoreState(data);
      if (!cloud) {
        setStatus("error");
        setMessage("Cloud roadmap data has an unsupported format. Your local roadmap was left untouched.");
        return;
      }
      versionRef.current = cloudVersion;
      const merged = mergeCoreState(readCoreStateLocal(), cloud);
      persistCoreStateLocal(merged.state);
      dispatchCoreStateApplied();
      if (merged.cloudReplacedLocal) noteRef.current = REPLACED_NOTE;
      await upload(userId, merged.state, true);
    } catch (error) {
      if (userIdRef.current === userId) markError(error, "Roadmap refresh failed.");
    } finally {
      busyRef.current = false;
      if (dirtyRef.current && readyRef.current) scheduleFlush(250);
    }
  }, [fetchRow, initialLoad, markError, markSynced, scheduleFlush, upload]);

  // Sign-in: claim / load / merge. Sign-out: back to local-only.
  useEffect(() => {
    const userId = session?.user.id ?? null;
    userIdRef.current = userId;
    readyRef.current = false;
    setupNeededRef.current = false;
    busyRef.current = false;
    dirtyRef.current = false;
    pendingRef.current = false;
    versionRef.current = null;
    noteRef.current = "";
    window.clearTimeout(timerRef.current);
    if (!userId) {
      setStatus("local");
      setMessage("");
      setLastSyncedAt(loadCoreSyncMeta().lastSyncedAt || null);
      return;
    }
    void initialLoad(userId);
  }, [session?.user.id, initialLoad]);

  // Local core-state saves upload debounced (900ms, like legacy sync).
  useEffect(() => {
    const handleChanged = () => {
      if (!userIdRef.current) return;
      dirtyRef.current = true;
      pendingRef.current = true;
      if (setupNeededRef.current || !readyRef.current) return;
      scheduleFlush(900);
    };
    window.addEventListener(CORE_STATE_CHANGED_EVENT, handleChanged);
    return () => window.removeEventListener(CORE_STATE_CHANGED_EVENT, handleChanged);
  }, [scheduleFlush]);

  useEffect(() => {
    const handleOnline = () => {
      if (!userIdRef.current) return;
      if (!setupNeededRef.current) setStatus("syncing");
      void refresh();
    };
    const handleOffline = () => {
      if (!userIdRef.current || setupNeededRef.current) return;
      setStatus("offline");
      setMessage(OFFLINE_MESSAGE);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const handleFocus = () => void refresh();
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refresh]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return { status, message, lastSyncedAt };
}
