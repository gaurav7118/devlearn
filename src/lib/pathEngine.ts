import type {
  DepthPreference,
  InterviewRound,
  GoalDefinition,
  GoalTemplate,
  LearnerProfile,
  ProofProject,
  Skill,
  SkillGraph,
} from "../types";

/**
 * Deterministic custom-path engine. Pure TypeScript, no LLM, no I/O:
 * same profile + same graph -> same plan. Fast, free and testable.
 *
 * Domain-agnostic: everything goal-specific (selection, templates, deferrals)
 * comes from the supplied SkillGraph's goal definitions, so a new track
 * (web development, DSA, DevOps, ...) is new data, not new engine code.
 */

export type OverflowStrategy = "trim" | "extend";

export type GenerateOptions = {
  /** ISO date (yyyy-mm-dd) the plan starts. Defaults to profile.createdAt's date. */
  startDate?: string;
  /**
   * "trim" (default): trim optionals and defer career-phase skills to keep the
   * target date, recording everything removed. "extend": keep everything and
   * let the end date move. Either way the trade-off is reported, never hidden.
   */
  overflowStrategy?: OverflowStrategy;
  /** Skills already completed; pinned, never re-scheduled or dropped. */
  completedSkillIds?: string[];
  completedProjectIds?: string[];
};

export type PathItem = { kind: "skill" | "project"; id: string; hours: number };
export type PathWeek = {
  weekIndex: number;
  startDate: string;
  items: PathItem[];
  skillIds: string[];
  projectIds: string[];
  hours: number;
};
export type SkippedSkill = { skillId: string; reason: string };
export type TrimmedItem = { kind: "skill" | "project"; id: string; reason: string };

export type GeneratedPath = {
  version: number;
  graphVersion: string;
  goalId: string;
  templateId: string;
  depthPreference: DepthPreference;
  profileSnapshot: LearnerProfile;
  startDate: string;
  estimatedEndDate: string;
  totalWeeks: number;
  totalHours: number;
  weeklyHours: number;
  /** True when the plan fits the requested timeline at the requested pace. */
  fitsTimeline: boolean;
  /** Hours/week that would be needed to fit the untrimmed plan in the timeline. */
  requiredWeeklyHours: number;
  weeks: PathWeek[];
  /** Ordered skill ids in the plan (excluding skipped/trimmed/completed). */
  skillIds: string[];
  projectIds: string[];
  completedSkillIds: string[];
  completedProjectIds: string[];
  skipped: SkippedSkill[];
  trimmed: TrimmedItem[];
  /** Human-readable honesty notes: trims, deferrals, slack suggestions. */
  messages: string[];
};

const WEEKS_PER_MONTH = 4.33;
const BASIC_RATING_MULTIPLIER = 0.6;

/**
 * Core AI skills are never skipped from a broad area rating alone.
 * "Databases: comfortable" does not prove vector-search knowledge, and
 * "APIs: strong" does not prove FastAPI/Pydantic fluency. A strong area
 * rating fast-tracks these skills instead; learners can still mark an
 * individual skill known from the Roadmap.
 */
const RATING_PROTECTED_SKILLS = new Set([
  "embeddings",
  "vector-databases",
  "docker-deployment",
  "fastapi-services",
]);

/** Universal tooling basics experienced professionals can safely skip. */
const EXPERIENCED_BASIC_SKILLS = new Set([
  "dev-environment",
  "git-github",
  "json-data-formats",
]);

const isExperiencedProfessional = (profile: LearnerProfile): boolean =>
  profile.experienceBand === "5+" ||
  (profile.experienceBand === "2-5" &&
    ["backend", "fullstack", "devops", "data"].includes(profile.currentRole));

/**
 * Strict cap at the chosen weekly hours — no overflow tolerance
 * (Gaurav's Batch 1 decision). Calendar weeks and the Today focus
 * list never plan more than the stated pace; a skill/project longer
 * than a week splits across weeks with Part 1/2 labels.
 */
export const weekCapacityHours = (weeklyHours: number): number =>
  round1(Math.max(1, weeklyHours));

/** Calendar weeks needed for `totalHours` at the stated pace. */
export const calendarWeeksForHours = (totalHours: number, weeklyHours: number): number =>
  totalHours <= 0 ? 0 : Math.ceil(totalHours / Math.max(1, weeklyHours));

