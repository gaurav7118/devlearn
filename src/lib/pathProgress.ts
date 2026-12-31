import type { LearnerProfile, Skill, SkillGraph, SkillResource } from "../types";
import {
  alignToStudyDay,
  calendarWeeksForHours,
  finishDateForHours,
  weekCapacityHours,
  type GeneratedPath,
} from "./pathEngine";
import type { ProjectCompletions, SkillCompletions, SkillState } from "./learnerPathStorage";
import { isPartialSkillCompletion, skillPartStateOf, skillStateOf } from "./learnerPathStorage";
import { presentedResources, roadmapWeeks, type PresentedResource } from "./pathPresentation";
import { prerequisiteWarningText } from "./clarityLabels";

/**
 * Progress logic for the dashboard "Today" home (Phase 2b).
 * Pure functions over the saved path + local completions, so the
 * retention rules are testable: today-only focus sized to the learner's
 * weekly hours, a forgiving weekly streak (never daily guilt), and
 * behind-schedule detection that offers a re-plan instead of blame.
 */

const round1 = (value: number): number => Math.round(value * 10) / 10;

const dayMs = 24 * 60 * 60 * 1000;

/** Parse yyyy-mm-dd (or an ISO timestamp's date part) to UTC ms. NaN if bad. */
const parseDay = (value: string): number => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return NaN;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

/** Monday (UTC) of the week containing the given day, as yyyy-mm-dd. */
export const weekStartOf = (value: string): string => {
  const ms = parseDay(value);
  if (Number.isNaN(ms)) return "";
  const date = new Date(ms);
  const sinceMonday = (date.getUTCDay() + 6) % 7;
  return new Date(ms - sinceMonday * dayMs).toISOString().slice(0, 10);
};

const addWeeks = (weekStart: string, weeks: number): string =>
  new Date(parseDay(weekStart) + weeks * 7 * dayMs).toISOString().slice(0, 10);

/**
 * Forgiving weekly streak: consecutive weeks with at least one
 * completion/activity. The current week never breaks the streak — if
 * nothing is done yet this week, counting starts from last week, so a
 * quiet Monday morning does not wipe out months of consistency.
 */
export const weeklyStreak = (activityDates: string[], today: string): number => {
  const activeWeeks = new Set(
    activityDates.map(weekStartOf).filter((week) => week !== ""),
  );
  if (activeWeeks.size === 0) return 0;
  let cursor = weekStartOf(today);
  if (!activeWeeks.has(cursor)) cursor = addWeeks(cursor, -1);
  let streak = 0;
  while (activeWeeks.has(cursor)) {
    streak += 1;
    cursor = addWeeks(cursor, -1);
  }
  return streak;
};

/**
 * Completion timestamps for streak/activity. "Known" (skipped) skills
 * count toward progress but NOT the streak — the streak stays a record
 * of actual learning weeks, so skipping basics cannot inflate it.
 */
export const activityDates = (
  skillCompletions: SkillCompletions,
  projectCompletions: ProjectCompletions,
): string[] => [
  ...Object.values(skillCompletions)
    .filter((item) => item.state !== "known")
    .map((item) => item.completedAt),
  ...Object.values(projectCompletions)
    .map((item) => item.completedAt)
    .filter((value) => value !== ""),
];

export type PathProgress = {
  /** Completed through learning. */
  skillsDone: number;
  /** Skipped because already known; counts toward progress/hours. */
  skillsKnown: number;
  skillsTotal: number;
  projectsDone: number;
  projectsTotal: number;
  /** Skills + projects combined, 0-100. */
  percent: number;
  hoursDone: number;
  hoursTotal: number;
  /** Soft-gate current week: earliest week with unfinished required
      skills (done/known complete). Calendar passing never advances
      it; random future completions are banked, not advancement. */
  currentWeek: number;
  /** Unfinished required skills occurring in the current week. */
  skillsLeftThisWeek: number;
  /** Resolved skills first scheduled after the current week. */
  bankedAhead: number;
  totalWeeks: number;
  /** Phase id of the next incomplete skill (last phase when finished). */
  currentPhaseId: string;
  allDone: boolean;
};

const skillHoursInPath = (path: GeneratedPath): Map<string, number> => {
  const hours = new Map<string, number>();
  for (const week of path.weeks) {
    for (const item of week.items) {
      hours.set(`${item.kind}:${item.id}`, round1((hours.get(`${item.kind}:${item.id}`) ?? 0) + item.hours));
    }
  }
  return hours;
};

