import { useEffect, useMemo, useRef, useState } from "react";
import { approxHours } from "../lib/formatHours";
import { nextSkill, phaseScheduleMeta, skillScheduleHours } from "../lib/roadmapSummary";
import {
  isContinuationPart,
  partialResourceGuidance,
  skillOccurrenceKey,
  toggleAccordionKey,
} from "../lib/weekList";
import {
  goToPrerequisiteLabel,
  phaseSkillWeeks,
  skipSkillLabel,
} from "../lib/clarityLabels";
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, Clock3,
  Flag, FolderKanban, Gauge, Route, Sparkles,
} from "lucide-react";
import { SKILL_GRAPH } from "../data/skillGraph";
import { todayKey } from "../lib/date";
import { needsGraphRefresh } from "../lib/graphRefresh";
import SamplePlanCard from "../components/SamplePlanCard";
import MicroCheckCard from "../components/MicroCheckCard";
import ProofCardShare from "../components/ProofCardShare";
import { deriveProofCard } from "../lib/proofCard";
import { consumeFreshRouteRequest } from "../lib/navigation";
import { trackFunnelEventOnce } from "../lib/analytics";
import { generatePath, interviewCountdownWeeks, replanPath, type GeneratedPath } from "../lib/pathEngine";
import {
  activityDates,
  dynamicTimeline,
  dynamicWeekDates,
  incompletePrerequisites,
  matchesSkillFilter,
  pathProgress,
  phaseProgress,
  resolvedSkillIds,
  skillPartState,
  skillState,
  skillUndoMessage,
  weeklyStreak,
  type SkillFilter,
} from "../lib/pathProgress";
import {
  PrerequisiteBadge,
  PrerequisiteNote,
  ResourceLink,
  ResourceMeta,
  UndoToast,
  useUndoToast,
  type ToastAction,
} from "../components/SkillActionBits";
import {
  CORE_STATE_APPLIED_EVENT,
  RATING_KEYS,
  answersFromProfile,
  assumedRatingKeys,
  emptyProjectCompletion,
  isProjectReadyToComplete,
  isStudentAnswers,
  projectCompletionButtonLabel,
  isInterviewAnswers,
  loadInterviewPractice,
  loadProjectCompletions,
  loadSkillCompletions,
  saveInterviewPractice,
  toggleInterviewPracticeItem,
  type InterviewPractice,
  markResourceOpened,
  saveSkillCompletions,
  setSkillPartDone,
  setSkillState,
  relevantRatingKeys,
  reconcileAnswers,
  saveProjectCompletions,
  buildProfile,
  clearOnboardingAnswers,
  completedSkillParts,
  emptyAnswers,
  isOnboardingComplete,
  isStepComplete,
  stepMissingHint,
  loadOnboardingAnswers,
  loadSavedPath,
  loadSavedProfile,
  saveOnboardingAnswers,
  saveProfileAndPath,
  type OnboardingAnswers,
  type ProjectCompletion,
  type ProjectCompletions,
  type SkillCompletions,
  type SkillState,
  type RatingKey,
} from "../lib/learnerPathStorage";
import {
  levelLabel,
  orderResources,
  paceHint,
  personalisationSummary,
  roadmapWeeks,
  speedTipFor,
  type LearnerContext,
} from "../lib/pathPresentation";
import type { CurrentRole, ExperienceBand, InterviewCompanyType, InterviewProfile, InterviewRound, InterviewTargetRole, LearnerProfile, LearningStyle, Skill, SkillRating } from "../types";

type Props = {
  signedIn: boolean;
  onPathSaved: () => void;
};

const TOTAL_STEPS = 6;

const EXPERIENCE_OPTIONS: { id: ExperienceBand; label: string; hint: string }[] = [
  { id: "student", label: "Student", hint: "Still studying or just graduated" },
  { id: "0-2", label: "0–2 years", hint: "Early in my career" },
  { id: "2-5", label: "2–5 years", hint: "Working professional" },
  { id: "5+", label: "5+ years", hint: "Experienced engineer" },
];

const ROLE_OPTIONS: { id: CurrentRole; label: string }[] = [
  { id: "backend", label: "Backend" },
  { id: "frontend", label: "Frontend" },
  { id: "fullstack", label: "Full-stack" },
  { id: "data", label: "Data / ML" },
  { id: "devops", label: "DevOps" },
  { id: "student", label: "Student" },
  { id: "other", label: "Other" },
];

const STACK_OPTIONS = [
  "python", "java", "spring", "javascript", "typescript", "react", "node",
  "go", "csharp", "dotnet", "php", "rust", "sql", "postgres", "aws", "docker",
  "kubernetes", "git", "linux",
];

/** Display labels only — stored stack values stay lower-case ids. */
const STACK_LABELS: Record<string, string> = {
  python: "Python", java: "Java", spring: "Spring", javascript: "JavaScript",
  typescript: "TypeScript", react: "React", node: "Node.js", go: "Go",
  sql: "SQL", postgres: "PostgreSQL", aws: "AWS", docker: "Docker",
  kubernetes: "Kubernetes", csharp: "C#", dotnet: ".NET", php: "PHP",
  rust: "Rust", git: "Git", linux: "Linux",
};

const RATING_LABELS: Record<RatingKey, string> = {
  python: "Python",
  apis: "APIs & backend",
  databases: "Databases",
  cloud: "Cloud & deployment",
  "ml-basics": "ML basics",
};

const RATING_OPTIONS: { id: SkillRating; label: string }[] = [
  { id: "none", label: "None" },
  { id: "basic", label: "Basic" },
  { id: "comfortable", label: "Comfortable" },
  { id: "strong", label: "Strong" },
];

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const INTERVIEW_TARGET_OPTIONS: { id: InterviewTargetRole; label: string; hint: string }[] = [
  { id: "ai-engineer", label: "AI Engineer", hint: "LLM apps, RAG, agents in production" },
  { id: "genai", label: "GenAI Engineer", hint: "GenAI features and products" },
  { id: "ml-engineer", label: "ML Engineer", hint: "Models, training, ML systems" },
  { id: "ai-backend", label: "AI-heavy Backend", hint: "Backend role with serious AI work" },
];

const INTERVIEW_COMPANY_OPTIONS: { id: InterviewCompanyType; label: string; hint: string }[] = [
  { id: "product-startup", label: "Product startup", hint: "Balanced rounds, project depth matters" },
  { id: "big-tech", label: "Big tech", hint: "DSA and system design are heavy" },
  { id: "ai-startup", label: "AI-first startup", hint: "RAG, agents and your projects, deep" },
  { id: "service", label: "Service company", hint: "Fundamentals and communication" },
];

const INTERVIEW_ROUND_OPTIONS: { id: InterviewRound; label: string }[] = [
  { id: "dsa", label: "DSA / coding" },
  { id: "ml-llm-theory", label: "ML / LLM theory" },
  { id: "system-design", label: "System design" },
  { id: "project-deep-dive", label: "Project deep-dive" },
  { id: "behavioural", label: "Behavioural / HR" },
];

const STYLE_OPTIONS: { id: LearningStyle; label: string }[] = [
  { id: "projects", label: "Projects first" },
  { id: "videos", label: "Videos" },
  { id: "docs", label: "Docs & reading" },
  { id: "mixed", label: "Mixed" },
];

const WHY_WE_ASK = [
  "Why we ask: your goal picks the skill graph and proof projects.",
  "Why we ask: experience and role decide what we can skip and how deep resources go.",
  "Why we ask: your stack picks the right track and variants; other choices are context for ratings.",
  "Why we ask: honest ratings are how known skills get skipped instead of re-taught.",
  "Why we ask: weekly hours and study days build your calendar — no week will plan more than you chose.",
  "Why we ask: depth sets core vs full graph; style orders video, docs and projects first.",
];

const skillById = new Map(SKILL_GRAPH.skills.map((skill) => [skill.id, skill]));
const projectById = new Map(SKILL_GRAPH.projects.map((project) => [project.id, project]));
const phaseTitle = new Map(SKILL_GRAPH.phases.map((phase) => [phase.id, phase.title]));

