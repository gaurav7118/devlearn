import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { mergeProgress, readLocalProgress } from "../lib/progressStorage";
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

  snapshotRef.current = snapshot;
  onApplyRef.current = onApply;

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) {
      cloudReadyRef.current = false;
      setSyncStatus("local");
      setSyncMessage("");
      return;
    }

    let cancelled = false;
    cloudReadyRef.current = false;
    setSyncStatus("syncing");
    setSyncMessage("Loading cloud progress…");

    async function loadCloudProgress() {
      const local = readLocalProgress();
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

      const remote = data?.data as ProgressSnapshot | undefined;
      const merged = remote ? mergeProgress(local, remote) : local;
      onApplyRef.current(merged);

      const { error: saveError } = await supabase
        .from("user_progress")
        .upsert(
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
      setSyncMessage(
        remote
          ? "Cloud and this device were safely merged."
          : "This device's progress was backed up to your cloud account.",
      );
    }

    loadCloudProgress().catch((error: unknown) => {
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
    const userId = session?.user.id;
    if (!userId || !cloudReadyRef.current) return;

    window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(async () => {
      if (syncBusyRef.current) return;
      syncBusyRef.current = true;
      setSyncStatus("syncing");

      const { error } = await supabase
        .from("user_progress")
        .upsert(
          {
            user_id: userId,
            data: snapshot,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );

      syncBusyRef.current = false;
      if (error) {
        setSyncStatus(navigator.onLine ? "error" : "offline");
        setSyncMessage(error.message);
      } else {
        setSyncStatus(navigator.onLine ? "synced" : "offline");
        setSyncMessage("All changes saved to your account.");
      }
    }, 900);

    return () => window.clearTimeout(syncTimerRef.current);
  }, [snapshot.weeks, snapshot.notes, snapshot.projects, snapshot.goal, snapshot.goalPlan, snapshot.review, snapshot.dsaDone, session?.user.id]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;

    const refresh = async () => {
      if (!cloudReadyRef.current || syncBusyRef.current || !navigator.onLine) return;
      syncBusyRef.current = true;

      const { data, error } = await supabase
        .from("user_progress")
        .select("data")
        .eq("user_id", userId)
        .maybeSingle();

      if (!error && data?.data) {
        const merged = mergeProgress(snapshotRef.current, data.data as ProgressSnapshot);
        onApplyRef.current(merged);
        await supabase
          .from("user_progress")
          .upsert(
            { user_id: userId, data: merged, updated_at: new Date().toISOString() },
            { onConflict: "user_id" },
          );
      }

      syncBusyRef.current = false;
      if (error) {
        setSyncStatus("error");
        setSyncMessage(error.message);
      }
    };

    const handleOnline = () => {
      setSyncStatus("syncing");
      void refresh();
    };
    const handleOffline = () => setSyncStatus("offline");

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [session?.user.id]);

  useEffect(
    () => () => window.clearTimeout(syncTimerRef.current),
    [],
  );

  return { syncStatus, syncMessage };
}