/**
 * Three-state skill status. A record decides done vs known; a skill
 * pinned by a re-plan with no record is legacy "done". Known skills
 * stay in the plan view with resources accessible — skipping never
 * deletes anything, it just moves the focus forward.
 */
/** Every weekly occurrence of each skill in the current slicing. */
export const skillOccurrences = (
  path: GeneratedPath,
): Map<string, { partIndex: number; partCount: number; hours: number; displayWeek: number }[]> => {
  const bySkill = new Map<string, { partIndex: number; partCount: number; hours: number; displayWeek: number }[]>();
  for (const week of roadmapWeeks(path)) {
    for (const item of week.items) {
      if (item.kind !== "skill") continue;
      const list = bySkill.get(item.id) ?? [];
      list.push({ partIndex: item.partIndex, partCount: item.partCount, hours: item.hours, displayWeek: week.displayWeek });
      bySkill.set(item.id, list);
    }
  }
  return bySkill;
};

/**
 * State of one weekly occurrence. A part-wise record resolves only
 * its ticked parts; known / legacy whole done / re-plan-pinned
 * resolve every part.
 */
export const skillPartState = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  skillId: string,
  partIndex: number,
): SkillState => {
  const state = skillPartStateOf(skillCompletions, skillId, partIndex);
  if (state !== "todo") return state;
  if (isPartialSkillCompletion(skillCompletions, skillId)) return "todo";
  return path.completedSkillIds.includes(skillId) ? "done" : "todo";
};

export const isSkillPartResolved = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  skillId: string,
  partIndex: number,
): boolean => skillPartState(path, skillCompletions, skillId, partIndex) !== "todo";

export const skillState = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  skillId: string,
): SkillState => {
  const recordState = skillStateOf(skillCompletions, skillId);
  if (recordState === "known") return "known";
  const occurrences = skillOccurrences(path).get(skillId) ?? [];
  if (occurrences.length > 0) {
    return occurrences.every((occurrence) =>
      isSkillPartResolved(path, skillCompletions, skillId, occurrence.partIndex),
    )
      ? "done"
      : "todo";
  }
  if (recordState !== "todo") return recordState;
  return path.completedSkillIds.includes(skillId) ? "done" : "todo";
};

/** Skills fully resolved (all parts done, or known) — safe to pin on re-plan. */
export const resolvedSkillIds = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
): string[] =>
  [...new Set([...path.completedSkillIds, ...path.skillIds])].filter(
    (id) => skillState(path, skillCompletions, id) !== "todo",
  );

/** Done or known — either way the skill no longer needs scheduling. */
export const isSkillResolved = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  skillId: string,
): boolean => skillState(path, skillCompletions, skillId) !== "todo";

/** @deprecated Use isSkillResolved; kept for existing callers. */
export const isSkillDone = isSkillResolved;

export type SkillFilter = "all" | "remaining" | "done" | "known";

export const matchesSkillFilter = (state: SkillState, filter: SkillFilter): boolean =>
  filter === "all" ||
  (filter === "remaining" && state === "todo") ||
  filter === state;

export const isProjectDone = (
  path: GeneratedPath,
  projectCompletions: ProjectCompletions,
  projectId: string,
): boolean =>
  Boolean(projectCompletions[projectId]?.completedAt) ||
  path.completedProjectIds.includes(projectId);

export type SoftGate = {
  /** Display week (1-based) of the earliest unfinished-skill week. */
  currentWeek: number;
  skillsLeftThisWeek: number;
  bankedAhead: number;
  allSkillsResolved: boolean;
};

/**
 * Soft-gate tracking (no hard lock): current week is the earliest
 * week containing an unfinished required skill; done/known both
 * count complete. Future completions bank ahead without advancing
 * the current week; when it fully resolves, advancement skips
 * fully-banked weeks. Dates play no part. A split skill is one
 * skill: it blocks every week it occurs in until resolved at skill
 * level, and counts once in skills-left/banked tallies.
 */
