import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { unifiedWeeks } from "../data/unifiedCurriculum";
import { starterNotes, starterProjects } from "../data/seedData";
import { createGoalPlan, defaultGoalPlan, todayKey } from "../lib/date";
import { loadValue, loadWeeks, loadProjects, mergeProgress, persistProgress, safeSetValue } from "../lib/progressStorage";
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
  const [notes, setNotes] = useState<Note[]>(() => loadValue("devlearn-notes", starterNotes));
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [goal, setGoal] = useState(() => loadValue("devlearn-goal", "4 hours"));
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
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) console.error("Unable to restore authentication session:", error.message);
        setSession(data.session);
        setAuthLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Unable to restore authentication session:", error);
        setSession(null);
        setAuthLoading(false);
      });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const { syncStatus, syncMessage } = useCloudProgressSync(session, progressSnapshot, applyProgress);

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
  useEffect(() => {
    setProjects((current) => {
      const existingIds = new Set(current.map((project) => project.id));
      const deletedIds = new Set(deletedProjectIds);
      return [...current, ...starterProjects.filter((project) => !existingIds.has(project.id) && !deletedIds.has(project.id))];
    });
  }, [deletedProjectIds]);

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
  const mergeBackup = (backup: ProgressSnapshot) => applyProgress(mergeProgress({ ...backup, deletedNoteIds: [], deletedProjectIds: [] }, progressSnapshot));
  const toggleTask = (weekNumber: number, taskId: string) => {
    setWeeks((current) => toggleWeekTask(current, weekNumber, taskId));
    setTaskUpdatedAt((current) => ({ ...current, [taskId]: new Date().toISOString() }));
  };
  const setProjectStatus = (id: string, status: string) => setProjects((current) => current.map((project) => project.id === id ? { ...project, status } : project));
  const deleteNote = (id: string) => {
    setNotes((current) => current.filter((note) => note.id !== id));
    setDeletedNoteIds((current) => current.includes(id) ? current : [...current, id]);
  };
  const deleteProject = (id: string) => {
    setProjects((current) => current.filter((project) => project.id !== id));
    setDeletedProjectIds((current) => current.includes(id) ? current : [...current, id]);
  };

  return {
    weeks, setWeeks, notes, setNotes, projects, setProjects, goal, setGoal, goalPlan, setGoalPlan, review, setReview, dsaDone, setDsaDone,
    deleteNote, deleteProject, mergeBackup, deletedNoteIds, deletedProjectIds, taskUpdatedAt,
    session, authLoading, syncStatus, syncMessage, allTasks, completed, progress, completedWeeks, weeksBehind, projectedDate, nextTasks,
    toggleTask, setProjectStatus,
  };
}
