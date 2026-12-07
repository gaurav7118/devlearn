import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { unifiedWeeks } from "../data/unifiedCurriculum";
import { starterNotes, starterProjects } from "../data/seedData";
import { createGoalPlan, defaultGoalPlan, todayKey } from "../lib/date";
import { loadValue, loadWeeks, loadProjects, persistProgress } from "../lib/progressStorage";
import { useCloudProgressSync } from "./useCloudProgressSync";
import type { GoalPlan, Note, Project, ProgressSnapshot, Week } from "../types";

const EMPTY_REVIEW = { wins: "", blockers: "", next: "" };

const loadGoalPlan = (): GoalPlan => {
  const saved = loadValue<GoalPlan>("devlearn-goal-plan", defaultGoalPlan());
  // Recalculate legacy six-month targets using the actual 24-week curriculum duration.
  return createGoalPlan(saved.startDate || "");
};

export function useLearningProgress() {
  const [weeks, setWeeks] = useState<Week[]>(() => loadWeeks("devlearn-weeks-unified-v1", unifiedWeeks));
  const [notes, setNotes] = useState<Note[]>(() => loadValue("devlearn-notes", starterNotes));
  const [projects, setProjects] = useState<Project[]>(() => loadProjects());
  const [goal, setGoal] = useState(() => loadValue("devlearn-goal", "4 hours"));
  const [goalPlan, setGoalPlan] = useState<GoalPlan>(loadGoalPlan);
  const [review, setReview] = useState(() => loadValue("devlearn-review", EMPTY_REVIEW));
  const [dsaDone, setDsaDone] = useState<string[]>(() => loadValue("devlearn-dsa-done", []));
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const progressSnapshot = useMemo<ProgressSnapshot>(() => ({
    weeks, notes, projects, goal, goalPlan, review, dsaDone,
  }), [weeks, notes, projects, goal, goalPlan, review, dsaDone]);

  const applyProgress = (data: ProgressSnapshot) => {
    setWeeks(data.weeks);
    setNotes(data.notes);
    setProjects(data.projects);
    setGoal(data.goal);
    setGoalPlan(createGoalPlan(data.goalPlan?.startDate || ""));
    setReview(data.review);
    setDsaDone(data.dsaDone);
    persistProgress({ ...data, goalPlan: createGoalPlan(data.goalPlan?.startDate || "") });
  };

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setAuthLoading(false);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthLoading(false);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const { syncStatus, syncMessage } = useCloudProgressSync(session, progressSnapshot, applyProgress);

  useEffect(() => { localStorage.setItem("devlearn-weeks-unified-v1", JSON.stringify(weeks)); }, [weeks]);
  useEffect(() => { localStorage.setItem("devlearn-notes", JSON.stringify(notes)); }, [notes]);
  useEffect(() => { localStorage.setItem("devlearn-projects", JSON.stringify(projects)); }, [projects]);
  useEffect(() => { localStorage.setItem("devlearn-goal", JSON.stringify(goal)); }, [goal]);
  useEffect(() => { localStorage.setItem("devlearn-goal-plan", JSON.stringify(goalPlan)); }, [goalPlan]);
  useEffect(() => { localStorage.setItem("devlearn-review", JSON.stringify(review)); }, [review]);
  useEffect(() => { localStorage.setItem("devlearn-dsa-done", JSON.stringify(dsaDone)); }, [dsaDone]);
  useEffect(() => {
    setProjects((current) => {
      const existingIds = new Set(current.map((project) => project.id));
      return [...current, ...starterProjects.filter((project) => !existingIds.has(project.id))];
    });
  }, []);

  const allTasks = useMemo(() => weeks.flatMap((week) => week.tasks), [weeks]);
  const completed = allTasks.filter((task) => task.done).length;
  const progress = allTasks.length ? Math.round((completed / allTasks.length) * 100) : 0;
  const completedWeeks = weeks.filter((week) => week.tasks.length > 0 && week.tasks.every((task) => task.done)).length;
  const weeksBehind = useMemo(() => {
    if (!goalPlan.startDate) return 0;
    const elapsed = Math.max(0, Math.floor(
      (new Date(todayKey() + "T12:00:00").getTime() - new Date(goalPlan.startDate + "T12:00:00").getTime()) / (7 * 86400000),
    ));
    return Math.max(0, Math.min(24, elapsed) - completedWeeks);
  }, [goalPlan.startDate, completedWeeks]);
  const projectedDate = useMemo(() => {
    if (!goalPlan.targetDate) return "";
    const date = new Date(goalPlan.targetDate + "T12:00:00");
    date.setDate(date.getDate() + weeksBehind * 7);
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }, [goalPlan.targetDate, weeksBehind]);
  const nextTasks = useMemo(
    () => weeks.flatMap((week) => week.tasks.filter((task) => !task.done).map((task) => ({ ...task, week: week.week }))).slice(0, 4),
    [weeks],
  );

  const toggleTask = (weekNumber: number, taskId: string) => {
    setWeeks((current) => current.map((week) => week.week === weekNumber
      ? { ...week, tasks: week.tasks.map((task) => task.id === taskId ? { ...task, done: !task.done } : task) }
      : week));
  };
  const setProjectStatus = (id: string, status: string) => {
    setProjects((current) => current.map((project) => project.id === id ? { ...project, status } : project));
  };

  return {
    weeks, setWeeks, notes, setNotes, projects, setProjects, goal, setGoal,
    goalPlan, setGoalPlan, review, setReview, dsaDone, setDsaDone,
    session, authLoading, syncStatus, syncMessage, allTasks, completed,
    progress, completedWeeks, weeksBehind, projectedDate, nextTasks,
    toggleTask, setProjectStatus,
  };
}