export const softGateProgress = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
): SoftGate => {
  const weeks = roadmapWeeks(path);
  for (const week of weeks) {
    const left = week.items.filter(
      (item) =>
        item.kind === "skill" &&
        !isSkillPartResolved(path, skillCompletions, item.id, item.partIndex),
    );
    if (left.length > 0) {
      // Banked = resolved occurrences scheduled after this week
      // (a future Part 2 ticked early counts; it just cannot advance
      // the current week while Part 1 is open).
      const bankedAhead = weeks
        .filter((later) => later.displayWeek > week.displayWeek)
        .flatMap((later) => later.items)
        .filter(
          (item) =>
            item.kind === "skill" &&
            isSkillPartResolved(path, skillCompletions, item.id, item.partIndex),
        ).length;
      return {
        currentWeek: week.displayWeek,
        skillsLeftThisWeek: left.length,
        bankedAhead,
        allSkillsResolved: false,
      };
    }
  }
  return {
    currentWeek: Math.max(1, weeks.length),
    skillsLeftThisWeek: 0,
    bankedAhead: 0,
    allSkillsResolved: true,
  };
};

export const pathProgress = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  projectCompletions: ProjectCompletions,
  graph: SkillGraph,
  today: string,
): PathProgress => {
  const skillIds = [...new Set([...path.completedSkillIds, ...path.skillIds])];
  const projectIds = [...new Set([...path.completedProjectIds, ...path.projectIds])];
  const skillsDone = skillIds.filter((id) => skillState(path, skillCompletions, id) === "done").length;
  const skillsKnown = skillIds.filter((id) => skillState(path, skillCompletions, id) === "known").length;
  const projectsDone = projectIds.filter((id) =>
    isProjectDone(path, projectCompletions, id),
  ).length;
  const total = skillIds.length + projectIds.length;
  const done = skillsDone + skillsKnown + projectsDone;

  const inPathHours = skillHoursInPath(path);
  const skillById = new Map(graph.skills.map((skill) => [skill.id, skill]));
  const projectById = new Map(graph.projects.map((project) => [project.id, project]));
  // Completed work pinned by a re-plan is no longer scheduled in weeks;
  // count its graph estimate so hours done/total stay honest across re-plans.
  const pinnedSkillHours = path.completedSkillIds
    .filter((id) => !inPathHours.has(`skill:${id}`))
    .reduce((sum, id) => sum + (skillById.get(id)?.estimatedHours ?? 0), 0);
  const pinnedProjectHours = path.completedProjectIds
    .filter((id) => !inPathHours.has(`project:${id}`))
    .reduce((sum, id) => sum + (projectById.get(id)?.estimatedHours ?? 0), 0);
  const hoursTotal = round1(path.totalHours + pinnedSkillHours + pinnedProjectHours);
  let hoursDone = round1(pinnedSkillHours + pinnedProjectHours);
  // Part-wise: each resolved occurrence contributes its own slice
  // hours, so ticking Part 1 credits Part 1's hours only.
  for (const week of roadmapWeeks(path)) {
    for (const item of week.items) {
      const itemDone =
        item.kind === "skill"
          ? isSkillPartResolved(path, skillCompletions, item.id, item.partIndex)
          : isProjectDone(path, projectCompletions, item.id);
      if (itemDone) hoursDone = round1(hoursDone + item.hours);
    }
  }

  const displayTotalWeeks = Math.max(1, roadmapWeeks(path).length || path.totalWeeks);
  // Soft gate, not calendar: passing dates never advance the week.
  const gate = softGateProgress(path, skillCompletions);
  const currentWeek = Math.min(gate.currentWeek, displayTotalWeeks);

  const nextSkillId = path.skillIds.find((id) => !isSkillDone(path, skillCompletions, id));
  const lastSkillId = skillIds[skillIds.length - 1];
  const currentPhaseId =
    skillById.get(nextSkillId ?? lastSkillId ?? "")?.phase ?? "";

  return {
    skillsDone,
    skillsKnown,
    skillsTotal: skillIds.length,
    projectsDone,
    projectsTotal: projectIds.length,
    percent: total === 0 ? 100 : Math.round((done / total) * 100),
    hoursDone,
    hoursTotal,
    currentWeek,
    skillsLeftThisWeek: gate.skillsLeftThisWeek,
    bankedAhead: gate.bankedAhead,
    totalWeeks: displayTotalWeeks,
    currentPhaseId,
    allDone: total > 0 && done === total,
  };
};

export type PhaseProgress = {
  phaseId: string;
  title: string;
  /** Completed through learning. */
  done: number;
  /** Skipped because already known; counts toward resolved. */
  known: number;
  total: number;
  resolved: number;
  /** 0-100, resolved/total. */
  percent: number;
  complete: boolean;
  /** Phase of the next incomplete skill; false everywhere when finished. */
  current: boolean;
};

