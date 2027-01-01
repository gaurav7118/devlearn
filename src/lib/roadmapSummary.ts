import type { SkillGraph } from "../types";
import type { GeneratedPath } from "./pathEngine";
import { roadmapWeeks } from "./pathPresentation";
import { isSkillPartResolved } from "./pathProgress";
import type { SkillCompletions } from "./learnerPathStorage";

/**
 * Roadmap "what do I do now?" derivations (desktop Phases fix,
 * 1 Jan 2027). Pure helpers over the learner's actual plan so the
 * summary strip and phase size meta can never drift from the week
 * list below them: weeks/hours come from the scheduled slices, and
 * the next skill is the first unresolved occurrence in week order
 * (the same soft-gate order that defines the current week).
 */

export type PhaseScheduleMeta = {
  phaseId: string;
  /** First/last display week containing this phase's skills. */
  firstWeek: number | null;
  lastWeek: number | null;
  /** Scheduled hours for the phase's skills (graph estimate for
      pinned completed skills no longer in the weeks). */
  hours: number;
  /** "Weeks 1–3 · ~18h", "Week 4 · ~5h", or "~5h" when unscheduled. */
  label: string;
};

const round1 = (value: number): number => Math.round(value * 10) / 10;

export const formatPhaseMetaLabel = (
  firstWeek: number | null,
  lastWeek: number | null,
  hours: number,
): string => {
  const hoursLabel = `~${Math.max(1, Math.round(hours))}h`;
  if (firstWeek === null || lastWeek === null) return hoursLabel;
  const weeksLabel =
    firstWeek === lastWeek ? `Week ${firstWeek}` : `Weeks ${firstWeek}–${lastWeek}`;
  return `${weeksLabel} · ${hoursLabel}`;
};

/**
 * Per-phase schedule size from the learner's own slicing: a 0/10
 * phase and a 0/1 phase only make sense next to their week span
 * and hours at this learner's pace.
 */
export const phaseScheduleMeta = (
  path: GeneratedPath,
  graph: SkillGraph,
): Map<string, PhaseScheduleMeta> => {
  const skillById = new Map(graph.skills.map((skill) => [skill.id, skill]));
  const byPhase = new Map<
    string,
    { firstWeek: number | null; lastWeek: number | null; hours: number }
  >();
  const entryFor = (phaseId: string) => {
    const existing = byPhase.get(phaseId);
    if (existing) return existing;
    const created = { firstWeek: null, lastWeek: null, hours: 0 };
    byPhase.set(phaseId, created);
    return created;
  };

  const scheduledSkillIds = new Set<string>();
  for (const week of roadmapWeeks(path)) {
    for (const item of week.items) {
      if (item.kind !== "skill") continue;
      const phaseId = skillById.get(item.id)?.phase;
      if (!phaseId) continue;
      scheduledSkillIds.add(item.id);
      const entry = entryFor(phaseId);
      entry.firstWeek =
        entry.firstWeek === null
          ? week.displayWeek
          : Math.min(entry.firstWeek, week.displayWeek);
      entry.lastWeek =
        entry.lastWeek === null
          ? week.displayWeek
          : Math.max(entry.lastWeek, week.displayWeek);
      entry.hours = round1(entry.hours + item.hours);
    }
  }

  // Pinned completed skills from a re-plan are no longer scheduled;
  // count their graph estimate so a finished phase still shows its
  // size instead of ~0h.
  for (const skillId of path.completedSkillIds) {
    if (scheduledSkillIds.has(skillId)) continue;
    const skill = skillById.get(skillId);
    if (!skill) continue;
    const entry = entryFor(skill.phase);
    entry.hours = round1(entry.hours + skill.estimatedHours);
  }

  return new Map(
    [...byPhase.entries()].map(([phaseId, entry]) => [
      phaseId,
      {
        phaseId,
        ...entry,
        label: formatPhaseMetaLabel(entry.firstWeek, entry.lastWeek, entry.hours),
      },
    ]),
  );
};

/**
 * Scheduled hours per skill from the learner's own slices (a split
 * skill sums its parts), so phase skill rows can show "~4h" next to
 * the week label and reconcile with the phase meta total. Skills
 * absent here are pinned completed/known — callers fall back to the
 * graph estimate.
 */
export const skillScheduleHours = (path: GeneratedPath): Map<string, number> => {
  const hours = new Map<string, number>();
  for (const week of roadmapWeeks(path)) {
    for (const item of week.items) {
      if (item.kind !== "skill") continue;
      hours.set(item.id, round1((hours.get(item.id) ?? 0) + item.hours));
    }
  }
  return hours;
};

export type NextSkill = {
  skillId: string;
  title: string;
  phaseId: string;
  /** Display week of the next unresolved occurrence. */
  week: number;
  partIndex: number;
  partCount: number;
};

/**
 * The next thing to do: first unresolved skill occurrence in week
 * order. Banked-ahead completions are skipped wherever they sit;
 * a split skill whose Part 1 is done points at Part 2. Null when
 * every scheduled skill is resolved (projects may still remain).
 */
export const nextSkill = (
  path: GeneratedPath,
  skillCompletions: SkillCompletions,
  graph: SkillGraph,
): NextSkill | null => {
  const skillById = new Map(graph.skills.map((skill) => [skill.id, skill]));
  for (const week of roadmapWeeks(path)) {
    for (const item of week.items) {
      if (item.kind !== "skill") continue;
      if (isSkillPartResolved(path, skillCompletions, item.id, item.partIndex)) {
        continue;
      }
      const skill = skillById.get(item.id);
      if (!skill) continue;
      return {
        skillId: item.id,
        title: skill.title,
        phaseId: skill.phase,
        week: week.displayWeek,
        partIndex: item.partIndex,
        partCount: item.partCount,
      };
    }
  }
  return null;
};