export const validStudyDays = (studyDays?: number[]): number[] =>
  [...new Set((studyDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();

/** First chosen study day on/after `date` (the date itself without study days). */
export const alignToStudyDay = (date: string, studyDays?: number[]): string => {
  const days = validStudyDays(studyDays);
  if (days.length === 0 || !/^\d{4}-\d{2}-\d{2}/.test(date)) return date.slice(0, 10);
  let cursor = date.slice(0, 10);
  for (let i = 0; i < 7; i += 1) {
    const [y, m, d] = cursor.split("-").map(Number);
    if (days.includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay())) return cursor;
    cursor = addDays(cursor, 1);
  }
  return cursor;
};

/**
 * Finish date for `totalHours` of work starting on/after `startDate`
 * at the stated pace. With study days, hours spread evenly across
 * those sessions and the finish is the last session day; without,
 * it is the last day of the final calendar week. This is the single
 * finish-date model used by the engine, reveal, Today and Roadmap.
 */
export const finishDateForHours = (
  startDate: string,
  totalHours: number,
  weeklyHours: number,
  studyDays?: number[],
): string => {
  const pace = Math.max(1, weeklyHours);
  const start = alignToStudyDay(startDate, studyDays);
  if (totalHours <= 0) return start;
  const days = validStudyDays(studyDays);
  if (days.length === 0) {
    return addDays(start, calendarWeeksForHours(totalHours, pace) * 7 - 1);
  }
  const sessionsNeeded = Math.ceil(totalHours / (pace / days.length));
  let remaining = sessionsNeeded;
  let cursor = start;
  // Bounded scan: at most one week of waiting per session plus a week.
  for (let scanned = 0; scanned < sessionsNeeded * 7 + 7; scanned += 1) {
    const [y, m, d] = cursor.split("-").map(Number);
    if (days.includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay())) {
      remaining -= 1;
      if (remaining === 0) return cursor;
    }
    cursor = addDays(cursor, 1);
  }
  return cursor;
};

const addDays = (date: string, days: number): string => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Which stack track a profile is on; drives variant selection. */
export const stackTrack = (profile: LearnerProfile): string => {
  const stack = profile.stack.map((item) => item.toLowerCase());
  const typescriptSignals = ["typescript", "javascript", "react", "nextjs", "next.js", "node", "vue", "angular"];
  if (profile.currentRole === "frontend" || stack.some((item) => typescriptSignals.includes(item))) {
    return "typescript";
  }
  return "python";
};

const resolveGoal = (graph: SkillGraph, goalId: string): GoalDefinition => {
  const goal = graph.goals.find((item) => item.id === goalId);
  if (!goal) {
    throw new Error(
      `Unknown goal "${goalId}". Known goals: ${graph.goals.map((item) => item.id).join(", ")}`,
    );
  }
  return goal;
};

const resolveTemplate = (goal: GoalDefinition, profile: LearnerProfile): GoalTemplate => {
  if (profile.templateId) {
    const template = goal.templates.find((item) => item.id === profile.templateId);
    if (!template) throw new Error(`Unknown template "${profile.templateId}" for goal "${goal.id}".`);
    return template;
  }
  const byDepth = goal.templates.find((item) => item.depth === profile.depthPreference);
  return byDepth ?? goal.templates[0];
};

export type GraphProblem = { kind: string; detail: string };

/** Structural validation for any graph, AI or otherwise. Empty array = valid. */
export const validateGraph = (graph: SkillGraph): GraphProblem[] => {
  const problems: GraphProblem[] = [];
  const ids = new Set<string>();
  for (const skill of graph.skills) {
    if (ids.has(skill.id)) problems.push({ kind: "duplicate-id", detail: skill.id });
    ids.add(skill.id);
    if (!(skill.estimatedHours > 0)) problems.push({ kind: "missing-hours", detail: skill.id });
    if (skill.resources.length === 0) problems.push({ kind: "missing-resources", detail: skill.id });
    for (const resource of skill.resources) {
      if (!resource.free) problems.push({ kind: "paid-resource", detail: `${skill.id}: ${resource.title}` });
      if (!/^https:\/\//.test(resource.url)) problems.push({ kind: "bad-resource-url", detail: `${skill.id}: ${resource.url}` });
    }
  }
  for (const skill of graph.skills) {
    for (const prerequisite of skill.prerequisites) {
      if (!ids.has(prerequisite)) {
        problems.push({ kind: "dangling-prerequisite", detail: `${skill.id} -> ${prerequisite}` });
      }
    }
    if (skill.variantOf && !ids.has(skill.variantOf)) {
      problems.push({ kind: "dangling-variant", detail: `${skill.id} -> ${skill.variantOf}` });
    }
  }
  // Cycle check via DFS colouring.
  const byId = new Map(graph.skills.map((skill) => [skill.id, skill]));
  const state = new Map<string, "visiting" | "done">();
  const visit = (id: string, trail: string[]): void => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "visiting") {
      problems.push({ kind: "cycle", detail: [...trail, id].join(" -> ") });
      return;
    }
    state.set(id, "visiting");
    for (const prerequisite of byId.get(id)?.prerequisites ?? []) {
      if (byId.has(prerequisite)) visit(prerequisite, [...trail, id]);
    }
    state.set(id, "done");
  };
  for (const skill of graph.skills) visit(skill.id, []);
  for (const goal of graph.goals) {
    const tagged = graph.skills.filter((skill) => skill.goalTags.includes(goal.id));
    if (tagged.length === 0) problems.push({ kind: "goal-without-skills", detail: goal.id });
    if (goal.templates.length === 0) problems.push({ kind: "goal-without-templates", detail: goal.id });
    for (const template of goal.templates) {
      for (const skillId of template.includeSkillIds ?? []) {
        if (!ids.has(skillId)) problems.push({ kind: "template-unknown-skill", detail: `${template.id}: ${skillId}` });
      }
    }
  }
  return problems;
};