/**
 * Live per-phase progress for the Roadmap phases list (Phase 2d).
 * Phases appear in graph order, only when the path contains their
 * skills; pinned completed skills from a re-plan still count.
 */
export const phaseProgress = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  graph: SkillGraph,
): PhaseProgress[] => {
  const skillById = new Map(graph.skills.map((skill) => [skill.id, skill]));
  const skillIds = [...new Set([...path.completedSkillIds, ...path.skillIds])];
  const nextSkillId = path.skillIds.find((id) => !isSkillResolved(path, skillCompletions, id));
  const currentPhaseId = nextSkillId ? skillById.get(nextSkillId)?.phase : undefined;
  const byPhase = new Map<string, { done: number; known: number; total: number }>();
  for (const id of skillIds) {
    const phase = skillById.get(id)?.phase;
    if (!phase) continue;
    const entry = byPhase.get(phase) ?? { done: 0, known: 0, total: 0 };
    entry.total += 1;
    const state = skillState(path, skillCompletions, id);
    if (state === "done") entry.done += 1;
    else if (state === "known") entry.known += 1;
    byPhase.set(phase, entry);
  }
  const titleById = new Map(graph.phases.map((phase) => [phase.id, phase.title]));
  const orderedIds = [
    ...graph.phases.map((phase) => phase.id).filter((id) => byPhase.has(id)),
    ...[...byPhase.keys()].filter((id) => !titleById.has(id)),
  ];
  return orderedIds.map((phaseId) => {
    const entry = byPhase.get(phaseId)!;
    const resolved = entry.done + entry.known;
    return {
      phaseId,
      title: titleById.get(phaseId) ?? phaseId,
      done: entry.done,
      known: entry.known,
      total: entry.total,
      resolved,
      percent: entry.total === 0 ? 100 : Math.round((resolved / entry.total) * 100),
      complete: entry.total > 0 && resolved === entry.total,
      current: phaseId === currentPhaseId,
    };
  });
};

export type TodayFocusItem = {
  skill: Skill;
  /** Remaining hours for this skill (unresolved week slices only). */
  hours: number;
  /** Next open part when split across weeks (1-based; 1 when unsplit). */
  partIndex: number;
  partCount: number;
  /** Recommended primary resource for this learner, if any. */
  resource?: SkillResource;
  resourceLevelLabel: string;
  speedTip: string;
  /**
   * Remaining pick-one options in the same level-aware order Roadmap
   * shows, for the Today card's collapsed "More options" expandable.
   */
  alternatives: PresentedResource[];
};

export type TodayFocus = {
  items: TodayFocusItem[];
  /** Sum of focus skill hours — roughly one week at the learner's pace. */
  focusHours: number;
  /** Project to keep warm alongside, when one is started or due soon. */
  projectId?: string;
  projectStarted: boolean;
};

/**
 * Today-only focus: the next incomplete skills in plan order, gathered
 * until they roughly fill one week at the learner's weekly hours
 * (always at least one, at most three — anti-overwhelm). Completed
 * skills are skipped wherever they sit, so ticking things off out of
 * order still moves the focus forward.
 */
