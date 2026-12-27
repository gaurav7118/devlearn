import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, mayHaveSupabaseSession } from "../lib/supabase";
import { unifiedWeeks } from "../data/legacyWeeks";
import { createGoalPlan, defaultGoalPlan, todayKey } from "../lib/date";
import { hasMeaningfulProgress, loadValue, loadWeeks, loadProjects, mergeBackupProgress, persistProgress, readLocalProgress, safeSetValue } from "../lib/progressStorage";
import { hasCoreData } from "../lib/coreStateSync";
import { dispatchCoreStateApplied, readCoreStateLocal } from "../lib/learnerPathStorage";
import { classifyStorageKey } from "../lib/multiTab";
import {
  decideLocalOwner,
  loadLocalOwnerId,
  stampLocalOwnerId,
  type LocalOwnerChoice,
} from "../lib/localOwner";
import { useCloudProgressSync } from "./useCloudProgressSync";
import { toggleWeekTask } from "../lib/workspaceActions";
import type { GoalPlan, Note, Project, ProgressSnapshot, Week } from "../types";

const EMPTY_REVIEW = { wins: "", blockers: "", next: "" };
const loadGoalPlan = (): GoalPlan => {
  const saved = loadValue<GoalPlan>("devlearn-goal-plan", defaultGoalPlan());
  return saved.started === true ? createGoalPlan(saved.startDate || "", true) : defaultGoalPlan();
};