type Selection = {
  skills: Map<string, Skill>;
  skipped: SkippedSkill[];
  deferred: TrimmedItem[];
  hoursBySkill: Map<string, number>;
  /** Project hours scale (revision templates polish a project, not build from zero). */
  projectHoursMultiplier: number;
};

/** Revision is faster than learning: scale by experience, freshers full hours. */
const revisionMultiplier = (profile: LearnerProfile, template: GoalTemplate): number => {
  if (!template.revisionMode) return 1;
  const byExperience: Record<string, number> = {
    student: 1, "0-2": 0.85, "2-5": 0.45, "5+": 0.4,
  };
  return (byExperience[profile.experienceBand] ?? 1) * (template.revisionScale ?? 1);
};

/**
 * Interview weighting (deterministic, documented):
 * - Each sprint skill maps to the interview round(s) it prepares for.
 * - Rounds the learner does not expect: 0.6x hours (light revision).
 * - Weakest rounds: 1.6x hours (more depth where it hurts).
 * - Company type emphasis: big tech DSA + system design 1.4x;
 *   AI-first startup RAG/agents/project deep-dive 1.35x; service
 *   fundamentals/theory + behavioural 1.25x; product startup balanced
 *   with project deep-dive 1.2x.
 * - Target role: ML engineer theory 1.3x; AI-heavy backend system
 *   design + DSA 1.2x; GenAI RAG/agents 1.2x.
 * Multipliers compose, capped at 2.2x, floored at 0.4x.
 */
export const SKILL_ROUNDS: Record<string, InterviewRound[]> = {
  "dsa-interview": ["dsa"],
  "ml-llm-interview": ["ml-llm-theory"],
  "transformers-intuition": ["ml-llm-theory"],
  "llm-apis": ["ml-llm-theory", "project-deep-dive"],
  "prompt-design": ["ml-llm-theory", "project-deep-dive"],
  "structured-outputs": ["ml-llm-theory", "project-deep-dive"],
  "context-engineering": ["ml-llm-theory", "system-design"],
  embeddings: ["ml-llm-theory", "system-design"],
  "retrieval-quality": ["ml-llm-theory", "system-design", "project-deep-dive"],
  "rag-evaluation": ["ml-llm-theory", "project-deep-dive"],
  "advanced-rag": ["ml-llm-theory", "system-design", "project-deep-dive"],
  "tool-use-agents": ["system-design", "project-deep-dive"],
  "agent-frameworks": ["system-design", "project-deep-dive"],
  "evals-fundamentals": ["ml-llm-theory", "project-deep-dive"],
  "guardrails-safety": ["ml-llm-theory", "system-design"],
  "cost-latency": ["system-design"],
  "ai-system-design": ["system-design"],
  "system-design-interview": ["system-design"],
  "portfolio-projects": ["project-deep-dive", "behavioural"],
  "resume-linkedin": ["behavioural"],
  "job-search-india": ["behavioural"],
};