export const todayFocus = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  projectCompletions: ProjectCompletions,
  graph: SkillGraph,
  profile: LearnerProfile,
): TodayFocus => {
  const skillById = new Map(graph.skills.map((skill) => [skill.id, skill]));
  const inPathHours = skillHoursInPath(path);
  const occurrences = skillOccurrences(path);
  const items: TodayFocusItem[] = [];
  let focusHours = 0;
  for (const skillId of path.skillIds) {
    if (items.length >= 3) break;
    if (isSkillDone(path, skillCompletions, skillId)) continue;
    const skill = skillById.get(skillId);
    if (!skill) continue;
    // Part-wise: only unresolved slices are still "now" work.
    const openParts = (occurrences.get(skillId) ?? []).filter(
      (occurrence) => !isSkillPartResolved(path, skillCompletions, skillId, occurrence.partIndex),
    );
    const hours = openParts.length
      ? round1(openParts.reduce((sum, occurrence) => sum + occurrence.hours, 0))
      : inPathHours.get(`skill:${skillId}`) ?? skill.estimatedHours;
    // Never present more than one week's budget as "now" (strict
    // cap, no tolerance): the next skill waits until the
    // current focus is done. A single first skill larger than the
    // pace is shown alone with a spans-weeks hint in the UI.
    if (
      items.length > 0 &&
      focusHours + hours > weekCapacityHours(path.weeklyHours)
    ) break;
    const context = {
      experienceBand: profile.experienceBand,
      rating: skill.ratingKey ? profile.ratings[skill.ratingKey] : undefined,
    };
    const presented = presentedResources(skill.resources, profile.learningStyle, context);
    const primary = presented[0];
    items.push({
      skill,
      hours,
      partIndex: openParts[0]?.partIndex ?? 1,
      partCount: openParts[0]?.partCount ?? 1,
      resource: primary?.resource,
      resourceLevelLabel: primary?.levelLabel ?? "",
      speedTip: primary?.speedTip ?? "",
      alternatives: presented.slice(1),
    });
    focusHours = round1(focusHours + hours);
  }

  // Project in progress: one already started (checklist/evidence touched)
  // wins; otherwise the next incomplete project scheduled within the
  // focus window's weeks, so proof-of-skill stays visible, not distant.
  let projectId: string | undefined;
  let projectStarted = false;
  for (const id of path.projectIds) {
    if (isProjectDone(path, projectCompletions, id)) continue;
    const completion = projectCompletions[id];
    if (completion && (completion.checkedItems.length > 0 || completion.evidenceUrl.trim() !== "")) {
      projectId = id;
      projectStarted = true;
      break;
    }
  }
  if (!projectId && items.length === 0) {
    // All skills done, project(s) remain: the project is the focus.
    projectId = path.projectIds.find((id) => !isProjectDone(path, projectCompletions, id));
  }
  if (!projectId && items.length > 0) {
    const focusSkillIds = new Set(items.map((item) => item.skill.id));
    const focusWeekIndexes = path.weeks
      .filter((week) => week.skillIds.some((id) => focusSkillIds.has(id)))
      .map((week) => week.weekIndex);
    const lastFocusWeek = focusWeekIndexes.length ? Math.max(...focusWeekIndexes) : -1;
    for (const week of path.weeks) {
      if (week.weekIndex > lastFocusWeek + 1) break;
      const due = week.projectIds.find((id) => !isProjectDone(path, projectCompletions, id));
      if (due) {
        projectId = due;
        break;
      }
    }
  }

  return { items, focusHours, projectId, projectStarted };
};

export type DynamicTimeline = {
  remainingHours: number;
  /** Whole weeks of work left at the learner's weekly pace. */
  remainingWeeks: number;
  /** Finish date if the remaining work proceeds at the weekly pace from today. */
  projectedFinishDate: string;
  /** Finish date on the saved plan, retained for comparison. */
  plannedFinishDate: string;
  /** Positive = ahead of the original plan, negative = behind (in weeks). */
  paceWeeks: number;
  pace: "ahead" | "on-track" | "behind";
  /** Soft-gate current week (earliest unfinished-skill week), 1-based. */
  effectiveWeek: number;
};

const addDays = (day: string, days: number): string =>
  new Date(parseDay(day) + days * dayMs).toISOString().slice(0, 10);

