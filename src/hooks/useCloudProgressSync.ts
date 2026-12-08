import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { isProgressSnapshot, mergeProgress, readLocalProgress } from "../lib/progressStorage";
import type { ProgressSnapshot } from "../types";

type SyncStatus = "local" | "syncing" | "synced" | "offline" | "error";

export function useCloudProgressSync(
  session: Session | null,
  snapshot: ProgressSnapshot,
  onApply: (snapshot: ProgressSnapshot) => void,
) {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [syncMessage, setSyncMessage] = useState("");
  const cloudReadyRef = useRef(false);
  const syncBusyRef = useRef(false);
  const syncTimerRef = useRef<number | undefined>(undefined);
  const snapshotRef = useRef(snapshot);
  const onApplyRef = useRef(onApply);
  const flushRef = useRef<() => Promise<void>>(async () => undefined);

  snapshotRef.current = snapshot;
  onApplyRef.current = onApply;

  flushRef.current = async () => {
    const userId = session?.user.id;
    if (!userId || !cloudReadyRef.current) return;
    if (!navigator.onLine) {
      setSyncStatus("offline");
      setSyncMessage("You're offline. Changes are saved on this device and will sync when you're online.");
      return;
    }
    if (syncBusyRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 300);
      return;
    }

    syncBusyRef.current = true;
    const payload = snapshotRef.current;
    setSyncStatus("syncing");
    try {
      const { error } = await supabase.from("user_progress").upsert(
        { user_id: userId, data: payload, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
      if (error) {
        setSyncStatus(navigator.onLine ? "error" : "offline");
        setSyncMessage(error.message);
      } else {
        setSyncStatus("synced");
        setSyncMessage("All changes saved to your account.");
      }
    } catch (error) {
      setSyncStatus("error");
      setSyncMessage(error instanceof Error ? error.message : "Cloud sync failed.");
    } finally {
      syncBusyRef.current = false;
      if (snapshotRef.current !== payload && cloudReadyRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 250);
      }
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

    let cancelled = false;
    cloudReadyRef.current = false;
    setSyncStatus("syncing");
    setSyncMessage("Loading cloud progress…");

    async function loadCloudProgress() {
      // Include the latest in-memory state as well as localStorage so edits made
      // while the initial request is in flight are not overwritten.
      const local = mergeProgress(readLocalProgress(), snapshotRef.current);
      const { data, error } = await supabase
        .from("user_progress")
        .select("data")
        .eq("user_id", userId)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        setSyncStatus("error");
        setSyncMessage(error.message);
        return;
      }

      const latestLocal = mergeProgress(local, snapshotRef.current);
      if (data?.data !== undefined && !isProgressSnapshot(data.data)) {
        setSyncStatus("error");
        setSyncMessage("Cloud data has an unsupported format. Your local progress was left untouched.");
        return;
      }
      const remote = isProgressSnapshot(data?.data) ? data.data : undefined;
      const merged = remote ? mergeProgress(latestLocal, remote) : latestLocal;
      onApplyRef.current(merged);

      const { error: saveError } = await supabase.from("user_progress").upsert(
        { user_id: userId, data: merged, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );

      if (cancelled) return;
      if (saveError) {
        setSyncStatus("error");
        setSyncMessage(saveError.message);
        return;
      }

      cloudReadyRef.current = true;
      setSyncStatus(navigator.onLine ? "synced" : "offline");
      setSyncMessage(remote
        ? "Cloud and this device were merged."
        : "This device's progress was backed up to your cloud account.");
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 250);
    }

    void loadCloudProgress().catch((error: unknown) => {
      if (!cancelled) {
        setSyncStatus("error");
        setSyncMessage(error instanceof Error ? error.message : "Cloud sync failed.");
      }
    });

    return () => {
      cancelled = true;
    };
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
      if (!cloudReadyRef.current || syncBusyRef.current || !navigator.onLine || document.visibilityState !== "visible") return;
      syncBusyRef.current = true;
      try {
        const { data, error } = await supabase.from("user_progress")
          .select("data").eq("user_id", userId).maybeSingle();
        if (error) throw error;
        if (data?.data !== undefined && !isProgressSnapshot(data.data)) {
          throw new Error("Cloud data has an unsupported format. Local progress was left untouched.");
        }
        if (isProgressSnapshot(data?.data)) {
          const merged = mergeProgress(snapshotRef.current, data.data);
          onApplyRef.current(merged);
          const { error: saveError } = await supabase.from("user_progress").upsert(
            { user_id: userId, data: merged, updated_at: new Date().toISOString() },
            { onConflict: "user_id" },
          );
          if (saveError) throw saveError;
        }
        setSyncStatus("synced");
        setSyncMessage("Cloud progress is up to date.");
      } catch (error) {
        setSyncStatus(navigator.onLine ? "error" : "offline");
        setSyncMessage(error instanceof Error ? error.message : "Cloud refresh failed.");
      } finally {
        syncBusyRef.current = false;
        if (cloudReadyRef.current) {
          window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = window.setTimeout(() => void flushRef.current(), 250);
        }
      }
    };

    const handleOnline = () => {
      setSyncStatus("syncing");
      void refresh();
    };
    const handleOffline = () => setSyncStatus("offline");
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