export const interviewWeight = (profile: LearnerProfile, skillId: string): number => {
  const interview = profile.interview;
  if (!interview || profile.goal !== "ai-interview-prep") return 1;
  const rounds = SKILL_ROUNDS[skillId] ?? [];
  if (rounds.length === 0) return 1;
  let weight = 1;
  if (!rounds.some((round) => interview.rounds.includes(round))) weight *= 0.6;
  if (rounds.some((round) => interview.weakestRounds.includes(round))) weight *= 1.6;
  const has = (round: InterviewRound) => rounds.includes(round);
  switch (interview.companyType) {
    case "big-tech":
      if (has("dsa") || has("system-design")) weight *= 1.4;
      break;
    case "ai-startup":
      if (has("project-deep-dive")) weight *= 1.35;
      break;
    case "service":
      if (has("ml-llm-theory") || has("behavioural")) weight *= 1.25;
      break;
    case "product-startup":
      if (has("project-deep-dive")) weight *= 1.2;
      break;
  }
  switch (interview.targetRole) {
    case "ml-engineer":
      if (has("ml-llm-theory")) weight *= 1.3;
      break;
    case "ai-backend":
      if (has("system-design") || has("dsa")) weight *= 1.2;
      break;
    case "genai":
      if (has("project-deep-dive")) weight *= 1.2;
      break;
    case "ai-engineer":
      break;
  }
  return Math.min(2.2, Math.max(0.4, weight));
};

/** Weeks until interview from profile creation; null when not interview prep. */
export const interviewCountdownWeeks = (
  profile: LearnerProfile,
  today: string,
): number | null => {
  if (!profile.interview) return null;
  const start = profile.createdAt.slice(0, 10);
  const elapsedDays = Math.floor(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000,
  );
  if (Number.isNaN(elapsedDays)) return profile.interview.weeksUntilInterview;
  return Math.max(0, profile.interview.weeksUntilInterview - Math.floor(elapsedDays / 7));
};

/**
 * SELECT -> SKIP -> CLOSE.
 * Stack variants: on the TypeScript track, python-tagged skills are excluded
 * and `variantOf` substitutes take their place (prerequisites pointing at the
 * base skill are rewritten to the variant). Prerequisites that belong to the
 * other stack with no variant are treated as covered by the learner's stack.
 */