const validStudyDays = (studyDays?: number[]): number[] =>
  [...new Set((studyDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();

/**
 * Date of the n-th study session (0-based) on/after today, when weekly
 * hours are spread evenly across the chosen study days. Without study
 * days, sessions are treated as one block per week.
 */
const studySessionDate = (
  today: string,
  sessionIndex: number,
  studyDays: number[],
): string => {
  if (studyDays.length === 0) return addDays(today, Math.floor(sessionIndex) * 7);
  let remaining = Math.floor(sessionIndex);
  let cursor = parseDay(today);
  // Bounded scan: at most one week of waiting per session plus a week.
  const maxScan = (remaining + 1) * 7 + 7;
  for (let scanned = 0; scanned < maxScan; scanned += 1) {
    if (studyDays.includes(new Date(cursor).getUTCDay())) {
      if (remaining === 0) return new Date(cursor).toISOString().slice(0, 10);
      remaining -= 1;
    }
    cursor += dayMs;
  }
  return today;
};

/**
 * Live remaining-time model: skipping or completing work immediately
 * shrinks the remaining hours, weeks and projected finish date — the
 * initially assigned total time is a starting estimate, not a fixed
 * sentence. Pace compares hours done/known against the hours the
 * original plan expected by today.
 */
export const dynamicTimeline = (
  path: GeneratedPath,
  progress: PathProgress,
  today: string,
  studyDays?: number[],
): DynamicTimeline => {
  const weeklyHours = Math.max(1, path.weeklyHours);
  const remainingHours = round1(Math.max(0, progress.hoursTotal - progress.hoursDone));
  const remainingWeeks = calendarWeeksForHours(remainingHours, weeklyHours);
  const days = validStudyDays(studyDays ?? path.profileSnapshot?.studyDays);
  const alignedStart = alignToStudyDay(path.startDate, days);

  // Planned finish is recomputed from the scheduled hours at the
  // CURRENT pace, so changing weekly hours in Weekly review updates
  // every surface instead of leaving a stale saved end date behind.
  const plannedFinishDate = finishDateForHours(
    alignedStart,
    path.totalHours,
    weeklyHours,
    days,
  );
  // Projected finish: remaining work from today (or the planned
  // start, when that is still ahead) at the same pace/model. At the
  // start with nothing done, projected == planned exactly; marking
  // work done can only move it earlier, undo restores it exactly,
  // and idle weeks slide it later — forgiving, never guilt debt.
  const anchor = parseDay(today) > parseDay(alignedStart) ? today : alignedStart;
  const projectedFinishDate =
    remainingHours === 0
      ? today
      : finishDateForHours(anchor, remainingHours, weeklyHours, days);

  // Pace is the gap between the two finish dates, so "ahead" can
  // never be claimed while the finish date moved later.
  const paceWeeks = round1(
    (parseDay(plannedFinishDate) - parseDay(projectedFinishDate)) / (7 * dayMs),
  );
  const pace = progress.allDone || paceWeeks >= 0.5
    ? "ahead"
    : paceWeeks <= -0.5
      ? "behind"
      : "on-track";

  const totalWeeks = Math.max(1, roadmapWeeks(path).length || path.totalWeeks);
  return {
    remainingHours,
    remainingWeeks,
    projectedFinishDate,
    plannedFinishDate,
    paceWeeks,
    pace,
    // Soft gate: earliest week with unfinished required skills.
    // Random future completions bank ahead; they do not advance it.
    effectiveWeek: Math.min(Math.max(1, progress.currentWeek), totalWeeks),
  };
};

export type DynamicWeekDate = {
  weekIndex: number;
  /** Recomputed start date for remaining work; original date when resolved. */
  startDate: string;
  remainingHours: number;
  resolved: boolean;
};

/**
 * Auto pull-forward for the week view, over whole-item Roadmap groups:
 * groups whose starting items are all done/known collapse (labelled
 * resolved, original date kept) and remaining groups re-date from today
 * by cumulative remaining whole-item hours at the learner's pace —
 * skipping early work visibly pulls later weeks earlier, with no manual
 * re-plan tap. Totals are unchanged; only displayed dates move.
 * Behind-schedule re-plan still repacks the plan itself.
 */
export const dynamicWeekDates = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  projectCompletions: ProjectCompletions,
  today: string,
  studyDays?: number[],
): DynamicWeekDate[] => {
  const weeklyHours = Math.max(1, path.weeklyHours);
  const days = validStudyDays(studyDays ?? path.profileSnapshot?.studyDays);
  const alignedStart = alignToStudyDay(path.startDate, days);
  let cumulativeRemaining = 0;
  let seenRemaining = false;
  return roadmapWeeks(path).map((week) => {
    const remainingHours = round1(
      week.items.reduce((sum, item) => {
        const resolved =
          item.kind === "skill"
            ? isSkillPartResolved(path, skillCompletions, item.id, item.partIndex)
            : isProjectDone(path, projectCompletions, item.id);
        return resolved ? sum : sum + item.hours;
      }, 0),
    );
    if (remainingHours === 0) {
      return { weekIndex: week.weekIndex, startDate: week.startDate, remainingHours, resolved: true };
    }
    // A just-started plan keeps its promised start date in both the
    // reveal and saved views, even when today is not a chosen study day.
    const justStarted =
      !seenRemaining &&
      cumulativeRemaining === 0 &&
      parseDay(today) <= parseDay(alignedStart) + 6 * dayMs;
    const anchor = parseDay(today) > parseDay(alignedStart) ? today : alignedStart;
    const startDate = justStarted
      ? alignedStart
      : days.length > 0
        ? studySessionDate(anchor, Math.floor(cumulativeRemaining / (weeklyHours / days.length)), days)
        : addDays(anchor, Math.floor(cumulativeRemaining / weeklyHours) * 7);
    seenRemaining = true;
    cumulativeRemaining = round1(cumulativeRemaining + remainingHours);
    return { weekIndex: week.weekIndex, startDate, remainingHours, resolved: false };
  });
};

export type ScheduleStatus = {
  behind: boolean;
  elapsedWeeks: number;
  /** Whole weeks of planned work still ahead of the learner. */
  weeksBehind: number;
  hoursDone: number;
  hoursExpectedByNow: number;
};

/**
 * Behind = more than one full week of planned hours not yet done after
 * at least two weeks on the path. One quiet week is life, not a
 * problem; the response is a gentle re-plan offer, never guilt copy.
 */
export const scheduleStatus = (
  path: GeneratedPath,
  progress: PathProgress,
  today: string,
): ScheduleStatus => {
  const alignedStart = alignToStudyDay(path.startDate, path.profileSnapshot?.studyDays);
  const elapsedDays = Math.floor((parseDay(today) - parseDay(alignedStart)) / dayMs);
  const elapsedWeeks = Number.isNaN(elapsedDays) || elapsedDays < 0
    ? 0
    : Math.floor(elapsedDays / 7) + 1;
  const hoursExpectedByNow = round1(
    Math.min(progress.hoursTotal, elapsedWeeks * path.weeklyHours),
  );
  const shortfall = round1(hoursExpectedByNow - progress.hoursDone);
  const behind = !progress.allDone && elapsedWeeks >= 3 && shortfall > path.weeklyHours;
  return {
    behind,
    elapsedWeeks,
    weeksBehind: behind ? Math.ceil(shortfall / Math.max(1, path.weeklyHours)) : 0,
    hoursDone: progress.hoursDone,
    hoursExpectedByNow,
  };
};

/**
 * Prerequisites of a skill that are present in this path (scheduled or
 * pinned) and still todo, in path order. Prerequisites outside the
 * path (skipped as already known, or not in the template) never warn —
 * the engine already decided the learner does not need them scheduled.
 */
export const incompletePrerequisites = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  graph: SkillGraph,
  skillId: string,
): Skill[] => {
  const skill = graph.skills.find((item) => item.id === skillId);
  if (!skill) return [];
  const inPath = new Set([...path.completedSkillIds, ...path.skillIds]);
  const byId = new Map(graph.skills.map((item) => [item.id, item]));
  return skill.prerequisites
    .filter((id) => inPath.has(id) && skillState(path, skillCompletions, id) === "todo")
    .map((id) => byId.get(id))
    .filter((item): item is Skill => Boolean(item))
    .sort((a, b) => path.skillIds.indexOf(a.id) - path.skillIds.indexOf(b.id));
};

/**
 * Upfront prerequisite heads-up copy, shown before any action in the
 * expanded skill. A note, never a confirmation or block: tapping the
 * checkbox still marks the skill done.
 */
export const prerequisiteNoteText = (missingTitles: string[]): string =>
  prerequisiteWarningText(missingTitles);

/**
 * Compact prerequisite indicator for a collapsed skill row, visible
 * before the checkbox is tapped: "Builds on X" / "Builds on X +1 more".
 * Empty when nothing is missing, so the badge disappears once the
 * prerequisites are done or known.
 */
export const prerequisiteBadgeText = (missingTitles: string[]): string => {
  if (missingTitles.length === 0) return "";
  const extra = missingTitles.length - 1;
  return `Builds on ${missingTitles[0]}${extra > 0 ? ` +${extra} more` : ""}`;
};

/**
 * Undo-toast copy for an immediately-applied skill action. When the
 * skill was ticked despite incomplete prerequisites, the toast becomes
 * the warning variant — the action stands, but the learner is told
 * what it builds on and can jump to that first or undo.
 */
export const skillUndoMessage = (
  skillTitle: string,
  state: "done" | "known",
  missingPrerequisiteTitles: string[] = [],
): string => {
  const marked = state === "done" ? "Marked done" : "Marked as known";
  if (missingPrerequisiteTitles.length === 0) return `${marked} · ${skillTitle}`;
  const extra = missingPrerequisiteTitles.length - 1;
  const buildsOn = `${missingPrerequisiteTitles[0]}${extra > 0 ? ` +${extra} more` : ""}`;
  return `${marked} — heads up, it builds on ${buildsOn}.`;
};
