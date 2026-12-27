import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase } from "../lib/supabase";
import { emptyProgressSnapshot, isProgressSnapshot, mergeProgress, readLocalProgress } from "../lib/progressStorage";
import type { LocalOwnerChoice } from "../lib/localOwner";
import {
  classifyLegacySyncError,
  type LegacySyncStatus,
} from "../lib/syncStatus";
import type { ProgressSnapshot } from "../types";

type SyncStatus = LegacySyncStatus;

const OFFLINE_MESSAGE =
  "You're offline. Changes are saved on this device and will sync when you're online.";

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error
    ? error.message
    : typeof (error as { message?: unknown })?.message === "string"
      ? ((error as { message: string }).message)
      : fallback;

export function useCloudProgressSync(
  session: Session | null,
  snapshot: ProgressSnapshot,
  onApply: (snapshot: ProgressSnapshot) => void,
  ownerChoice: LocalOwnerChoice = "merge",
) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [syncMessage, setSyncMessage] = useState("");
  const cloudReadyRef = useRef(false);
  const syncBusyRef = useRef(false);
  const syncTimerRef = useRef<number | undefined>(undefined);
  const snapshotRef = useRef(snapshot);
  const onApplyRef = useRef(onApply);
  const userIdRef = useRef<string | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => undefined);
  const loadRef = useRef<() => Promise<void>>(async () => undefined);
  const ownerChoiceRef = useRef(ownerChoice);
  ownerChoiceRef.current = ownerChoice;

  snapshotRef.current = snapshot;
  onApplyRef.current = onApply;
  userIdRef.current = session?.user.id ?? null;

  // Network failure reads "Offline"; a coded server error reads
  // "Sync issue". navigator.onLine alone never decides: it can report
  // offline on a working connection and online with no route out.
  const markError = (error: unknown, fallback: string) => {
    const classified = classifyLegacySyncError(error, navigator.onLine);
    setSyncStatus(classified);
    setSyncMessage(classified === "offline" ? OFFLINE_MESSAGE : errorMessage(error, fallback));
  };

  flushRef.current = async () => {
    const userId = userIdRef.current;
    if (!userId || !cloudReadyRef.current) return;
    if (syncBusyRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 300);
      return;
    }

    syncBusyRef.current = true;
    const payload = snapshotRef.current;
    setSyncStatus("syncing");
    try {
      const { error } = await (await getSupabase()).from("user_progress").upsert(
        { user_id: userId, data: payload, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
      if (userIdRef.current !== userId) return;
      if (error) {
        markError(error, "Cloud sync failed.");
      } else {
        // A completed request proves reachability: synced, even if
        // navigator.onLine disagrees.
        setSyncStatus("synced");
        setSyncMessage("All changes saved to your account.");
      }
    } catch (error) {
      if (userIdRef.current === userId) markError(error, "Cloud sync failed.");
    } finally {
      syncBusyRef.current = false;
      if (snapshotRef.current !== payload && cloudReadyRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 250);
      }
    }
  };

  // Initial claim/load/merge. Also the retry path when the first
  // attempt failed (e.g. genuinely offline at sign-in): focus/online
  // re-runs it instead of leaving the status stuck.
  loadRef.current = async () => {
    const userId = userIdRef.current;
    if (!userId || syncBusyRef.current) return;
    syncBusyRef.current = true;
    cloudReadyRef.current = false;
    setSyncStatus("syncing");
    setSyncMessage("Loading cloud progress…");
    try {
      // Include the latest in-memory state as well as localStorage so edits made
      // while the initial request is in flight are not overwritten.
      const local = mergeProgress(readLocalProgress(), snapshotRef.current);
      const { data, error } = await (await getSupabase())
        .from("user_progress")
        .select("data")
        .eq("user_id", userId)
        .maybeSingle();

      if (userIdRef.current !== userId) return;
      if (error) {
        markError(error, "Cloud sync failed.");
        return;
      }

      const latestLocal = mergeProgress(local, snapshotRef.current);
      if (data?.data !== undefined && !isProgressSnapshot(data.data)) {
        setSyncStatus("error");
        setSyncMessage("Cloud data has an unsupported format. Your local progress was left untouched.");
        return;
      }
      const remote = isProgressSnapshot(data?.data) ? data.data : undefined;
      // Account-switch choices: "account" replaces device data with the
      // account's (empty when the account has none); "device" overwrites
      // the account with this device's data; "merge" is the loss-averse
      // union. The user picked explicitly — never guess here.
      const choice = ownerChoiceRef.current;
      const merged =
        choice === "account"
          ? (remote ?? emptyProgressSnapshot())
          : choice === "device"
            ? latestLocal
            : remote
              ? mergeProgress(latestLocal, remote)
              : latestLocal;
      onApplyRef.current(merged);

      const { error: saveError } = await (await getSupabase()).from("user_progress").upsert(
        { user_id: userId, data: merged, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );

      if (userIdRef.current !== userId) return;
      if (saveError) {
        markError(saveError, "Cloud sync failed.");
        return;
      }

      cloudReadyRef.current = true;
      setSyncStatus("synced");
      setSyncMessage(
        ownerChoiceRef.current === "account"
          ? "Your account data was loaded on this device."
          : ownerChoiceRef.current === "device"
            ? "This device's progress was saved to your account."
            : remote
              ? "Cloud and this device were merged."
              : "This device's progress was backed up to your cloud account.",
      );
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 250);
    } catch (error) {
      if (userIdRef.current === userId) markError(error, "Cloud sync failed.");
    } finally {
      syncBusyRef.current = false;
    }
  };

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) {
      cloudReadyRef.current = false;
      window.clearTimeout(syncTimerRef.current);
      setSyncStatus("local");
      setSyncMessage("");
      return;
    }
    void loadRef.current();
  }, [session?.user.id]);

  useEffect(() => {
    if (!session?.user.id || !cloudReadyRef.current) return;
    window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 900);
    return () => window.clearTimeout(syncTimerRef.current);
  }, [
    snapshot.weeks, snapshot.notes, snapshot.projects, snapshot.goal,
    snapshot.goalPlan, snapshot.review, snapshot.dsaDone, snapshot.taskUpdatedAt,
    snapshot.deletedNoteIds, snapshot.deletedProjectIds, session?.user.id,
  ]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;

    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      // First load never succeeded (offline at sign-in, server error):
      // retry the claim/load rather than staying offline/error forever.
      if (!cloudReadyRef.current) {
        await loadRef.current();
        return;
      }
      if (syncBusyRef.current) return;
      syncBusyRef.current = true;
      try {
        const { data, error } = await (await getSupabase()).from("user_progress")
          .select("data").eq("user_id", userId).maybeSingle();
        if (userIdRef.current !== userId) return;
        if (error) throw error;
        if (data?.data !== undefined && !isProgressSnapshot(data.data)) {
          throw new Error("Cloud data has an unsupported format. Local progress was left untouched.");
        }
        if (isProgressSnapshot(data?.data)) {
          const merged = mergeProgress(snapshotRef.current, data.data);
          onApplyRef.current(merged);
          const { error: saveError } = await (await getSupabase()).from("user_progress").upsert(
            { user_id: userId, data: merged, updated_at: new Date().toISOString() },
            { onConflict: "user_id" },
          );
          if (userIdRef.current !== userId) return;
          if (saveError) throw saveError;
        }
        setSyncStatus("synced");
        setSyncMessage("Cloud progress is up to date.");
      } catch (error) {
        if (userIdRef.current === userId) markError(error, "Cloud refresh failed.");
      } finally {
        syncBusyRef.current = false;
        if (cloudReadyRef.current) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 250);
        }
      }
    };

    const handleOnline = () => {
      // Reconnecting re-checks with a real request; the result, not
      // the event, decides synced vs offline.
      void refresh();
    };
    const handleOffline = () => {
      setSyncStatus("offline");
      setSyncMessage(OFFLINE_MESSAGE);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [session?.user.id]);

  useEffect(() => () => window.clearTimeout(syncTimerRef.current), []);
  return { syncStatus, syncMessage };
}