const selectSkills = (
  profile: LearnerProfile,
  graph: SkillGraph,
  goal: GoalDefinition,
  template: GoalTemplate,
  completed: Set<string>,
): Selection => {
  const track = stackTrack(profile);
  const byId = new Map(graph.skills.map((skill) => [skill.id, skill]));
  const onTrack = (skill: Skill): boolean =>
    !skill.stackTags || skill.stackTags.length === 0 || skill.stackTags.includes(track);
  const variantFor = new Map<string, Skill>();
  for (const skill of graph.skills) {
    if (skill.variantOf && onTrack(skill)) variantFor.set(skill.variantOf, skill);
  }
  const resolveId = (id: string): string => variantFor.get(id)?.id ?? id;

  const deferred: TrimmedItem[] = [];
  const deferPhases = new Set(template.deferPhases ?? []);

  let seeds: Skill[];
  if (template.includeSkillIds) {
    seeds = template.includeSkillIds
      .map((id) => byId.get(resolveId(id)))
      .filter((skill): skill is Skill => Boolean(skill));
  } else {
    seeds = graph.skills.filter((skill) => skill.goalTags.includes(goal.id));
    if (template.depth === "core") seeds = seeds.filter((skill) => skill.core);
  }
  seeds = seeds.filter(onTrack);

  const selected = new Map<string, Skill>();
  const skipped: SkippedSkill[] = [];
  const skippedIds = new Set<string>();
  const ratingOf = (skill: Skill) => (skill.ratingKey ? profile.ratings[skill.ratingKey] : undefined);

  const consider = (skill: Skill): void => {
    if (selected.has(skill.id) || skippedIds.has(skill.id) || completed.has(skill.id)) return;
    if (deferPhases.has(skill.phase) && !template.includeSkillIds?.includes(skill.id)) {
      if (!deferred.some((item) => item.id === skill.id)) {
        deferred.push({
          kind: "skill",
          id: skill.id,
          reason: `Deferred to phase 2 by the "${template.title}" template.`,
        });
      }
      return;
    }
    if (
      EXPERIENCED_BASIC_SKILLS.has(skill.id) &&
      isExperiencedProfessional(profile)
    ) {
      skippedIds.add(skill.id);
      skipped.push({
        skillId: skill.id,
        reason: "Skipped — experienced professional; treated as known tooling. Bring it back from Adjust answers if needed.",
      });
      return;
    }
    const rating = ratingOf(skill);
    if (
      (rating === "comfortable" || rating === "strong") &&
      !RATING_PROTECTED_SKILLS.has(skill.id)
    ) {
      skippedIds.add(skill.id);
      skipped.push({
        skillId: skill.id,
        reason: `Skipped — you rated ${skill.ratingKey} as ${rating}.`,
      });
      return;
    }
    selected.set(skill.id, skill);
    // CLOSE: transitive prerequisites. In core mode, depth-track prerequisites
    // are recommended rather than required, so the core stays lean (e.g. ML
    // intuition without maths derivations first). Completed/skipped
    // prerequisites are already covered and are not traversed.
    for (const prerequisiteId of skill.prerequisites) {
      const prerequisite = byId.get(resolveId(prerequisiteId));
      if (!prerequisite || completed.has(prerequisite.id) || skippedIds.has(prerequisite.id)) continue;
      if (!onTrack(prerequisite)) continue;
      // Revision templates schedule listed skills only; other prerequisites
      // are assumed background and surface as revisit badges in the UI.
      if (template.revisionMode && !template.includeSkillIds?.includes(prerequisite.id)) continue;
      if (template.depth === "core" && !prerequisite.core && !template.includeSkillIds) continue;
      consider(prerequisite);
    }
  };
  for (const seed of seeds) consider(seed);

  // Record phase-2 deferrals explicitly so the UI can show what comes next.
  for (const skill of graph.skills) {
    if (
      deferPhases.has(skill.phase) &&
      skill.goalTags.includes(goal.id) &&
      onTrack(skill) &&
      !selected.has(skill.id) &&
      !completed.has(skill.id) &&
      !deferred.some((item) => item.id === skill.id)
    ) {
      deferred.push({
        kind: "skill",
        id: skill.id,
        reason: `Deferred to phase 2 by the "${template.title}" template.`,
      });
    }
  }

  const revision = revisionMultiplier(profile, template);
  const hoursBySkill = new Map<string, number>();
  for (const skill of selected.values()) {
    const rating = ratingOf(skill);
    const multiplier =
      (rating === "basic" ||
      ((rating === "comfortable" || rating === "strong") &&
        RATING_PROTECTED_SKILLS.has(skill.id))
        ? BASIC_RATING_MULTIPLIER
        : 1) *
      revision *
      interviewWeight(profile, skill.id);
    hoursBySkill.set(skill.id, round1(skill.estimatedHours * multiplier));
  }
  // Interview weighting redistributes the sprint, it does not inflate it:
  // weak/company-critical rounds get a bigger share, strong rounds less,
  // total stays at the unweighted revision total so timelines stay honest.
  if (profile.interview && profile.goal === "ai-interview-prep") {
    let baseTotal = 0;
    let weightedTotal = 0;
    for (const skill of selected.values()) {
      const base =
        skill.estimatedHours *
        (ratingOf(skill) === "basic" ? BASIC_RATING_MULTIPLIER : 1) *
        revision;
      baseTotal += base;
      weightedTotal += hoursBySkill.get(skill.id) ?? base;
    }
    if (weightedTotal > 0) {
      const scale = baseTotal / weightedTotal;
      for (const [id, hours] of hoursBySkill) {
        hoursBySkill.set(id, Math.max(0.5, round1(hours * scale)));
      }
    }
  }
  return { skills: selected, skipped, deferred, hoursBySkill, projectHoursMultiplier: revision };
};