const formatDate = (iso: string): string => {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

/** Honest slice label: this week's hours, whole total, continuation. */
const sliceLabel = (
  item: {
    hours: number;
    totalHours: number;
    continued: boolean;
    continuesNext: boolean;
    partIndex: number;
    partCount: number;
  },
  weeklyHours: number,
): string => {
  if (item.partCount <= 1) return paceHint(item.totalHours, weeklyHours);
  return `Part ${item.partIndex} of ${item.partCount} · ${item.totalHours}h total`;
};

export default function MyPathPage({ signedIn, onPathSaved }: Props) {
  const [savedProfile, setSavedProfile] = useState<LearnerProfile | null>(() => loadSavedProfile());
  const [savedPath, setSavedPath] = useState<GeneratedPath | null>(() => loadSavedPath());
  // Returning learner asked for a fresh route (example-page CTA):
  // land in onboarding with blank answers instead of looping back
  // to the saved route. The saved route stays untouched until the
  // new one is explicitly started (with a confirm in startPath).
  const [freshRoute, setFreshRoute] = useState<boolean>(
    () => consumeFreshRouteRequest() && Boolean(loadSavedProfile() && loadSavedPath()),
  );
  const [mode, setMode] = useState<"preview" | "onboarding" | "reveal" | "saved">(() => {
    if (freshRoute) return "onboarding";
    if (loadSavedProfile() && loadSavedPath()) return "saved";
    const draft = loadOnboardingAnswers();
    // Resume a started questionnaire; a fresh guest sees the sample
    // route first instead of being dumped into questions.
    return draft && (draft.step > 0 || draft.goal) ? "onboarding" : "preview";
  });
  const [answers, setAnswers] = useState<OnboardingAnswers>(() =>
    freshRoute ? emptyAnswers() : loadOnboardingAnswers() ?? emptyAnswers(),
  );
  const [notice, setNotice] = useState("");
  const [showAssumedRatings, setShowAssumedRatings] = useState(false);

  useEffect(() => {
    if (mode === "onboarding") saveOnboardingAnswers(answers);
  }, [answers, mode]);

  // Funnel (once per device, no personal data): onboarding start and
  // reaching the reveal. Adjust-answers re-entry does not re-count.
  useEffect(() => {
    if (mode === "onboarding" && !savedProfile) trackFunnelEventOnce("onboarding_started");
    if (mode === "reveal") trackFunnelEventOnce("onboarding_completed");
  }, [mode, savedProfile]);

  // Moving between questions (next/back/adjust/reveal) starts at the
  // top of the new step, first option visible, instead of leaving the
  // learner mid-page where the Continue button was. Focus moves to the
  // step heading for keyboard/screen-reader users; instant scroll
  // respects reduced-motion preferences.
  const prevStepRef = useRef<string | null>(null);
  useEffect(() => {
    const key = `${mode}:${answers.step}`;
    if (prevStepRef.current === null) { prevStepRef.current = key; return; }
    if (prevStepRef.current === key) return;
    prevStepRef.current = key;
    if (mode === "saved" || mode === "preview") return;
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "auto" });
      document.querySelector(".main")?.scrollTo({ top: 0, behavior: "auto" });
      document.querySelector<HTMLElement>("[data-step-focus]")?.focus({ preventScroll: true });
    });
  }, [mode, answers.step]);

  // Dashboard "Active projects" lands on the projects section.
  useEffect(() => {
    if (mode !== "saved") return;
    try {
      if (sessionStorage.getItem("devlearn.scrollTo") !== "projects") return;
      sessionStorage.removeItem("devlearn.scrollTo");
    } catch { return; }
    requestAnimationFrame(() =>
      document.getElementById("roadmap-projects")?.scrollIntoView({ behavior: "smooth" }),
    );
  }, [mode]);

  // Phase 2c: cloud/backup core state applied locally — reload profile/path.
  // Only auto-switch to the saved view when this device had no profile yet,
  // so an in-progress "adjust answers" flow is never yanked away.
  useEffect(() => {
    const reload = () => {
      const profile = loadSavedProfile();
      const path = loadSavedPath();
      setSavedProfile(profile);
      setSavedPath(path);
      if (profile && path && !savedProfile) setMode("saved");
    };
    window.addEventListener(CORE_STATE_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CORE_STATE_APPLIED_EVENT, reload);
  }, [savedProfile]);

  const step = answers.step;
  const preview = useMemo(() => {
    if (mode !== "reveal" || !isOnboardingComplete(answers)) return null;
    try {
      const built = buildProfile(answers, new Date().toISOString());
      // Adjust-answers on an existing plan: keep the original
      // createdAt (interview countdowns/week-2 math depend on it) and
      // re-plan pinning finished/known work instead of generating a
      // fresh path that reschedules completed skills.
      if (savedProfile && savedPath && !freshRoute) {
        const profile = { ...built, createdAt: savedProfile.createdAt };
        const completedProjectIds = Object.values(loadProjectCompletions())
          .filter((item) => item.completedAt)
          .map((item) => item.projectId);
        const path = replanPath(
          savedPath,
          resolvedSkillIds(savedPath, loadSkillCompletions()),
          profile,
          SKILL_GRAPH,
          todayKey(),
          { completedProjectIds },
        );
        return { profile, path };
      }
      return { profile: built, path: generatePath(built, SKILL_GRAPH) };
    } catch {
      return null;
    }
  }, [mode, answers, savedProfile, savedPath, freshRoute]);

  const update = (patch: Partial<OnboardingAnswers>) =>
    setAnswers((current) => reconcileAnswers(current, patch));

  const next = () => {
    if (step < TOTAL_STEPS - 1) update({ step: step + 1 });
    else setMode("reveal");
  };

  const back = () => {
    if (mode === "reveal") {
      setMode("onboarding");
      update({ step: TOTAL_STEPS - 1 });
    } else if (step > 0) {
      update({ step: step - 1 });
    }
  };

  const startPath = () => {
    if (!preview) return;
    if (
      freshRoute &&
      savedProfile &&
      !window.confirm(
        "Replace your current route with this new one? Your skill and project ticks stay saved; only the route and answers change.",
      )
    ) {
      return;
    }
    const ok = saveProfileAndPath(preview.profile, preview.path);
    if (!ok) {
      setNotice("Could not save on this device — browser storage may be full or blocked.");
      return;
    }
    clearOnboardingAnswers();
    trackFunnelEventOnce("path_saved");
    setSavedProfile(preview.profile);
    setSavedPath(preview.path);
    setFreshRoute(false);
    setMode("saved");
    setNotice("");
    onPathSaved();
  };

  const adjustAnswers = () => {
    setFreshRoute(false);
    if (savedProfile) setAnswers(answersFromProfile(savedProfile));
    setMode("onboarding");
  };

  const startFreshRoute = () => {
    setAnswers(emptyAnswers());
    setFreshRoute(true);
    setNotice("");
    setMode("onboarding");
  };

  const keepCurrentRoute = () => {
    setFreshRoute(false);
    setMode("saved");
  };

  const regenerate = () => {
    if (!savedProfile || !savedPath) return;
    const profile = { ...savedProfile, updatedAt: new Date().toISOString() };
    // Re-plan from today pinning completed work — regenerating must never
    // reschedule skills/projects already finished or marked known.
    const completedProjectIds = Object.values(loadProjectCompletions())
      .filter((item) => item.completedAt)
      .map((item) => item.projectId);
    const path = replanPath(
      savedPath,
      resolvedSkillIds(savedPath, loadSkillCompletions()),
      profile,
      SKILL_GRAPH,
      todayKey(),
      { completedProjectIds },
    );
    if (saveProfileAndPath(profile, path)) {
      setSavedProfile(profile);
      setSavedPath(path);
      setNotice("Path re-planned from today — finished and known work stays pinned.");
    }
  };

  if (mode === "saved" && savedProfile && savedPath) {
    return (
      <PathView
        learningStyle={savedProfile.learningStyle}
        learner={{ experienceBand: savedProfile.experienceBand, ratings: savedProfile.ratings, studyDays: savedProfile.studyDays }}
        path={savedPath}
        heading="Your custom path"
        interview={savedProfile.interview}
        saved
        notice={notice}
        signedIn={signedIn}
        onAdjust={adjustAnswers}
        onRegenerate={regenerate}
        onStartFresh={startFreshRoute}
      />
    );
  }

  if (mode === "reveal" && preview) {
    return (
      <PathView
        learningStyle={preview.profile.learningStyle}
        learner={{ experienceBand: preview.profile.experienceBand, ratings: preview.profile.ratings, studyDays: preview.profile.studyDays }}
        path={preview.path}
        heading="Your path is ready"
        interview={preview.profile.interview}
        notice={notice}
        signedIn={signedIn}
        onStart={startPath}
        onAdjust={() => {
          setMode("onboarding");
          update({ step: 0 });
        }}
        onBack={back}
      />
    );
  }

  if (mode === "preview") {
    return (
      <section className="mypath" aria-label="Example roadmap">
        <div className="eyebrow">ROADMAP</div>
        <h1 className="mypath-title">Your route, not everyone&apos;s roadmap</h1>
        <p className="mypath-sub">
          No plan yet — here is a real example first. Answer six questions and
          DevLearner builds yours around your experience, stack and weekly time.
        </p>
        <SamplePlanCard onBuildOwn={() => setMode("onboarding")} />
      </section>
    );
  }

  const canContinue = isStepComplete(answers, step);
  const missingHint = stepMissingHint(answers, step);

  return (
    <section className="mypath" aria-label="Build your roadmap">
      <div className="eyebrow">YOUR ROADMAP</div>
      <h1 className="mypath-title" tabIndex={-1} data-step-focus>Build your roadmap</h1>
      <p className="mypath-sub">
        Six quick questions, under two minutes. No account needed — see your plan first,
        sign in later only if you want it synced.
      </p>
      {freshRoute && savedProfile && (
        <p className="mypath-notice" role="status">
          Starting a fresh route — your current route stays untouched until
          you start the new one.{" "}
          <button type="button" className="mypath-link" onClick={keepCurrentRoute}>
            Keep current route
          </button>
        </p>
      )}

      <div className="mypath-progress" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={step + 1} aria-label={`Question ${step + 1} of ${TOTAL_STEPS}`}>
        <span style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }} />
      </div>
      <p className="mypath-step-label">Question {step + 1} of {TOTAL_STEPS}</p>
      <p className="mypath-why">{WHY_WE_ASK[step]}</p>

      {step === 0 && (
        <fieldset className="mypath-question">
          <legend>What do you want to achieve?</legend>
          <div className="mypath-options">
            {SKILL_GRAPH.goals.map((goal) => (
              <button
                key={goal.id}
                type="button"
                className={answers.goal === goal.id ? "mypath-option selected" : "mypath-option"}
                aria-pressed={answers.goal === goal.id}
                onClick={() => update({ goal: goal.id })}
              >
                <b>{goal.title}</b>
                <span>{goal.description}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {step === 1 && (
        <>
          <fieldset className="mypath-question">
            <legend>Where are you now?</legend>
            <div className="mypath-options two-col">
              {EXPERIENCE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={answers.experienceBand === option.id ? "mypath-option selected" : "mypath-option"}
                  aria-pressed={answers.experienceBand === option.id}
                  onClick={() => update({ experienceBand: option.id })}
                >
                  <b>{option.label}</b>
                  <span>{option.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mypath-question">
            <legend>Your current role</legend>
            <div className="mypath-chips">
              {ROLE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={answers.currentRole === option.id ? "mypath-chip selected" : "mypath-chip"}
                  aria-pressed={answers.currentRole === option.id}
                  onClick={() => update({ currentRole: option.id })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}

      {step === 2 && isInterviewAnswers(answers) && (
        <>
          <fieldset className="mypath-question">
            <legend>Which role are you interviewing for?</legend>
            <div className="mypath-options two-col">
              {INTERVIEW_TARGET_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={answers.interviewTargetRole === option.id ? "mypath-option selected" : "mypath-option"}
                  aria-pressed={answers.interviewTargetRole === option.id}
                  onClick={() => update({ interviewTargetRole: option.id })}
                >
                  <b>{option.label}</b>
                  <span>{option.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mypath-question">
            <legend>What kind of company?</legend>
            <p className="mypath-hint">Rounds differ a lot — this weights your sprint.</p>
            <div className="mypath-options two-col">
              {INTERVIEW_COMPANY_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={answers.interviewCompanyType === option.id ? "mypath-option selected" : "mypath-option"}
                  aria-pressed={answers.interviewCompanyType === option.id}
                  onClick={() => update({ interviewCompanyType: option.id })}
                >
                  <b>{option.label}</b>
                  <span>{option.hint}</span>
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}

      {step === 2 && !isInterviewAnswers(answers) && (
        <fieldset className="mypath-question">
          <legend>{isStudentAnswers(answers) ? "Languages you've studied so far" : "Your stack today"}</legend>
          <p className="mypath-hint">
            {isStudentAnswers(answers)
              ? "Pick any languages from college or self-study. All optional — none yet is a perfectly good answer."
              : "Pick everything you use. None is fine too. Python/TypeScript pick a track; other stacks are context so ratings and skips fit you."}
          </p>
          <div className="mypath-chips">
            {isStudentAnswers(answers) && (
              <button
                type="button"
                className={answers.stack.length === 0 ? "mypath-chip selected" : "mypath-chip"}
                aria-pressed={answers.stack.length === 0}
                onClick={() => update({ stack: [] })}
              >
                None yet
              </button>
            )}
            {STACK_OPTIONS.map((item) => {
              const selected = answers.stack.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  className={selected ? "mypath-chip selected" : "mypath-chip"}
                  aria-pressed={selected}
                  onClick={() =>
                    update({ stack: selected ? answers.stack.filter((s) => s !== item) : [...answers.stack, item] })
                  }
                >
                  {selected && <Check size={13} />} {STACK_LABELS[item] ?? item}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {step === 3 && isInterviewAnswers(answers) && (
        <>
          <fieldset className="mypath-question">
            <legend>Which rounds do you expect?</legend>
            <p className="mypath-hint">Pick all that apply — unexpected rounds get light revision only.</p>
            <div className="mypath-chips">
              {INTERVIEW_ROUND_OPTIONS.map((option) => {
                const selected = answers.interviewRounds.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={selected ? "mypath-chip selected" : "mypath-chip"}
                    aria-pressed={selected}
                    onClick={() =>
                      update({
                        interviewRounds: selected
                          ? answers.interviewRounds.filter((round) => round !== option.id)
                          : [...answers.interviewRounds, option.id],
                        interviewWeakestRounds: selected
                          ? answers.interviewWeakestRounds.filter((round) => round !== option.id)
                          : answers.interviewWeakestRounds,
                      })
                    }
                  >
                    {selected && <Check size={13} />} {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
          {answers.interviewRounds.length > 0 && (
            <fieldset className="mypath-question">
              <legend>Where are you weakest? <span className="mypath-optional">(optional)</span></legend>
              <p className="mypath-hint">Weak rounds get extra weight and surface earlier.</p>
              <div className="mypath-chips">
                {INTERVIEW_ROUND_OPTIONS.filter((option) =>
                  answers.interviewRounds.includes(option.id),
                ).map((option) => {
                  const selected = answers.interviewWeakestRounds.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={selected ? "mypath-chip selected" : "mypath-chip"}
                      aria-pressed={selected}
                      onClick={() =>
                        update({
                          interviewWeakestRounds: selected
                            ? answers.interviewWeakestRounds.filter((round) => round !== option.id)
                            : [...answers.interviewWeakestRounds, option.id],
                        })
                      }
                    >
                      {selected && <Check size={13} />} {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
        </>
      )}

      {step === 3 && !isInterviewAnswers(answers) && (
        <fieldset className="mypath-question">
          <legend>How would you rate yourself?</legend>
          <p className="mypath-hint">
            Only the areas relevant to you — honest ratings let us skip what you already know.
          </p>
          {relevantRatingKeys(answers).map((key) => (
            <div className="mypath-rating" key={key}>
              <span id={`rating-${key}`}>{RATING_LABELS[key]}</span>
              <div className="mypath-chips" role="group" aria-labelledby={`rating-${key}`}>
                {RATING_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={answers.ratings[key] === option.id ? "mypath-chip selected" : "mypath-chip"}
                    aria-pressed={answers.ratings[key] === option.id}
                    onClick={() => update({ ratings: { ...answers.ratings, [key]: option.id } })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {assumedRatingKeys(answers).length > 0 && (
            <div className="mypath-assumed">
              <p>
                We'll assume you're starting fresh on{" "}
                {assumedRatingKeys(answers).map((key) => RATING_LABELS[key]).join(", ")}.{" "}
                <button
                  type="button"
                  className="mypath-link"
                  aria-expanded={showAssumedRatings}
                  onClick={() => setShowAssumedRatings((value) => !value)}
                >
                  {showAssumedRatings ? "Hide" : "Tap to change"}
                </button>
              </p>
              {showAssumedRatings &&
                assumedRatingKeys(answers).map((key) => (
                  <div className="mypath-rating" key={key}>
                    <span id={`rating-${key}`}>{RATING_LABELS[key]}</span>
                    <div className="mypath-chips" role="group" aria-labelledby={`rating-${key}`}>
                      {RATING_OPTIONS.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          className={(answers.ratings[key] ?? "none") === option.id ? "mypath-chip selected" : "mypath-chip"}
                          aria-pressed={(answers.ratings[key] ?? "none") === option.id}
                          onClick={() => update({ ratings: { ...answers.ratings, [key]: option.id } })}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </fieldset>
      )}

      {step === 4 && (
        <>
          <fieldset className="mypath-question">
            <legend>{isInterviewAnswers(answers) ? "When are your interviews?" : "In how much time?"}</legend>
            <div className="mypath-chips">
              {isInterviewAnswers(answers)
                ? [2, 4, 6, 8].map((weeks) => (
                    <button
                      key={weeks}
                      type="button"
                      className={answers.interviewWeeks === weeks ? "mypath-chip selected" : "mypath-chip"}
                      aria-pressed={answers.interviewWeeks === weeks}
                      onClick={() => update({ interviewWeeks: weeks })}
                    >
                      {weeks === 8 ? "8+ weeks" : `In ${weeks} weeks`}
                    </button>
                  ))
                : [3, 6, 9, 12].map((months) => (
                    <button
                      key={months}
                      type="button"
                      className={answers.timelineMonths === months ? "mypath-chip selected" : "mypath-chip"}
                      aria-pressed={answers.timelineMonths === months}
                      onClick={() => update({ timelineMonths: months })}
                    >
                      {months} months
                    </button>
                  ))}
            </div>
          </fieldset>
          <fieldset className="mypath-question">
            <legend>How much time can you give weekly?</legend>
            <p className="mypath-hint">Any amount from 1 to 20 hours — 6 is as valid as 5 or 8. Nothing is pre-chosen for you.</p>
            <div className="mypath-hours-stepper">
              <button
                type="button"
                className="mypath-chip"
                aria-label="One hour less per week"
                disabled={answers.weeklyHours <= 1}
                onClick={() => update({ weeklyHours: Math.max(1, (answers.weeklyHours || 2) - 1) })}
              >
                −
              </button>
              <output aria-live="polite" aria-label="Weekly hours">
                {answers.weeklyHours > 0 ? `${answers.weeklyHours} hrs/week` : "Not set yet"}
              </output>
              <button
                type="button"
                className="mypath-chip"
                aria-label="One hour more per week"
                disabled={answers.weeklyHours >= 20}
                onClick={() => update({ weeklyHours: Math.min(20, (answers.weeklyHours || 0) + 1) })}
              >
                +
              </button>
            </div>
            <div className="mypath-chips">
              {[3, 5, 6, 8, 12].map((hours) => (
                <button
                  key={hours}
                  type="button"
                  className={answers.weeklyHours === hours ? "mypath-chip selected" : "mypath-chip"}
                  aria-pressed={answers.weeklyHours === hours}
                  onClick={() => update({ weeklyHours: hours })}
                >
                  {hours} hrs/week
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mypath-question">
            <legend>Which days? <span className="mypath-optional">(optional)</span></legend>
            <div className="mypath-chips">
              {DAY_LABELS.map((label, day) => {
                const selected = answers.studyDays.includes(day);
                return (
                  <button
                    key={label}
                    type="button"
                    className={selected ? "mypath-chip selected" : "mypath-chip"}
                    aria-pressed={selected}
                    onClick={() =>
                      update({
                        studyDays: selected
                          ? answers.studyDays.filter((d) => d !== day)
                          : [...answers.studyDays, day],
                      })
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </>
      )}

      {step === 5 && (
        <>
          <fieldset className="mypath-question">
            <legend>How deep do you want to go?</legend>
            <div className="mypath-options">
              <button
                type="button"
                className={answers.depthPreference === "core" ? "mypath-option selected" : "mypath-option"}
                aria-pressed={answers.depthPreference === "core"}
                onClick={() => update({ depthPreference: "core" })}
              >
                <b>{answers.goal === "ai-interview-prep" ? "Interview sprint" : "Job-ready core"}</b>
                <span>{answers.goal === "ai-interview-prep" ? "Focused revision for interviews in the next few weeks: formats, high-signal topics, portfolio story." : "The essential skills to be employable or ship at work, fastest. Depth topics stay available after."}</span>
              </button>
              <button
                type="button"
                className={answers.depthPreference === "depth" ? "mypath-option selected" : "mypath-option"}
                aria-pressed={answers.depthPreference === "depth"}
                onClick={() => update({ depthPreference: "depth" })}
              >
                <b>{answers.goal === "ai-interview-prep" ? "Interview depth" : "Deep understanding"}</b>
                <span>{answers.goal === "ai-interview-prep" ? "Deeper revision: transformers, agents, advanced RAG and guardrails on top of the sprint. Honestly longer." : "The full path including maths, classical ML and theory. Honestly longer — we will show the real timeline."}</span>
              </button>
            </div>
          </fieldset>
          <fieldset className="mypath-question">
            <legend>How do you learn best?</legend>
            <div className="mypath-chips">
              {STYLE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={answers.learningStyle === option.id ? "mypath-chip selected" : "mypath-chip"}
                  aria-pressed={answers.learningStyle === option.id}
                  onClick={() => update({ learningStyle: option.id })}
                >
                  {option.label}{option.id === "mixed" ? " (default)" : ""}
                </button>
              ))}
            </div>
            <p className="mypath-hint">Mixed is pre-selected as a sensible default — change it if you prefer. All resources in your path are free.</p>
          </fieldset>
        </>
      )}

      {missingHint && <p className="mypath-missing" role="status">{missingHint}</p>}
      <div className="mypath-actions mypath-actions-sticky">
        {step > 0 && (
          <button type="button" className="mypath-secondary" onClick={back}>
            <ArrowLeft size={15} /> Back
          </button>
        )}
        <button type="button" className="mypath-primary" onClick={next} disabled={!canContinue}>
          {step === TOTAL_STEPS - 1 ? "See my path" : "Continue"} <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}

function PathView({
  path,
  heading,
  learningStyle,
  learner,
  interview,
  saved = false,
  notice,
  signedIn,
  onStart,
  onAdjust,
  onRegenerate,
  onStartFresh,
  onBack,
}: {
  path: GeneratedPath;
  heading: string;
  learningStyle: LearningStyle;
  interview?: InterviewProfile;
  learner: { experienceBand: ExperienceBand; ratings: Record<string, SkillRating>; studyDays?: number[] };
  saved?: boolean;
  notice: string;
  signedIn: boolean;
  onStart?: () => void;
  onAdjust: () => void;
  onRegenerate?: () => void;
  onStartFresh?: () => void;
  onBack?: () => void;
}) {
  const goal = SKILL_GRAPH.goals.find((item) => item.id === path.goalId);
  const phases = useMemo(() => {
    const seen: string[] = [];
    for (const id of path.skillIds) {
      const phase = skillById.get(id)?.phase;
      if (phase && !seen.includes(phase)) seen.push(phase);
    }
    return seen;
  }, [path]);
  const groupedWeeks = useMemo(() => roadmapWeeks(path), [path]);
  const [completions, setCompletions] = useState<ProjectCompletions>(() => loadProjectCompletions());
  const [skillCompletions, setSkillCompletions] = useState<SkillCompletions>(() =>
    loadSkillCompletions(),
  );
  const today = todayKey();
  const progress = pathProgress(path, skillCompletions, completions, SKILL_GRAPH, today);
  const livePhases = phaseProgress(path, skillCompletions, SKILL_GRAPH);
  const phaseMeta = useMemo(() => phaseScheduleMeta(path, SKILL_GRAPH), [path]);
  const skillHours = useMemo(() => skillScheduleHours(path), [path]);
  const upcomingSkill = nextSkill(path, skillCompletions, SKILL_GRAPH);
  const timeline = dynamicTimeline(path, progress, today, learner.studyDays);
  const weekDates = useMemo(
    () => new Map(
      dynamicWeekDates(path, skillCompletions, completions, today, learner.studyDays)
        .map((item) => [item.weekIndex, item]),
    ),
    [path, skillCompletions, completions, today, learner.studyDays],
  );
  const completedProjects = progress.projectsDone;
  const proofCard = deriveProofCard({
    goalTitle: goal?.title ?? path.goalId,
    weeklyHours: path.weeklyHours,
    totalWeeks: progress.totalWeeks,
    remainingWeeks: timeline.remainingWeeks,
    skillsDone: progress.skillsDone,
    skillsKnown: progress.skillsKnown,
    skippedAtStart: path.skipped.length,
    skillsTotal: progress.skillsTotal,
    projectsDone: progress.projectsDone,
    projectsTotal: progress.projectsTotal,
    shippedProjectTitles: [...new Set([...path.completedProjectIds, ...path.projectIds])]
      .filter((id) => Boolean(completions[id]?.completedAt) || path.completedProjectIds.includes(id))
      .map((id) => SKILL_GRAPH.projects.find((project) => project.id === id)?.title)
      .filter((title): title is string => Boolean(title)),
    percent: progress.percent,
    streak: weeklyStreak(activityDates(skillCompletions, completions), today),
    finishDateLabel: progress.allDone ? null : formatDate(timeline.projectedFinishDate),
    allDone: progress.allDone,
  });

  // One calendar model everywhere: week count, honest check and
  // finish dates all derive from the current pace, so a pace change
  // in Weekly review updates this page instead of leaving stale
  // saved totals/messages behind.
  const fitsTimeline =
    progress.totalWeeks <= Math.round(path.profileSnapshot.timelineMonths * 4.33);
  const whyLines = personalisationSummary(path, SKILL_GRAPH);
  const visibleMessages = path.messages.filter(
    (message) =>
      !message.startsWith("Honest check:") &&
      !/^Skipped \d+ skill/.test(message),
  );

  const [skillFilter, setSkillFilter] = useState<SkillFilter>("all");
  const [interviewPractice, setInterviewPractice] = useState<InterviewPractice>(() =>
    loadInterviewPractice(),
  );
  // Phase 2c: merged cloud/backup progress applied — reload local records.
  useEffect(() => {
    const reload = () => {
      setCompletions(loadProjectCompletions());
      setSkillCompletions(loadSkillCompletions());
      setInterviewPractice(loadInterviewPractice());
    };
    window.addEventListener(CORE_STATE_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CORE_STATE_APPLIED_EVENT, reload);
  }, []);

  const togglePractice = (skillId: string, item: string) => {
    const next = toggleInterviewPracticeItem(interviewPractice, skillId, item);
    setInterviewPractice(next);
    saveInterviewPractice(next);
  };
  const [expandedOccurrence, setExpandedOccurrence] = useState<string | null>(null);
  // Phase rows: single-open; expanded holds skill list + Phase check.
  // Option C (1 Jan 2027): the current phase is the hero and opens
  // by default at every width — on phones too, because one compact
  // hero + one-line upcoming rows answers "what now?" without the
  // old wall of identical tall boxes. Initial state only —
  // collapsing/expanding afterwards is the learner's, and ticking
  // skills never re-opens a phase under them.
  const [expandedPhaseId, setExpandedPhaseId] = useState<string | null>(
    () => livePhases.find((phase) => phase.current)?.phaseId ?? null,
  );
  const undoToast = useUndoToast<SkillCompletions>((previous) => {
    setSkillCompletions(previous);
    saveSkillCompletions(previous);
  });

  /**
   * Checkbox is the action: Done/Known apply immediately, no
   * confirmation step. The undo toast restores the exact previous
   * snapshot. Moving back to todo is its own undo, so no toast there.
   */
  const applySkillStates = (
    entries: [string, SkillState][],
    toastMessage?: string,
    toastOptions?: { action?: ToastAction; warning?: boolean },
  ) => {
    let next = skillCompletions;
    const now = new Date().toISOString();
    for (const [skillId, state] of entries) next = setSkillState(next, skillId, state, now);
    if (
      entries.some(([, state]) => state === "done") &&
      !Object.values(skillCompletions).some((item) => item.state === "done")
    ) {
      trackFunnelEventOnce("first_skill_completed");
    }
    if (toastMessage) undoToast.show(toastMessage, skillCompletions, toastOptions);
    setSkillCompletions(next);
    saveSkillCompletions(next);
  };

  const changeSkillState = (skillId: string, state: SkillState) => {
    const title = skillById.get(skillId)?.title ?? skillId;
    // Ticking despite incomplete prerequisites still marks the skill —
    // no block, no confirmation — but the undo toast becomes a warning
    // naming what it builds on, with a jump to that prerequisite.
    const missing =
      state === "todo"
        ? []
        : incompletePrerequisites(path, skillCompletions, SKILL_GRAPH, skillId);
    applySkillStates(
      [[skillId, state]],
      state === "todo"
        ? undefined
        : skillUndoMessage(title, state, missing.map((skill) => skill.title)),
      missing.length > 0
        ? {
            warning: true,
            action: {
              label: goToPrerequisiteLabel(missing.map((skill) => skill.title)),
              onClick: () => scrollToSkill(missing[0].id),
            },
          }
        : undefined,
    );
  };

  /** Tick/untick one weekly part; other parts keep their own state. */
  const changePartDone = (
    skillId: string,
    partIndex: number,
    partCount: number,
    done: boolean,
  ) => {
    const title = skillById.get(skillId)?.title ?? skillId;
    const missing = done
      ? incompletePrerequisites(path, skillCompletions, SKILL_GRAPH, skillId)
      : [];
    const next = setSkillPartDone(
      skillCompletions, skillId, partIndex, partCount, done, new Date().toISOString(),
    );
    if (
      done &&
      !Object.values(skillCompletions).some((item) => item.state === "done")
    ) {
      trackFunnelEventOnce("first_skill_completed");
    }
    if (done) {
      const label = partCount > 1 ? `${title} · Part ${partIndex} of ${partCount}` : title;
      undoToast.show(
        skillUndoMessage(label, "done", missing.map((skill) => skill.title)),
        skillCompletions,
        missing.length > 0
          ? {
              warning: true,
              action: {
                label: goToPrerequisiteLabel(missing.map((skill) => skill.title)),
                onClick: () => scrollToSkill(missing[0].id),
              },
            }
          : undefined,
      );
    }
    setSkillCompletions(next);
    saveSkillCompletions(next);
  };

  const scrollToSkill = (skillId: string) => {
    setSkillFilter("all");
    // Open the first occurrence of the skill (Part 1 when split).
    let targetKey: string | null = null;
    for (const week of groupedWeeks) {
      const item = week.items.find((entry) => entry.kind === "skill" && entry.id === skillId);
      if (item) {
        targetKey = skillOccurrenceKey(week.weekIndex, item.id, item.partIndex);
        break;
      }
    }
    if (targetKey) setExpandedOccurrence(targetKey);
    requestAnimationFrame(() => {
      document
        .getElementById(targetKey ? `roadmap-skill-${targetKey}` : `roadmap-skill-${skillId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const updateCompletion = (completion: ProjectCompletion) => {
    const next = { ...completions, [completion.projectId]: completion };
    setCompletions(next);
    saveProjectCompletions(next);
  };

  return (
    <section className="mypath" aria-label="Your roadmap">
      <div className="eyebrow">{saved ? "ROADMAP" : "YOUR ROADMAP"}</div>
      <h1 className="mypath-title" tabIndex={-1} data-step-focus>{heading}</h1>
      <p className="mypath-sub">
        {goal?.title ?? path.goalId} · {path.depthPreference === "depth" ? "Deep understanding" : "Job-ready core"}
      </p>

      {interview && path.goalId === "ai-interview-prep" && (
        <p className="mypath-notice" role="status">
          Interview countdown: ~
          {interviewCountdownWeeks(path.profileSnapshot, today) ?? interview.weeksUntilInterview}{" "}
          weeks to your {interview.targetRole.replace(/-/g, " ")} interviews (
          {interview.companyType.replace(/-/g, " ")}). Rounds:{" "}
          {interview.rounds.join(", ").replace(/-/g, " ")}
          {interview.weakestRounds.length > 0
            ? ` · extra weight on ${interview.weakestRounds.join(", ").replace(/-/g, " ")}`
            : ""}
          .
        </p>
      )}

      <div className="mypath-headline" role="list" aria-label="Path summary">
        <div role="listitem"><CalendarDays size={16} /><b>{saved && !progress.allDone ? `~${timeline.remainingWeeks} weeks left` : `${progress.totalWeeks} weeks`}</b><span>{saved && !progress.allDone ? `finish ~${formatDate(timeline.projectedFinishDate)}${timeline.projectedFinishDate !== timeline.plannedFinishDate ? ` (planned ${formatDate(timeline.plannedFinishDate)})` : ""}` : `until ${formatDate(timeline.plannedFinishDate)}`}</span></div>
        <div role="listitem"><Clock3 size={16} /><b>{path.weeklyHours} hrs/week</b><span>{saved ? `${approxHours(timeline.remainingHours)} left of ${approxHours(progress.hoursTotal)}` : `${approxHours(path.totalHours)} total`}</span></div>
        <div role="listitem"><Route size={16} /><b>{progress.skillsTotal} skills</b><span>{saved ? `${progress.skillsDone} done${progress.skillsKnown > 0 ? ` · ${progress.skillsKnown} known` : ""} · ${progress.percent}% of path` : `${phases.length} phases`}</span></div>
        <div role="listitem"><FolderKanban size={16} /><b>{progress.projectsTotal} projects</b><span>{saved ? `${completedProjects} of ${progress.projectsTotal} complete` : "proof of skill"}</span></div>
      </div>

      {saved && !progress.allDone && timeline.pace !== "on-track" && (
        <p className="today-pace mypath-pace" role="status">
          {timeline.pace === "ahead"
            ? `You're ~${Math.abs(timeline.paceWeeks)} ${Math.abs(timeline.paceWeeks) === 1 ? "week" : "weeks"} ahead — remaining weeks below have pulled forward automatically.`
            : `Dates below have shifted with your pace — finish ~${formatDate(timeline.projectedFinishDate)}. No catching-up debt; re-plan from the dashboard anytime to repack the weeks.`}
        </p>
      )}

      {!fitsTimeline && (
        <div className="mypath-honest" role="note">
          <Gauge size={16} />
          <p>
            <b>Honest check:</b> {approxHours(path.totalHours)} at {path.weeklyHours} hrs/week ={" "}
            {progress.totalWeeks} weeks (until {formatDate(timeline.plannedFinishDate)}),
            longer than your {path.profileSnapshot.timelineMonths}-month timeline. Hitting
            that date needs ~{path.requiredWeeklyHours} hrs/week — or keep this pace and
            let the date move. Nothing silently compressed; no week over {path.weeklyHours}h.
          </p>
        </div>
      )}
      {whyLines.length > 0 && (
        <>
          <h2 className="mypath-section">Why this route fits you</h2>
          <ul className="mypath-reasons">
            {whyLines.map((line) => (
              <li key={line}>
                <Check size={14} />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {visibleMessages.length > 0 && (
        <ul className="mypath-messages">
          {visibleMessages.map((message) => (
            <li key={message}><Sparkles size={13} /> {message}</li>
          ))}
        </ul>
      )}
      {notice && <p className="mypath-notice" role="status">{notice}</p>}
      {saved && onRegenerate && needsGraphRefresh(path, SKILL_GRAPH.version) && (
        <div className="mypath-graph-refresh" role="status">
          <p>
            <b>Curriculum updated.</b> Your route was built from an older
            version of the skill graph. Refresh it to pick up new and
            improved resources — finished and known work stays pinned.
          </p>
          <button type="button" className="mypath-primary" onClick={onRegenerate}>
            Refresh my route
          </button>
        </div>
      )}

      <div className="mypath-actions top">
        {onBack && (
          <button type="button" className="mypath-secondary" onClick={onBack}>
            <ArrowLeft size={15} /> Back
          </button>
        )}
        {onStart && (
          <button type="button" className="mypath-primary" onClick={onStart}>
            <Flag size={15} /> Start this path
          </button>
        )}
        <button type="button" className="mypath-secondary" onClick={onAdjust}>
          Adjust answers
        </button>
        {onRegenerate && (
          <button type="button" className="mypath-secondary" onClick={onRegenerate}>
            Regenerate path
          </button>
        )}
        {saved && <ProofCardShare card={proofCard} buttonClassName="mypath-secondary mypath-action-quiet" />}
        {saved && onStartFresh && (
          <button type="button" className="mypath-secondary mypath-action-fresh" onClick={onStartFresh}>
            Start a fresh route
          </button>
        )}
      </div>
      {!signedIn && (
        /* Offline fact only: the header already carries the one
           sync sign-in CTA for this screen (density pass). */
        <p className="mypath-signin">
          Saved on this device — plan and progress work offline once loaded; resources need a connection.
        </p>
      )}

      <h2 className="mypath-section">Phases</h2>
      <div className="mypath-next-strip" role="status" aria-label="Where you are in this route">
        {progress.allDone ? (
          <span><b>Route complete</b> · {progress.percent}% done</span>
        ) : (
          <>
            <span>
              <b>Week {progress.currentWeek} of {progress.totalWeeks}</b>
            </span>
            {upcomingSkill ? (
              <span className="mypath-next-skill">
                {saved ? "Next: " : "Starts with: "}
                <button
                  type="button"
                  className="mypath-next-link"
                  onClick={() => scrollToSkill(upcomingSkill.skillId)}
                >
                  {upcomingSkill.title}
                  {upcomingSkill.partCount > 1
                    ? ` · Part ${upcomingSkill.partIndex} of ${upcomingSkill.partCount}`
                    : ""}
                </button>
              </span>
            ) : (
              <span>Next: finish your proof projects</span>
            )}
            <span>{progress.percent}% done</span>
            <span>
              Finish ~{formatDate(saved ? timeline.projectedFinishDate : timeline.plannedFinishDate)}
            </span>
          </>
        )}
      </div>
      <ol className="mypath-phases">
        {livePhases.map((phase, index) => {
          const meta = phaseMeta.get(phase.phaseId);
          const expanded = expandedPhaseId === phase.phaseId;
          const countLabel = saved
            ? `${phase.resolved}/${phase.total}${phase.known > 0 ? ` · ${phase.known} known` : ""}`
            : `${phase.total} skill${phase.total === 1 ? "" : "s"}`;
          return (
          <li
            key={phase.phaseId}
            className={
              phase.complete
                ? "complete"
                : phase.current
                  ? "current phase-hero"
                  : undefined
            }
            aria-current={phase.current ? "step" : undefined}
          >
            <button
              type="button"
              className="mypath-phase-main"
              aria-expanded={expanded}
              aria-controls={`phase-skills-${phase.phaseId}`}
              onClick={() =>
                setExpandedPhaseId((current) =>
                  toggleAccordionKey(current, phase.phaseId),
                )
              }
            >
              {phase.current ? (
                <span className="phase-hero-head">
                  <span className="phase-hero-eyebrow">
                    Current phase{meta ? ` · ${meta.label}` : ""}
                  </span>
                  <span className="phase-hero-title">
                    <b>{phase.title}</b>
                    <span className="mypath-phase-count">{countLabel} done</span>
                    <ChevronDown
                      size={16}
                      className={expanded ? "rotated phase-chevron" : "phase-chevron"}
                      aria-hidden="true"
                    />
                  </span>
                </span>
              ) : (
                <>
                  <span className="mypath-phase-num" aria-hidden="true">
                    {phase.complete ? <Check size={13} /> : index + 1}
                  </span>
                  <b>{phase.title}</b>
                  {meta && <span className="mypath-phase-meta">{meta.label}</span>}
                  <span className="mypath-phase-side">
                    {phase.total <= 10 && (
                      <span className="phase-dots" aria-hidden="true">
                        {Array.from({ length: phase.total }, (_, dot) => (
                          <span
                            key={dot}
                            className={dot < phase.resolved ? "phase-dot filled" : "phase-dot"}
                          />
                        ))}
                      </span>
                    )}
                    <span className="mypath-phase-count">{countLabel}</span>
                  </span>
                  <ChevronDown
                    size={14}
                    className={expanded ? "rotated phase-chevron" : "phase-chevron"}
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
            {phase.percent > 0 && (
              <span className="mypath-phase-track" aria-hidden="true">
                <span style={{ width: `${phase.percent}%` }} />
              </span>
            )}
            {expanded && (
              <div className="phase-expanded" id={`phase-skills-${phase.phaseId}`}>
              <ul className="phase-skill-list">
                {phaseSkillWeeks(
                  groupedWeeks,
                  [...path.completedSkillIds, ...path.skillIds].filter(
                    (id) => skillById.get(id)?.phase === phase.phaseId,
                  ),
                ).map(({ skillId, weekLabel }) => {
                  const skill = skillById.get(skillId);
                  if (!skill) return null;
                  const state = saved ? skillState(path, skillCompletions, skillId) : "todo";
                  const doneParts = saved ? completedSkillParts(skillCompletions, skillId) : [];
                  const isNext = upcomingSkill?.skillId === skillId && state === "todo";
                  const hours = skillHours.get(skillId) ?? skill.estimatedHours;
                  return (
                    <li key={skillId} className={isNext ? "next" : state}>
                      <button
                        type="button"
                        className="phase-skill-row"
                        onClick={() => scrollToSkill(skillId)}
                        aria-label={`${skill.title}${isNext ? ", next skill" : ""}${state === "done" ? ", done" : state === "known" ? ", known" : ""} — jump to it in Week by week`}
                      >
                        <span className="phase-skill-state" aria-hidden="true">
                          {state === "done" || state === "known" ? (
                            <Check size={12} />
                          ) : isNext ? (
                            <span className="phase-skill-next-dot" />
                          ) : null}
                        </span>
                        <span className="phase-skill-title">
                          {skill.title}
                          {isNext && <em className="phase-skill-next-tag">Next</em>}
                          {state === "done" ? " · Done" : state === "known" ? " · Known" : doneParts.length > 0 ? ` · Part ${doneParts.join(", ")} done` : ""}
                        </span>
                        <span className="phase-skill-meta">
                          {approxHours(hours)}{weekLabel ? ` · ${weekLabel}` : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {saved && (
                <MicroCheckCard
                  phaseId={phase.phaseId}
                  phaseTitle={phase.title}
                  phaseSkills={[...path.completedSkillIds, ...path.skillIds]
                    .map((id) => skillById.get(id))
                    .filter(
                      (skill): skill is Skill =>
                        Boolean(skill) && skill?.phase === phase.phaseId,
                    )}
                  nextPhaseTitle={livePhases[index + 1]?.title}
                  embedded
                />
              )}
              </div>
            )}
          </li>
          );
        })}
      </ol>

      {path.projectIds.length > 0 && (
        <>
          <h2 className="mypath-section" id="roadmap-projects">Proof projects</h2>
          <p className="mypath-hint">
            {saved
              ? "Your proof-of-skill projects — open a brief, tick must-haves, add evidence when shipped."
              : "Proof projects on this route — briefs open here; completion tracking starts with your path."}
          </p>
          <div className="mypath-projects">
            {path.projectIds.map((projectId) => {
              const total = groupedWeeks
                .flatMap((week) => week.items)
                .filter((item) => item.kind === "project" && item.id === projectId)
                .reduce((sum, item) => sum + item.hours, 0);
              return (
                <ProjectCard
                  key={projectId}
                  projectId={projectId}
                  hours={Math.round(total * 10) / 10}
                  paceText={paceHint(total, path.weeklyHours)}
                  showCompletion={saved}
                  completion={completions[projectId] ?? emptyProjectCompletion(projectId)}
                  onCompletionChange={updateCompletion}
                />
              );
            })}
          </div>
        </>
      )}

      <h2 className="mypath-section">Week by week</h2>
      {saved && (
        <div className="mypath-filter" role="group" aria-label="Filter skills">
          {([
            ["all", "All"],
            ["remaining", "Remaining"],
            ["done", `Done (${progress.skillsDone})`],
            ["known", `Known (${progress.skillsKnown})`],
          ] as [SkillFilter, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={skillFilter === value ? "mypath-chip selected" : "mypath-chip"}
              aria-pressed={skillFilter === value}
              onClick={() => setSkillFilter(value)}
            >
              {label}
            </button>
          ))}
          <span>Done and known skills stay here with their resources — revisit anytime.</span>
        </div>
      )}
      <div className="mypath-weeks">
        {groupedWeeks
          .map((week) => ({
            week,
            items: week.items.filter((item) =>
              item.kind === "project"
                ? skillFilter === "all" || skillFilter === "remaining"
                : matchesSkillFilter(skillPartState(path, skillCompletions, item.id, item.partIndex), skillFilter),
            ),
          }))
          .filter(({ items }) => items.length > 0)
          .map(({ week, items }) => (
          <article className="mypath-week" key={week.weekIndex}>
            <header>
              <b>Week {week.displayWeek}</b>
              <span>
                {saved
                  ? weekDates.get(week.weekIndex)?.resolved
                    ? "Done / known ✓"
                    : `from ${formatDate(weekDates.get(week.weekIndex)?.startDate ?? week.startDate)} · ${weekDates.get(week.weekIndex)?.remainingHours ?? week.hours}h left`
                  : `from ${formatDate(week.startDate)} · ${week.hours}h planned`}
              </span>
            </header>
            {saved && week.displayWeek > progress.currentWeek && progress.skillsLeftThisWeek > 0 && (
              <p className="mypath-week-gate" role="note">
                Week {progress.currentWeek} unfinished — {progress.skillsLeftThisWeek}{" "}
                skill{progress.skillsLeftThisWeek === 1 ? "" : "s"} left. Finish or mark
                known to move cleanly.
              </p>
            )}
            <ul>
              {items.map((item) =>
                item.kind === "project" ? (
                  <li key={`p-${item.id}-${week.weekIndex}`} id={`roadmap-project-${item.id}`}>
                    <ProjectCard
                      projectId={item.id}
                      hours={item.hours}
                      paceText={sliceLabel(item, path.weeklyHours)}
                      showCompletion={saved}
                      completion={completions[item.id] ?? emptyProjectCompletion(item.id)}
                      onCompletionChange={updateCompletion}
                    />
                  </li>
                ) : (
                  <li
                    key={`s-${skillOccurrenceKey(week.weekIndex, item.id, item.partIndex)}`}
                    id={`roadmap-skill-${skillOccurrenceKey(week.weekIndex, item.id, item.partIndex)}`}
                  >
                    <SkillRow
                      skillId={item.id}
                      hours={item.hours}
                      totalHours={item.totalHours}
                      partIndex={item.partIndex}
                      partCount={item.partCount}
                      paceText={sliceLabel(item, path.weeklyHours)}
                      learningStyle={learningStyle}
                      learner={learner}
                      state={saved ? skillPartState(path, skillCompletions, item.id, item.partIndex) : "todo"}
                      wholeState={saved ? skillState(path, skillCompletions, item.id) : "todo"}
                      expanded={
                        expandedOccurrence ===
                        skillOccurrenceKey(week.weekIndex, item.id, item.partIndex)
                      }
                      onToggleExpanded={() =>
                        setExpandedOccurrence((current) =>
                          toggleAccordionKey(
                            current,
                            skillOccurrenceKey(week.weekIndex, item.id, item.partIndex),
                          ),
                        )
                      }
                      onShowPartOne={() => scrollToSkill(item.id)}
                      incompletePrerequisites={
                        saved
                          ? incompletePrerequisites(path, skillCompletions, SKILL_GRAPH, item.id)
                          : []
                      }
                      onChangeState={saved ? (state) => changeSkillState(item.id, state) : undefined}
                      onTogglePart={saved ? (done) => changePartDone(item.id, item.partIndex, item.partCount, done) : undefined}
                      onKnowPrerequisitesToo={() =>
                        applySkillStates(
                          incompletePrerequisites(
                            path, skillCompletions, SKILL_GRAPH, item.id,
                          ).map((skill): [string, SkillState] => [skill.id, "known"]),
                          "Prerequisites marked as known",
                        )
                      }
                      onDoPrerequisitesFirst={() => {
                        const first = incompletePrerequisites(
                          path, skillCompletions, SKILL_GRAPH, item.id,
                        )[0];
                        if (first) scrollToSkill(first.id);
                      }}
                      onResourceOpened={() => markResourceOpened(item.id)}
                      showInterviewBrief={path.goalId === "ai-interview-prep"}
                      practiceChecked={interviewPractice[item.id] ?? []}
                      onTogglePractice={
                        saved ? (practiceItem) => togglePractice(item.id, practiceItem) : undefined
                      }
                    />
                  </li>
                ),
              )}
            </ul>
          </article>
        ))}
      </div>

      {saved && skillFilter !== "all" &&
        !groupedWeeks.some((week) =>
          week.items.some((item) =>
            item.kind === "skill" &&
            matchesSkillFilter(skillPartState(path, skillCompletions, item.id, item.partIndex), skillFilter),
          ),
        ) && (
          <p className="mypath-notice" role="status">
            Nothing here yet — {skillFilter === "known"
              ? "skip a skill you already know from its row in the week list."
              : skillFilter === "done"
                ? "mark a skill done and it will appear here."
                : "everything on this path is done or known."}
          </p>
        )}

      {path.skipped.length > 0 && (
        <>
          <h2 className="mypath-section">Skipped — you already know these</h2>
          <p className="mypath-section-note">
            Treated as known from your answers, so your weeks go to new
            material. Nothing here is deleted.
          </p>
          <ul className="mypath-reasons compact">
            {path.skipped.map((item) => (
              <li key={item.skillId}>
                <Check size={14} />
                <span><b>{skillById.get(item.skillId)?.title ?? item.skillId}</b></span>
                <span className="mypath-reason-tag" title={item.reason}>{reasonTag(item.reason)}</span>
              </li>
            ))}
          </ul>
          <p className="mypath-notice">Bring one back: use Adjust answers to change a rating, then regenerate — or mark it from the roadmap once it is included.</p>
        </>
      )}

      {undoToast.toast && (
        <UndoToast
          message={undoToast.toast.message}
          onUndo={undoToast.undo}
          onDismiss={undoToast.dismiss}
          action={undoToast.toast.action}
          onAction={undoToast.runAction}
          warning={undoToast.toast.warning}
        />
      )}
      {path.trimmed.length > 0 && (
        <>
          <h2 className="mypath-section">Deferred to keep your timeline</h2>
          <p className="mypath-section-note">
            Listed, never silently dropped — these return after the core
            path or when your timeline allows.
          </p>
          <ul className="mypath-reasons compact">
            {path.trimmed.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <Clock3 size={14} />
                <span>
                  <b>
                    {item.kind === "project"
                      ? projectById.get(item.id)?.title ?? item.id
                      : skillById.get(item.id)?.title ?? item.id}
                  </b>
                </span>
                <span className="mypath-reason-tag" title={item.reason}>{reasonTag(item.reason)}</span>
              </li>
            ))}
          </ul>
          <p className="mypath-notice">Bring these back: use Adjust answers to extend your timeline or choose depth, then regenerate. Deferred items are listed, never silently dropped.</p>
        </>
      )}
    </section>
  );
}

/**
 * Short per-item tag for skipped/deferred rows (density Phase 1):
 * the full rationale is stated once at section level; the tag keeps
 * the reason category visible per item, full text in title.
 */
const reasonTag = (reason: string): string => {
  if (/experienced professional/i.test(reason)) return "known tooling";
  const rated = /you rated (\S+) as (\S+)/i.exec(reason);
  if (rated) return `rated ${rated[2].replace(/\.$/, "")}`;
  if (/^Trimmed \(optional\)/i.test(reason)) return "optional";
  if (/career phase/i.test(reason)) return "career phase";
  if (/projects are proof/i.test(reason)) return "project";
  if (/phase 2/i.test(reason)) return "phase 2";
  if (/^Deferred/i.test(reason)) return "deferred";
  if (/^Skipped/i.test(reason)) return "known";
  return "listed";
};

function ProjectCard({
  projectId,
  hours,
  paceText,
  showCompletion,
  completion,
  onCompletionChange,
}: {
  projectId: string;
  hours: number;
  paceText: string;
  showCompletion: boolean;
  completion: ProjectCompletion;
  onCompletionChange: (completion: ProjectCompletion) => void;
}) {
  const [open, setOpen] = useState(false);
  const project = projectById.get(projectId);
  if (!project) return <span>{projectId}</span>;
  const brief = project.brief;
  const done = Boolean(completion.completedAt);
  const ready = brief ? isProjectReadyToComplete(brief.mustHaves, completion) : false;

  const toggleItem = (item: string) =>
    onCompletionChange({
      ...completion,
      checkedItems: completion.checkedItems.includes(item)
        ? completion.checkedItems.filter((checked) => checked !== item)
        : [...completion.checkedItems, item],
    });

  return (
    <div className="mypath-project">
      <FolderKanban size={14} />
      <div className="mypath-project-body">
        <button
          type="button"
          className="mypath-project-head"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <span>
            <b>Project: {project.title}{done ? " · ✓ Complete" : ""}</b>
            <span>{hours}h{paceText ? ` · ${paceText}` : ""} · {project.scope}</span>
          </span>
          <ChevronDown size={15} className={open ? "rotated" : ""} />
        </button>
        {open && brief && (
          <div className="mypath-brief">
            <p><b>What to build:</b> {brief.whatToBuild}</p>
            <p><b>Example ideas:</b></p>
            <ul>{brief.exampleIdeas.map((idea) => <li key={idea}>{idea}</li>)}</ul>
            <p><b>Must-haves:</b></p>
            <ul>{brief.mustHaves.map((item) => <li key={item}>{item}</li>)}</ul>
            <p><b>Stretch goals:</b> {brief.stretchGoals.join(" · ")}</p>
            <p><b>Tech hints:</b> {brief.techHints.join(" · ")}</p>
            <p><b>Definition of done:</b></p>
            <ul>{brief.definitionOfDone.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        )}
        {open && showCompletion && brief && (
          <div className="mypath-completion">
            <p><b>{done ? "Completed ✓" : "Finish & validate"}</b></p>
            {brief.mustHaves.map((item) => (
              <label key={item} className="mypath-check">
                <input
                  type="checkbox"
                  checked={completion.checkedItems.includes(item)}
                  disabled={done}
                  onChange={() => toggleItem(item)}
                />
                <span>{item}</span>
              </label>
            ))}
            <label className="mypath-field">
              <span>Evidence link (GitHub repo or demo)</span>
              <input
                type="url"
                inputMode="url"
                placeholder="https://github.com/you/project"
                value={completion.evidenceUrl}
                disabled={done}
                onChange={(event) =>
                  onCompletionChange({ ...completion, evidenceUrl: event.target.value })
                }
              />
            </label>
            <label className="mypath-field">
              <span>Notes (what worked, what failed)</span>
              <textarea
                rows={2}
                value={completion.notes}
                disabled={done}
                onChange={(event) =>
                  onCompletionChange({ ...completion, notes: event.target.value })
                }
              />
            </label>
            <label className="mypath-check">
              <input
                type="checkbox"
                checked={completion.selfValidated}
                disabled={done}
                onChange={(event) =>
                  onCompletionChange({ ...completion, selfValidated: event.target.checked })
                }
              />
              <span>Self-validation: it runs end to end, and my README explains how and where it fails.</span>
            </label>
            {!done && (
              <div className="mypath-completion-actions">
                <button
                  type="button"
                  className="mypath-primary mypath-complete-btn"
                  disabled={!ready}
                  onClick={() =>
                    onCompletionChange({ ...completion, completedAt: new Date().toISOString() })
                  }
                >
                  <Check size={15} aria-hidden="true" />
                  {projectCompletionButtonLabel(brief.mustHaves, completion)}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SkillRow({
  skillId,
  hours,
  totalHours,
  partIndex = 1,
  partCount = 1,
  paceText,
  learningStyle,
  learner,
  state = "todo",
  wholeState = "todo",
  expanded,
  onToggleExpanded,
  onShowPartOne,
  incompletePrerequisites: missingPrerequisites = [],
  onChangeState,
  onTogglePart,
  onKnowPrerequisitesToo,
  onDoPrerequisitesFirst,
  onResourceOpened,
  showInterviewBrief = false,
  practiceChecked = [],
  onTogglePractice,
}: {
  skillId: string;
  hours: number;
  totalHours?: number;
  partIndex?: number;
  partCount?: number;
  paceText: string;
  learningStyle: LearningStyle;
  learner: { experienceBand: ExperienceBand; ratings: Record<string, SkillRating> };
  state?: SkillState;
  /** Whole-skill state; differs from state while only some parts are done. */
  wholeState?: SkillState;
  expanded?: boolean;
  onToggleExpanded?: () => void;
  onShowPartOne?: () => void;
  incompletePrerequisites?: Skill[];
  onChangeState?: (state: SkillState) => void;
  onTogglePart?: (done: boolean) => void;
  onKnowPrerequisitesToo?: () => void;
  onDoPrerequisitesFirst?: () => void;
  onResourceOpened?: () => void;
  showInterviewBrief?: boolean;
  practiceChecked?: string[];
  onTogglePractice?: (item: string) => void;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = expanded ?? localOpen;
  const setOpen = (value: boolean) => {
    // Controlled (week list): parent owns single-open accordion state.
    if (expanded === undefined) setLocalOpen(value);
    onToggleExpanded?.();
  };
  const continuation = isContinuationPart(partIndex, partCount);
  const skill = skillById.get(skillId);
  if (!skill) return <span>{skillId}</span>;
  const context: LearnerContext = {
    experienceBand: learner.experienceBand,
    rating: skill.ratingKey ? learner.ratings[skill.ratingKey] : undefined,
  };
  const resources = orderResources(skill.resources, learningStyle, context);
  const badge = state === "done" ? (partCount > 1 && wholeState !== "done" ? ` · ✓ Part ${partIndex} done` : " · ✓ Done") : state === "known" ? " · Known ✓" : "";
  return (
    <div className={`mypath-skill ${state}`}>
      <div className="mypath-skill-row">
        {!onChangeState && <span className="skill-check-spacer" aria-hidden="true" />}
        {onChangeState && (
          <button
            type="button"
            className={state === "todo" ? "today-check" : `today-check ${state}`}
            aria-pressed={state !== "todo"}
            aria-label={
              state === "todo"
                ? partCount > 1
                  ? `Mark ${skill.title} Part ${partIndex} of ${partCount} done`
                  : `Mark ${skill.title} done`
                : state === "known"
                  ? `Move ${skill.title} back to my path`
                  : partCount > 1
                    ? `Move ${skill.title} Part ${partIndex} back to my path`
                    : `Move ${skill.title} back to my path`
            }
            onClick={() =>
              state === "known"
                ? onChangeState("todo")
                : onTogglePart
                  ? onTogglePart(state === "todo")
                  : onChangeState(state === "todo" ? "done" : "todo")
            }
          >
            {state === "todo" ? <span className="empty-check" /> : <Check size={14} />}
          </button>
        )}
        <button
          type="button"
          className="mypath-skill-head"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span>
            <b>{skill.title}{badge}</b>
            <small>
              {phaseTitle.get(skill.phase) ?? skill.phase} · {hours}h
              {paceText ? ` · ${paceText}` : ""}
              {!open && state === "todo" && missingPrerequisites.length > 0 && (
                <>
                  {" · "}
                  <PrerequisiteBadge missing={missingPrerequisites} />
                </>
              )}
            </small>
          </span>
          <ChevronDown size={15} className={open ? "rotated" : ""} />
        </button>
      </div>
      {open && (
        <>
          {onChangeState && state === "todo" && (
            <PrerequisiteNote
              missing={missingPrerequisites}
              onDoFirst={() => onDoPrerequisitesFirst?.()}
              onKnowToo={() => onKnowPrerequisitesToo?.()}
            />
          )}
          {!continuation && showInterviewBrief && skill.interviewBrief && (
            <div className="mypath-brief interview-brief">
              <p><b>Interview prep — what they ask:</b> {skill.interviewBrief.asked}</p>
              <p><b>Example questions:</b></p>
              <ul>{skill.interviewBrief.exampleQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
              <p><b>Answer framework:</b></p>
              <ol>{skill.interviewBrief.answerFramework.map((step) => <li key={step}>{step}</li>)}</ol>
              <p><b>Must know:</b> {skill.interviewBrief.mustKnow.join(" · ")}</p>
              <p><b>Good to know:</b> {skill.interviewBrief.goodToKnow.join(" · ")}</p>
              <p><b>Common traps & follow-ups:</b></p>
              <ul>{skill.interviewBrief.traps.map((trap) => <li key={trap}>{trap}</li>)}</ul>
              <p><b>Practice checklist:</b></p>
              {skill.interviewBrief.practiceChecklist.map((item) => (
                <label key={item} className="mypath-check">
                  <input
                    type="checkbox"
                    checked={practiceChecked.includes(item)}
                    disabled={!onTogglePractice}
                    onChange={() => onTogglePractice?.(item)}
                  />
                  <span>{item}</span>
                </label>
              ))}
              <p><b>Self-check:</b> {skill.interviewBrief.selfValidation}</p>
            </div>
          )}
          {continuation ? (
            <div className="mypath-continuation">
              <p>
                Continue the same resource — Part {partIndex} of {partCount},{" "}
                {hours}h this week. Pick up where you left off in Part 1; no
                need to restart or re-pick.
              </p>
              {resources[0] && (
                <ResourceLink title={resources[0].title} url={resources[0].url} onClick={onResourceOpened} />
              )}
              {onShowPartOne && (
                <button type="button" className="today-know" onClick={onShowPartOne}>
                  See all options in Part 1
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="mypath-pickone">Pick one — all free.</p>
              <ul className="mypath-resources">
                {resources.map((resource, index) => (
                  <li key={resource.url}>
                    <ResourceLink title={resource.title} url={resource.url} onClick={onResourceOpened} />
                    <ResourceMeta
                      resource={resource}
                      options={{
                        recommended: index === 0,
                        levelLabel: levelLabel(resource, context),
                        speedTip: speedTipFor(resource, context),
                        includeHours: index === 0,
                      }}
                    />
                    {index === 0 &&
                      partialResourceGuidance(
                        resource.hours,
                        totalHours ?? hours,
                        resource.kind,
                      ) && (
                        <p className="resource-partial-note">
                          {partialResourceGuidance(
                            resource.hours,
                            totalHours ?? hours,
                            resource.kind,
                          )}
                        </p>
                      )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {onChangeState && (
            <div className="mypath-skill-actions">
              {state === "todo" && (
                <button
                  type="button"
                  className="today-know"
                  title={skill.title}
                  aria-label={`Skip — I know it: ${skill.title}`}
                  onClick={() => onChangeState("known")}
                >
                  {skipSkillLabel(skill.title)}
                </button>
              )}
              {state === "done" && wholeState !== "done" && (
                <>
                  <span>Part {partIndex} of {partCount} done — the other part{partCount > 2 ? "s" : ""} still count{partCount > 2 ? "" : "s"} as remaining.</span>
                  <button type="button" className="today-know" onClick={() => onTogglePart?.(false)}>
                    Move this part back
                  </button>
                </>
              )}
              {state === "done" && wholeState === "done" && (
                <>
                  <span>Done — resources stay here to revisit anytime.</span>
                  <button type="button" className="today-know" onClick={() => (partCount > 1 && onTogglePart ? onTogglePart(false) : onChangeState("todo"))}>
                    Move back to my path
                  </button>
                </>
              )}
              {state === "known" && (
                <>
                  <span>Skipped — you know this. Resources stay here to revisit anytime.</span>
                  <button type="button" className="today-know" onClick={() => onChangeState("todo")}>
                    Learn it anyway
                  </button>
                  <button type="button" className="today-know" onClick={() => onChangeState("done")}>
                    Mark done instead
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
