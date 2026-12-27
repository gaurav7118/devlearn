export type Task = { id: string; title: string; done: boolean };
export type Week = { week: number; title: string; focus: string; prerequisites?: string; tasks: Task[] };
export type Note = { id: string; title: string; category: string; body: string; date: string };
export type Project = { id: string; name: string; description: string; status: string; stack: string };
export type GoalPlan = { startDate: string; targetDate: string; started: boolean };
export type DailyQuote = { quote: string; author: string; date: string };
export type ProgressSnapshot = {
  weeks: Week[];
  notes: Note[];
  projects: Project[];
  goal: string;
  goalPlan?: GoalPlan;
  review: { wins: string; blockers: string; next: string };
  dsaDone: string[];
  deletedNoteIds?: string[];
  deletedProjectIds?: string[];
  taskUpdatedAt?: Record<string, string>;
};

// --- Custom learning paths (Phase 1) ---
// Domain-agnostic by design: DevLearner starts with AI engineering, but the
// graph/engine must extend to any development track (web, DSA, DevOps, ...)
// by adding graph data + a goal definition, not by rewriting the engine.
// So goals/domains/tracks are string ids resolved against data registries,
// never closed unions the engine switches on.
export type ExperienceBand = "student" | "0-2" | "2-5" | "5+";
export type CurrentRole = "backend" | "frontend" | "fullstack" | "data" | "devops" | "student" | "other";
export type SkillRating = "none" | "basic" | "comfortable" | "strong";
export type LearningStyle = "projects" | "videos" | "docs" | "mixed";
/** "core" = job-ready core (default); "depth" = full graph for deeper understanding. */
export type DepthPreference = "core" | "depth";

/** Interview-prep profile: rounds differ by target, so the sprint adapts. */
export type InterviewTargetRole = "ai-engineer" | "genai" | "ml-engineer" | "ai-backend";
export type InterviewCompanyType = "product-startup" | "big-tech" | "service" | "ai-startup";
export type InterviewRound = "dsa" | "ml-llm-theory" | "system-design" | "project-deep-dive" | "behavioural";

export type InterviewProfile = {
  targetRole: InterviewTargetRole;
  companyType: InterviewCompanyType;
  /** Weeks until interviews (2/4/6/8+; 8 means 8 or more). */
  weeksUntilInterview: number;
  rounds: InterviewRound[];
  weakestRounds: InterviewRound[];
};

export type LearnerProfile = {
  version: 1;
  experienceBand: ExperienceBand;
  currentRole: CurrentRole;
  stack: string[];
  ratings: Record<string, SkillRating>;
  /** Goal definition id, e.g. "ai-engineer-job". Resolved against the graph's goal registry. */
  goal: string;
  timelineMonths: number;
  weeklyHours: number;
  studyDays?: number[];
  learningStyle: LearningStyle;
  /** Resources are free-only in v1; kept so the profile schema need not change later. */
  freeOnly: boolean;
  depthPreference: DepthPreference;
  /** Optional explicit template id from the goal definition; defaults by depthPreference. */
  templateId?: string;
  /** Present when goal is ai-interview-prep; drives sprint weighting. */
  interview?: InterviewProfile;
  createdAt: string;
  updatedAt: string;
};

export type ResourceKind = "video" | "docs" | "course" | "article" | "exercise";
/**
 * Resource level for level-aware ordering: freshers start from "basics"
 * (long foundational courses are fine), experienced learners are never
 * pushed basics first — they are demoted to a labelled refresher.
 * Untagged resources are treated as "core".
 */
export type ResourceLevel = "basics" | "core" | "deep";
export type SkillResource = {
  title: string;
  url: string;
  kind: ResourceKind;
  free: boolean;
  hours?: number;
  level?: ResourceLevel;
  /** Spoken language when not English-default, e.g. "Hindi" / "Hinglish". Shown in UI meta. */
  language?: string;
  /** Year published (videos/courses). Shown in UI meta; freshness-tested. */
  publishedYear?: number;
  /** "YYYY-MM" when curation last verified this resource is current. */
  lastChecked?: string;
  /**
   * Explicitly shared reference (e.g. a course hub continued across skills).
   * Duplicate URLs across skills are only allowed when every occurrence is
   * marked shared — otherwise it is duplicate content wasting learner time.
   */
  shared?: boolean;
};