/** ORDER: topological sort, tie-break by phase order, then difficulty, then id. */
const orderSkills = (
  skills: Map<string, Skill>,
  graph: SkillGraph,
  profile?: LearnerProfile,
): Skill[] => {
  const phaseIndex = new Map(graph.phases.map((phase, index) => [phase.id, index]));
  const remaining = new Map(skills);
  const ordered: Skill[] = [];
  const placed = new Set<string>();
  const compare = (a: Skill, b: Skill): number =>
    (phaseIndex.get(a.phase) ?? 99) - (phaseIndex.get(b.phase) ?? 99) ||
    // Interview prep: heavier-weighted (weak/company-critical) skills
    // surface earlier within their phase; prerequisites still rule.
    (profile ? interviewWeight(profile, b.id) - interviewWeight(profile, a.id) : 0) ||
    a.difficulty - b.difficulty ||
    a.id.localeCompare(b.id);
  while (remaining.size > 0) {
    const ready = [...remaining.values()]
      .filter((skill) =>
        skill.prerequisites.every((prerequisite) => !skills.has(prerequisite) || placed.has(prerequisite)),
      )
      .sort(compare);
    if (ready.length === 0) {
      // Cycle in supplied data; validateGraph reports it. Break deterministically.
      ready.push([...remaining.values()].sort(compare)[0]);
    }
    const next = ready[0];
    ordered.push(next);
    placed.add(next.id);
    remaining.delete(next.id);
  }
  return ordered;
};

const selectProjects = (
  graph: SkillGraph,
  goal: GoalDefinition,
  template: GoalTemplate,
  selectedSkillPhases: Set<string>,
  completedProjects: Set<string>,
): ProofProject[] =>
  graph.projects.filter((project) => {
    if (completedProjects.has(project.id)) return false;
    if (template.projectIds) return template.projectIds.includes(project.id);
    if (!project.goalTags.includes(goal.id)) return false;
    if (template.depth === "core" && !project.core) return false;
    return selectedSkillPhases.has(project.afterPhase);
  });

/** Interleave projects after the last skill of their phase, then PACK into weeks. */
const packWeeks = (
  orderedSkills: Skill[],
  hoursBySkill: Map<string, number>,
  projects: ProofProject[],
  weeklyHours: number,
  startDate: string,
  projectHoursMultiplier = 1,
): PathWeek[] => {
  const items: PathItem[] = [];
  const lastIndexOfPhase = new Map<string, number>();
  orderedSkills.forEach((skill, index) => lastIndexOfPhase.set(skill.phase, index));
  const projectsAfterIndex = new Map<number, ProofProject[]>();
  for (const project of projects) {
    const index = lastIndexOfPhase.get(project.afterPhase) ?? orderedSkills.length - 1;
    projectsAfterIndex.set(index, [...(projectsAfterIndex.get(index) ?? []), project]);
  }
  orderedSkills.forEach((skill, index) => {
    items.push({ kind: "skill", id: skill.id, hours: hoursBySkill.get(skill.id) ?? skill.estimatedHours });
    for (const project of projectsAfterIndex.get(index) ?? []) {
      items.push({ kind: "project", id: project.id, hours: round1(project.estimatedHours * projectHoursMultiplier) });
    }
  });
  if (orderedSkills.length === 0) {
    for (const project of projects) items.push({ kind: "project", id: project.id, hours: round1(project.estimatedHours * projectHoursMultiplier) });
  }

  // Calendar packing at exactly the stated pace: each week holds at
  // most weeklyHours of planned work. A skill/project longer than the
  // remaining room continues into the next week as a labelled slice
  // (presentation regroups slices), instead of silently overloading
  // one week — no 14h week at a 5h/week pace. Week count therefore
  // equals ceil(totalHours / weeklyHours) and agrees with the honest
  // timeline message and the dynamic remaining-time model.
  const weeks: PathWeek[] = [];
  const openWeek = (): PathWeek => {
    const week: PathWeek = {
      weekIndex: weeks.length,
      startDate: addDays(startDate, weeks.length * 7),
      items: [],
      skillIds: [],
      projectIds: [],
      hours: 0,
    };
    weeks.push(week);
    return week;
  };
  let current = openWeek();
  for (const item of items) {
    let remaining = item.hours;
    while (remaining > 0) {
      const room = round1(weeklyHours - current.hours);
      if (room <= 0) {
        current = openWeek();
        continue;
      }
      const slice = round1(Math.min(remaining, room));
      current.items.push({ kind: item.kind, id: item.id, hours: slice });
      if (item.kind === "skill" && !current.skillIds.includes(item.id)) {
        current.skillIds.push(item.id);
      }
      if (item.kind === "project" && !current.projectIds.includes(item.id)) {
        current.projectIds.push(item.id);
      }
      current.hours = round1(current.hours + slice);
      remaining = round1(remaining - slice);
      if (remaining > 0) current = openWeek();
    }
  }
  return weeks.filter((week) => week.items.length > 0);
};