export function useLearningProgress() {
  const [weeks, setWeeks] = useState<Week[]>(() => loadWeeks("devlearn-weeks-unified-v1", unifiedWeeks));
  const [notes, setNotes] = useState<Note[]>(() => loadValue("devlearn-notes", []));
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [goal, setGoal] = useState(() => loadValue("devlearn-goal", ""));
  const [goalPlan, setGoalPlan] = useState<GoalPlan>(loadGoalPlan);
  const [review, setReview] = useState(() => loadValue("devlearn-review", EMPTY_REVIEW));
  const [dsaDone, setDsaDone] = useState<string[]>(() => loadValue("devlearn-dsa-done", []));
  const [deletedNoteIds, setDeletedNoteIds] = useState<string[]>(() => loadValue("devlearn-deleted-note-ids", []));
  const [deletedProjectIds, setDeletedProjectIds] = useState<string[]>(() => loadValue("devlearn-deleted-project-ids", []));
  const [taskUpdatedAt, setTaskUpdatedAt] = useState<Record<string, string>>(() => loadValue("devlearn-task-updated-at", {}));
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const progressSnapshot = useMemo<ProgressSnapshot>(() => ({ weeks, notes, projects, goal, goalPlan, review, dsaDone, deletedNoteIds, deletedProjectIds, taskUpdatedAt }), [weeks, notes, projects, goal, goalPlan, review, dsaDone, deletedNoteIds, deletedProjectIds, taskUpdatedAt]);
  const applyProgress = (data: ProgressSnapshot) => {
    setWeeks(data.weeks); setNotes(data.notes); setProjects(data.projects); setGoal(data.goal);
    setGoalPlan(data.goalPlan?.started === true ? createGoalPlan(data.goalPlan.startDate || "", true) : defaultGoalPlan()); setReview(data.review); setDsaDone(data.dsaDone);
    setDeletedNoteIds(data.deletedNoteIds ?? []); setDeletedProjectIds(data.deletedProjectIds ?? []); setTaskUpdatedAt(data.taskUpdatedAt ?? {});
    persistProgress({ ...data, goalPlan: data.goalPlan?.started === true ? createGoalPlan(data.goalPlan.startDate || "", true) : defaultGoalPlan() });
  };

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | null = null;
    if (
      !mayHaveSupabaseSession(
        typeof localStorage !== "undefined" ? localStorage : null,
        window.location.search,
        window.location.hash,
      )
    ) {
      setAuthLoading(false);
      return () => { active = false; };
    }
    getSupabase()
      .then(async (supabase) => {
        const { data, error } = await supabase.auth.getSession();
        if (!active) return;
        if (error) console.error("Unable to restore authentication session:", error.message);
        setSession(data.session);
        setAuthLoading(false);
        subscription = supabase.auth.onAuthStateChange((_event, nextSession) => {
          setSession(nextSession);
          setAuthLoading(false);
        }).data.subscription;
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Unable to restore authentication session:", error);
        setSession(null);
        setAuthLoading(false);
      });
    return () => { active = false; subscription?.unsubscribe(); };
  }, []);

  // Owner gate: if this device's data belongs to a different account,
  // BOTH sync systems stay paused (session withheld) until the user
  // explicitly chooses load-account / keep-device / merge. Guest data
  // (no owner stamp) claims smoothly into the first sign-in.
  const [ownerPromptUserId, setOwnerPromptUserId] = useState<string | null>(null);
  const [ownerChoice, setOwnerChoice] = useState<LocalOwnerChoice>("merge");
  const [syncEnabledFor, setSyncEnabledFor] = useState<string | null>(null);
  const gateCheckedForRef = useRef<string | null>(null);
  useEffect(() => {
    const userId = session?.user.id ?? null;
    if (!userId) {
      gateCheckedForRef.current = null;
      setOwnerPromptUserId(null);
      setSyncEnabledFor(null);
      setOwnerChoice("merge");
      return;
    }
    if (gateCheckedForRef.current === userId) return;
    gateCheckedForRef.current = userId;
    const hasLocalData =
      hasCoreData(readCoreStateLocal()) || hasMeaningfulProgress(readLocalProgress());
    const decision = decideLocalOwner(loadLocalOwnerId(), userId, hasLocalData);
    if (decision.kind === "prompt") {
      setOwnerPromptUserId(userId);
      setSyncEnabledFor(null);
    } else {
      if (decision.stampOwner) stampLocalOwnerId(userId);
      setOwnerPromptUserId(null);
      setSyncEnabledFor(userId);
    }
  }, [session?.user.id]);
  const resolveOwnerChoice = (choice: LocalOwnerChoice) => {
    const userId = session?.user.id;
    if (!userId) return;
    setOwnerChoice(choice);
    stampLocalOwnerId(userId);
    setOwnerPromptUserId(null);
    setSyncEnabledFor(userId);
  };
  const syncSession = session && syncEnabledFor === session.user.id ? session : null;

  // Multi-tab: another tab's writes refresh this tab instead of being
  // overwritten by this tab's next persist (last-write-wins loss).
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      const kind = classifyStorageKey(event.key);
      if (kind === "legacy") applyProgress(readLocalProgress());
      else if (kind === "core") dispatchCoreStateApplied();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // applyProgress is stable enough for this listener's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { syncStatus, syncMessage } = useCloudProgressSync(syncSession, progressSnapshot, applyProgress, ownerChoice);

  useEffect(() => { safeSetValue("devlearn-weeks-unified-v1", weeks); }, [weeks]);
  useEffect(() => { safeSetValue("devlearn-notes", notes); }, [notes]);
  useEffect(() => { safeSetValue("devlearn-projects", projects); }, [projects]);
  useEffect(() => { safeSetValue("devlearn-goal", goal); }, [goal]);
  useEffect(() => { safeSetValue("devlearn-goal-plan", goalPlan); }, [goalPlan]);
  useEffect(() => { safeSetValue("devlearn-review", review); }, [review]);
  useEffect(() => { safeSetValue("devlearn-dsa-done", dsaDone); }, [dsaDone]);
  useEffect(() => { safeSetValue("devlearn-deleted-note-ids", deletedNoteIds); }, [deletedNoteIds]);
  useEffect(() => { safeSetValue("devlearn-deleted-project-ids", deletedProjectIds); }, [deletedProjectIds]);
  useEffect(() => { safeSetValue("devlearn-task-updated-at", taskUpdatedAt); }, [taskUpdatedAt]);

  const allTasks = useMemo(() => weeks.flatMap((week) => week.tasks), [weeks]);
  const completed = allTasks.filter((task) => task.done).length;
  const progress = allTasks.length ? Math.round((completed / allTasks.length) * 100) : 0;
  const completedWeeks = weeks.filter((week) => week.tasks.length > 0 && week.tasks.every((task) => task.done)).length;
  const weeksBehind = useMemo(() => {
    if (!goalPlan.started || !goalPlan.startDate) return 0;
    const elapsed = Math.max(0, Math.floor((new Date(todayKey() + "T12:00:00").getTime() - new Date(goalPlan.startDate + "T12:00:00").getTime()) / (7 * 86400000)));
    return Math.max(0, Math.min(24, elapsed) - completedWeeks);
  }, [goalPlan.startDate, completedWeeks]);
  const projectedDate = useMemo(() => {
    if (!goalPlan.started || !goalPlan.targetDate) return "";
    const date = new Date(goalPlan.targetDate + "T12:00:00");
    date.setDate(date.getDate() + weeksBehind * 7);
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }, [goalPlan.targetDate, weeksBehind]);
  const nextTasks = useMemo(() => weeks.flatMap((week) => week.tasks.filter((task) => !task.done).map((task) => ({ ...task, week: week.week }))).slice(0, 4), [weeks]);
  const mergeBackup = (backup: ProgressSnapshot) => applyProgress(mergeBackupProgress(backup, progressSnapshot));
  const toggleTask = (weekNumber: number, taskId: string) => {
    setWeeks((current) => toggleWeekTask(current, weekNumber, taskId));
    setTaskUpdatedAt((current) => ({ ...current, [taskId]: new Date().toISOString() }));
  };
  const setProjectStatus = (id: string, status: string) => setProjects((current) => current.map((project) => project.id === id ? { ...project, status } : project));
  const deleteNote = (id: string) => {
    setNotes((current) => current.filter((note) => note.id !== id));
    setDeletedNoteIds((current) => current.includes(id) ? current : [...current, id]);
  };
  const restoreNote = (note: (typeof notes)[number]) => {
    setNotes((current) => current.some((item) => item.id === note.id) ? current : [note, ...current]);
    setDeletedNoteIds((current) => current.filter((id) => id !== note.id));
  };
  const deleteProject = (id: string) => {
    setProjects((current) => current.filter((project) => project.id !== id));
    setDeletedProjectIds((current) => current.includes(id) ? current : [...current, id]);
  };

  return {
    weeks, setWeeks, notes, setNotes, projects, setProjects, goal, setGoal, goalPlan, setGoalPlan, review, setReview, dsaDone, setDsaDone,
    deleteNote, restoreNote, deleteProject, mergeBackup, deletedNoteIds, deletedProjectIds, taskUpdatedAt,
    session, authLoading, syncStatus, syncMessage,
    syncSession, ownerChoice, ownerPromptUserId, resolveOwnerChoice, allTasks, completed, progress, completedWeeks, weeksBehind, projectedDate, nextTasks,
    toggleTask, setProjectStatus,
  };
}