/** Descriptive interview prep for one skill: what is asked and how to answer. */
export type InterviewBrief = {
  asked: string;
  exampleQuestions: string[];
  answerFramework: string[];
  mustKnow: string[];
  goodToKnow: string[];
  traps: string[];
  practiceChecklist: string[];
  selfValidation: string;
};

export type Skill = {
  /** Stable kebab-case id. Never reused or renamed; renaming a title is fine. */
  id: string;
  title: string;
  /** Domain/track this skill belongs to, e.g. "ai-engineering". */
  domain: string;
  /** Phase id within the domain, e.g. "rag". Order comes from the graph's phase list. */
  phase: string;
  difficulty: 1 | 2 | 3;
  estimatedHours: number;
  prerequisites: string[];
  /** Goal definition ids that need this skill. */
  goalTags: string[];
  /** Stack variants, e.g. ["typescript"] or ["python"]; absent = stack-agnostic. */
  stackTags?: string[];
  /** If set, this skill substitutes for the named skill on its stack track. */
  variantOf?: string;
  /** Onboarding rating key ("python" | "apis" | "databases" | "cloud" | "ml-basics") for skipping. */
  ratingKey?: string;
  /** First to be trimmed when a timeline does not fit. */
  optional?: boolean;
  /** In the job-ready core. Non-core skills form the explicit depth track. */
  core: boolean;
  /** Never skipped from a broad area rating alone (fast-tracked instead). */
  ratingProtected?: boolean;
  /** Universal tooling basics experienced professionals may skip. */
  experiencedBasic?: boolean;
  /** Interview rounds this skill prepares for (revision weighting). */
  interviewRounds?: InterviewRound[];
  resources: SkillResource[];
  interviewBrief?: InterviewBrief;
  projectId?: string;
  legacyTaskIds?: string[];
};

export type ProjectBrief = {
  whatToBuild: string;
  exampleIdeas: string[];
  /** Checklist that defines done; also drives the completion flow. */
  mustHaves: string[];
  stretchGoals: string[];
  techHints: string[];
  definitionOfDone: string[];
};

export type ProofProject = {
  id: string;
  title: string;
  domain: string;
  /** Placed after the last selected skill of this phase. */
  afterPhase: string;
  estimatedHours: number;
  goalTags: string[];
  core: boolean;
  scope: string;
  /** Full brief shown in the path view. All curated projects carry one. */
  brief?: ProjectBrief;
};

export type GoalTemplate = {
  id: string;
  title: string;
  description: string;
  depth: DepthPreference;
  /** If set, selection starts from exactly these skills (plus prerequisite closure). */
  includeSkillIds?: string[];
  /** Phases deferred to a later stage (recorded as trimmed/deferred, never silently dropped). */
  deferPhases?: string[];
  /** If set, only these projects are placed. */
  projectIds?: string[];
  /**
   * Revision template (e.g. interview sprint): listed skills only —
   * prerequisites outside the list are assumed background (shown as
   * revisit badges, not scheduled) and hours scale by experience,
   * because revising is faster than learning from scratch. Freshers
   * get full hours and an honest overflow instead of a fake sprint.
   */
  revisionMode?: boolean;
  /** Extra hours scale for deeper revision templates. Default 1. */
  revisionScale?: number;
};

/** A goal pack: everything the engine needs to serve one goal, as data. */
export type GoalDefinition = {
  id: string;
  title: string;
  domain: string;
  description: string;
  templates: GoalTemplate[];
};

export type StackTrack = {
  id: string;
  /** Stack signals that put a learner on this track. */
  signals: string[];
  /** Roles that default to this track regardless of stack. */
  roles?: string[];
};

export type SkillGraph = {
  version: string;
  /** Phase ids in teaching order; labels for UI. deferrable phases are
   *  postponed first when a timeline does not fit. */
  phases: { id: string; title: string; domain: string; deferrable?: boolean }[];
  /** Stack variant tracks in priority order; last entry is the default. */
  stackTracks?: StackTrack[];
  skills: Skill[];
  projects: ProofProject[];
  goals: GoalDefinition[];
};