export const generatePath = (
  profile: LearnerProfile,
  graph: SkillGraph,
  options: GenerateOptions = {},
): GeneratedPath => {
  const goal = resolveGoal(graph, profile.goal);
  const template = resolveTemplate(goal, profile);
  const weeklyHours = Math.max(1, profile.weeklyHours);
  // Week 1 starts on the next chosen study day, never before it
  // (a Sunday start for Mon/Wed/Sat learners read as a bug).
  const startDate = alignToStudyDay(
    options.startDate ?? profile.createdAt.slice(0, 10),
    profile.studyDays,
  );
  const completedSkills = new Set(options.completedSkillIds ?? []);
  const completedProjects = new Set(options.completedProjectIds ?? []);
  const strategy = options.overflowStrategy ?? "trim";

  const selection = selectSkills(profile, graph, goal, template, completedSkills);
  const trimmed: TrimmedItem[] = [...selection.deferred];
  const messages: string[] = [];
  if (selection.deferred.length > 0) {
    messages.push(
      `${selection.deferred.length} skill(s) deferred to phase 2 by the "${template.title}" template — they are listed, not hidden.`,
    );
  }

  let ordered = orderSkills(selection.skills, graph, profile);
  let projects = selectProjects(
    graph,
    goal,
    template,
    new Set(ordered.map((skill) => skill.phase)),
    completedProjects,
  );
  const totalOf = (skills: Skill[], projectList: ProofProject[]): number =>
    round1(
      skills.reduce((sum, skill) => sum + (selection.hoursBySkill.get(skill.id) ?? skill.estimatedHours), 0) +
        projectList.reduce((sum, project) => sum + project.estimatedHours * selection.projectHoursMultiplier, 0),
    );

  const capacityHours = round1(profile.timelineMonths * WEEKS_PER_MONTH * weeklyHours);
  const untrimmedHours = totalOf(ordered, projects);
  const requiredWeeklyHours = round1(untrimmedHours / Math.max(1, profile.timelineMonths * WEEKS_PER_MONTH));

  // CHECK: honest timelines. Trim optionals first, then defer career-phase
  // skills, then non-core projects. Foundations are never trimmed.
  if (untrimmedHours > capacityHours && strategy === "trim") {
    const dependedOn = new Set(ordered.flatMap((skill) => skill.prerequisites));
    const templateSkills = new Set(template.includeSkillIds ?? []);
    const trimCandidates = [
      ...ordered.filter((skill) => skill.optional && !templateSkills.has(skill.id)),
      ...ordered.filter(
        (skill) => !skill.optional && skill.phase === "career" && !templateSkills.has(skill.id),
      ),
    ].sort((a, b) => b.estimatedHours - a.estimatedHours);
    for (const candidate of trimCandidates) {
      if (totalOf(ordered, projects) <= capacityHours) break;
      if (dependedOn.has(candidate.id) && ordered.some((skill) => skill.prerequisites.includes(candidate.id))) {
        continue; // never break a kept skill's prerequisites
      }
      ordered = ordered.filter((skill) => skill.id !== candidate.id);
      trimmed.push({
        kind: "skill",
        id: candidate.id,
        reason: candidate.optional
          ? "Trimmed (optional) to keep your target date; add it back any time."
          : "Deferred (career phase) to keep your target date; it returns after the core path.",
      });
    }
    const phaseIndex = new Map(graph.phases.map((phase, index) => [phase.id, index]));
    const projectsByTrimOrder = [...projects].sort(
      (a, b) =>
        (phaseIndex.get(b.afterPhase) ?? 0) - (phaseIndex.get(a.afterPhase) ?? 0) ||
        b.estimatedHours - a.estimatedHours,
    );
    for (const project of projectsByTrimOrder) {
      if (totalOf(ordered, projects) <= capacityHours) break;
      if (template.projectIds?.includes(project.id)) continue;
      // Projects are proof of skill: always keep at least two.
      if (projects.length <= 2) break;
      projects = projects.filter((item) => item.id !== project.id);
      trimmed.push({
        kind: "project",
        id: project.id,
        reason: "Deferred to keep your target date; projects are proof, so bring it back when you can.",
      });
    }
  }

  const totalHours = totalOf(ordered, projects);
  const fitsTimeline = totalHours <= capacityHours;
  if (!fitsTimeline) {
    messages.push(
      `Honest check: this path is ${totalHours}h. At ${weeklyHours}h/week it takes ${calendarWeeksForHours(totalHours, weeklyHours)} weeks ` +
        `(until ${finishDateForHours(startDate, totalHours, weeklyHours, profile.studyDays)}), ` +
        `longer than your ${profile.timelineMonths}-month timeline. To hit the date you would need about ${requiredWeeklyHours}h/week, ` +
        `or trim more${trimmed.length ? " (already trimmed/deferred items are listed)" : ""}.`,
    );
  } else if (capacityHours > 0 && totalHours < capacityHours * 0.8) {
    messages.push(
      template.depth === "core"
        ? "You have slack in this timeline: finish early, or switch to the depth track for deeper understanding."
        : "You have slack in this timeline: finish early, or add optional skills and projects.",
    );
  }
  if (template.revisionMode) {
    messages.push(
      profile.experienceBand === "student" || profile.experienceBand === "0-2"
        ? "Interview sprint assumes working AI experience; at your stage the hours are full learning hours, so the timeline is honest rather than compressed."
        : "Revision pace: hours assume you are revising topics you have used before, not learning them from scratch. Skip anything you already know.",
    );
  }
  if (profile.interview && profile.goal === "ai-interview-prep") {
    const { targetRole, companyType, weeksUntilInterview, weakestRounds } = profile.interview;
    messages.push(
      `Personalised for ${targetRole.replace(/-/g, " ")} interviews at a ${companyType.replace(/-/g, " ")} in ~${weeksUntilInterview} weeks` +
        (weakestRounds.length
          ? `; extra weight on your weakest round(s): ${weakestRounds.join(", ").replace(/-/g, " ")}.`
          : "."),
    );
  }
  if (selection.skipped.length > 0) {
    messages.push(`Skipped ${selection.skipped.length} skill(s) based on your ratings — see the skipped list for reasons.`);
  }

  const weeks = packWeeks(ordered, selection.hoursBySkill, projects, weeklyHours, startDate, selection.projectHoursMultiplier);
  return {
    version: 1,
    graphVersion: graph.version,
    goalId: goal.id,
    templateId: template.id,
    depthPreference: template.depth,
    profileSnapshot: profile,
    startDate,
    estimatedEndDate: finishDateForHours(startDate, totalHours, weeklyHours, profile.studyDays),
    totalWeeks: weeks.length,
    totalHours,
    weeklyHours,
    fitsTimeline,
    requiredWeeklyHours,
    weeks,
    skillIds: ordered.map((skill) => skill.id),
    projectIds: projects.map((project) => project.id),
    completedSkillIds: [...completedSkills],
    completedProjectIds: [...completedProjects],
    skipped: selection.skipped,
    trimmed,
    messages,
  };
};

/**
 * Re-plan from today at the profile's current pace. Completed work is pinned:
 * it is carried into the new path's completed lists and never re-scheduled,
 * trimmed or dropped, even if the goal or template changed.
 */
export const replanPath = (
  existing: GeneratedPath,
  completedSkillIds: string[],
  profile: LearnerProfile,
  graph: SkillGraph,
  today: string,
  options: Omit<GenerateOptions, "startDate" | "completedSkillIds"> = {},
): GeneratedPath => {
  const completed = [...new Set([...existing.completedSkillIds, ...completedSkillIds])];
  const replanned = generatePath(profile, graph, {
    ...options,
    startDate: today,
    completedSkillIds: completed,
    completedProjectIds: options.completedProjectIds ?? existing.completedProjectIds,
  });
  return { ...replanned, version: existing.version + 1 };
};
