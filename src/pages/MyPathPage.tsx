import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, Clock3,
  ExternalLink, Flag, FolderKanban, Gauge, Route, Sparkles,
} from "lucide-react";
import { SKILL_GRAPH } from "../data/skillGraph";
import { generatePath, replanPath, type GeneratedPath } from "../lib/pathEngine";
import {
  dynamicTimeline,
  dynamicWeekDates,
  incompletePrerequisites,
  matchesSkillFilter,
  pathProgress,
  skillActionConfirmation,
  skillState,
  type SkillFilter,
} from "../lib/pathProgress";
import SkillActionConfirm from "../components/SkillActionConfirm";
import {
  RATING_KEYS,
  answersFromProfile,
  assumedRatingKeys,
  emptyProjectCompletion,
  isProjectReadyToComplete,
  isStudentAnswers,
  loadOpenedResources,
  loadProjectCompletions,
  loadSkillCompletions,
  markResourceOpened,
  saveSkillCompletions,
  setSkillState,
  relevantRatingKeys,
  reconcileAnswers,
  saveProjectCompletions,
  buildProfile,
  clearOnboardingAnswers,
  emptyAnswers,
  isOnboardingComplete,
  isStepComplete,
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
  speedTipFor,
  weekItemPresentation,
  type LearnerContext,
} from "../lib/pathPresentation";
import type { CurrentRole, ExperienceBand, LearnerProfile, LearningStyle, Skill, SkillRating } from "../types";

type Props = {
  signedIn: boolean;
  onSignIn: () => void;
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
  "go", "sql", "postgres", "aws", "docker", "kubernetes",
];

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

const STYLE_OPTIONS: { id: LearningStyle; label: string }[] = [
  { id: "projects", label: "Projects first" },
  { id: "videos", label: "Videos" },
  { id: "docs", label: "Docs & reading" },
  { id: "mixed", label: "Mixed" },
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

export default function MyPathPage({ signedIn, onSignIn, onPathSaved }: Props) {
  const [savedProfile, setSavedProfile] = useState<LearnerProfile | null>(() => loadSavedProfile());
  const [savedPath, setSavedPath] = useState<GeneratedPath | null>(() => loadSavedPath());
  const [mode, setMode] = useState<"onboarding" | "reveal" | "saved">(() =>
    loadSavedProfile() && loadSavedPath() ? "saved" : "onboarding",
  );
  const [answers, setAnswers] = useState<OnboardingAnswers>(() => loadOnboardingAnswers() ?? emptyAnswers());
  const [notice, setNotice] = useState("");
  const [showAssumedRatings, setShowAssumedRatings] = useState(false);

  useEffect(() => {
    if (mode === "onboarding") saveOnboardingAnswers(answers);
  }, [answers, mode]);

  const step = answers.step;
  const preview = useMemo(() => {
    if (mode !== "reveal" || !isOnboardingComplete(answers)) return null;
    try {
      const profile = buildProfile(answers, new Date().toISOString());
      return { profile, path: generatePath(profile, SKILL_GRAPH) };
    } catch {
      return null;
    }
  }, [mode, answers]);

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
    const ok = saveProfileAndPath(preview.profile, preview.path);
    if (!ok) {
      setNotice("Could not save on this device — browser storage may be full or blocked.");
      return;
    }
    clearOnboardingAnswers();
    setSavedProfile(preview.profile);
    setSavedPath(preview.path);
    setMode("saved");
    setNotice("");
    onPathSaved();
  };

  const adjustAnswers = () => {
    if (savedProfile) setAnswers(answersFromProfile(savedProfile));
    setMode("onboarding");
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
      Object.keys(loadSkillCompletions()),
      profile,
      SKILL_GRAPH,
      new Date().toISOString().slice(0, 10),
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
        saved
        notice={notice}
        signedIn={signedIn}
        onSignIn={onSignIn}
        onAdjust={adjustAnswers}
        onRegenerate={regenerate}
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
        notice={notice}
        signedIn={signedIn}
        onSignIn={onSignIn}
        onStart={startPath}
        onAdjust={() => {
          setMode("onboarding");
          update({ step: 0 });
        }}
        onBack={back}
      />
    );
  }

  const canContinue = isStepComplete(answers, step);

  return (
    <section className="mypath" aria-label="Build your roadmap">
      <div className="eyebrow">YOUR ROADMAP</div>
      <h1 className="mypath-title">Build your roadmap</h1>
      <p className="mypath-sub">
        Six quick questions, under two minutes. No account needed — see your plan first,
        sign in later only if you want it synced.
      </p>

      <div className="mypath-progress" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={step + 1} aria-label={`Question ${step + 1} of ${TOTAL_STEPS}`}>
        <span style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }} />
      </div>
      <p className="mypath-step-label">Question {step + 1} of {TOTAL_STEPS}</p>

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

      {step === 2 && (
        <fieldset className="mypath-question">
          <legend>{isStudentAnswers(answers) ? "Languages you've studied so far" : "Your stack today"}</legend>
          <p className="mypath-hint">
            {isStudentAnswers(answers)
              ? "Pick any languages from college or self-study. All optional — none yet is a perfectly good answer."
              : "Pick everything you use. None is fine too."}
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
                  {selected && <Check size={13} />} {item}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {step === 3 && (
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
            <legend>In how much time?</legend>
            <div className="mypath-chips">
              {[3, 6, 9, 12].map((months) => (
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
            <div className="mypath-chips">
              {[3, 5, 8, 12].map((hours) => (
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
                <b>Job-ready core</b>
                <span>The essential skills to be employable or ship at work, fastest. Depth topics stay available after.</span>
              </button>
              <button
                type="button"
                className={answers.depthPreference === "depth" ? "mypath-option selected" : "mypath-option"}
                aria-pressed={answers.depthPreference === "depth"}
                onClick={() => update({ depthPreference: "depth" })}
              >
                <b>Deep understanding</b>
                <span>The full path including maths, classical ML and theory. Honestly longer — we will show the real timeline.</span>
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
                  {option.label}
                </button>
              ))}
            </div>
            <p className="mypath-hint">All resources in your path are free.</p>
          </fieldset>
        </>
      )}

      <div className="mypath-actions">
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
  saved = false,
  notice,
  signedIn,
  onSignIn,
  onStart,
  onAdjust,
  onRegenerate,
  onBack,
}: {
  path: GeneratedPath;
  heading: string;
  learningStyle: LearningStyle;
  learner: { experienceBand: ExperienceBand; ratings: Record<string, SkillRating>; studyDays?: number[] };
  saved?: boolean;
  notice: string;
  signedIn: boolean;
  onSignIn: () => void;
  onStart?: () => void;
  onAdjust: () => void;
  onRegenerate?: () => void;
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
  const presentation = useMemo(() => weekItemPresentation(path), [path]);
  const [completions, setCompletions] = useState<ProjectCompletions>(() => loadProjectCompletions());
  const [skillCompletions, setSkillCompletions] = useState<SkillCompletions>(() =>
    loadSkillCompletions(),
  );
  const today = new Date().toISOString().slice(0, 10);
  const progress = pathProgress(path, skillCompletions, completions, SKILL_GRAPH, today);
  const timeline = dynamicTimeline(path, progress, today, learner.studyDays);
  const weekDates = useMemo(
    () => new Map(
      dynamicWeekDates(path, skillCompletions, completions, today, learner.studyDays)
        .map((item) => [item.weekIndex, item]),
    ),
    [path, skillCompletions, completions, today, learner.studyDays],
  );
  const completedProjects = progress.projectsDone;

  const [skillFilter, setSkillFilter] = useState<SkillFilter>("all");
  const [openedResources, setOpenedResources] = useState<string[]>(() => loadOpenedResources());
  const [pendingAction, setPendingAction] = useState<{
    skillId: string;
    target: "done" | "known";
  } | null>(null);
  const [expandedSkillId, setExpandedSkillId] = useState<string | null>(null);

  const applySkillStates = (entries: [string, SkillState][]) => {
    let next = skillCompletions;
    const now = new Date().toISOString();
    for (const [skillId, state] of entries) next = setSkillState(next, skillId, state, now);
    setSkillCompletions(next);
    saveSkillCompletions(next);
    setPendingAction(null);
  };

  const changeSkillState = (skillId: string, state: SkillState) =>
    applySkillStates([[skillId, state]]);

  /** Done/Known go through the soft guardrail; undo is always immediate. */
  const requestSkillState = (skillId: string, target: "done" | "known") => {
    const missing = incompletePrerequisites(path, skillCompletions, SKILL_GRAPH, skillId);
    const decision = skillActionConfirmation({
      target,
      openedResource: openedResources.includes(skillId),
      incompletePrerequisiteCount: missing.length,
    });
    if (decision.confirm) setPendingAction({ skillId, target });
    else changeSkillState(skillId, target);
  };

  const scrollToSkill = (skillId: string) => {
    setSkillFilter("all");
    setExpandedSkillId(skillId);
    requestAnimationFrame(() => {
      document
        .getElementById(`roadmap-skill-${skillId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const scrollToProject = (projectId: string) => {
    setSkillFilter("all");
    requestAnimationFrame(() => {
      document
        .getElementById(`roadmap-project-${projectId}`)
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
      <h1 className="mypath-title">{heading}</h1>
      <p className="mypath-sub">
        {goal?.title ?? path.goalId} · {path.depthPreference === "depth" ? "Deep understanding" : "Job-ready core"}
      </p>

      <div className="mypath-headline" role="list" aria-label="Path summary">
        <div role="listitem"><CalendarDays size={16} /><b>{saved && !progress.allDone ? `~${timeline.remainingWeeks} weeks left` : `${path.totalWeeks} weeks`}</b><span>{saved && !progress.allDone ? `finish ~${formatDate(timeline.projectedFinishDate)}${timeline.projectedFinishDate !== timeline.plannedFinishDate ? ` (planned ${formatDate(timeline.plannedFinishDate)})` : ""}` : `until ${formatDate(path.estimatedEndDate)}`}</span></div>
        <div role="listitem"><Clock3 size={16} /><b>{path.weeklyHours} hrs/week</b><span>{saved ? `${timeline.remainingHours}h left of ${progress.hoursTotal}h` : `${path.totalHours} hours total`}</span></div>
        <div role="listitem"><Route size={16} /><b>{progress.skillsTotal} skills</b><span>{saved ? `${progress.skillsDone} done${progress.skillsKnown > 0 ? ` · ${progress.skillsKnown} known` : ""} · ${progress.percent}% of path` : `${phases.length} phases`}</span></div>
        <div role="listitem"><FolderKanban size={16} /><b>{progress.projectsTotal} projects</b><span>{saved ? `${completedProjects} of ${progress.projectsTotal} complete` : "proof of skill"}</span></div>
      </div>

      {saved && !progress.allDone && timeline.pace !== "on-track" && (
        <p className="today-pace" role="status">
          {timeline.pace === "ahead"
            ? `You're ~${Math.abs(timeline.paceWeeks)} ${Math.abs(timeline.paceWeeks) === 1 ? "week" : "weeks"} ahead — remaining weeks below have pulled forward automatically.`
            : `Dates below have shifted with your pace — finish ~${formatDate(timeline.projectedFinishDate)}. No catching-up debt; re-plan from the dashboard anytime to repack the weeks.`}
        </p>
      )}

      {!path.fitsTimeline && (
        <div className="mypath-honest" role="note">
          <Gauge size={16} />
          <p>
            Honest check: at {path.weeklyHours} hrs/week this takes {path.totalWeeks} weeks
            (until {formatDate(path.estimatedEndDate)}). To hit your target date you would need
            about {path.requiredWeeklyHours} hrs/week — or keep this pace and let the date move.
            Nothing was silently compressed.
          </p>
        </div>
      )}
      {path.messages.length > 0 && (
        <ul className="mypath-messages">
          {path.messages.map((message) => (
            <li key={message}><Sparkles size={13} /> {message}</li>
          ))}
        </ul>
      )}
      {notice && <p className="mypath-notice" role="status">{notice}</p>}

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
      </div>
      {!signedIn && (
        <p className="mypath-signin">
          Your path is saved on this device and works fully offline.{" "}
          <button type="button" className="mypath-link" onClick={onSignIn}>
            Sign in to sync
          </button>{" "}
          when you want it on your other devices.
        </p>
      )}

      <h2 className="mypath-section">Phases</h2>
      <ol className="mypath-phases">
        {phases.map((phase, index) => (
          <li key={phase}><span>{index + 1}</span>{phaseTitle.get(phase) ?? phase}</li>
        ))}
      </ol>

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
        {path.weeks
          .map((week) => ({
            week,
            items: week.items.filter((item) =>
              item.kind === "project"
                ? skillFilter === "all" || skillFilter === "remaining"
                : matchesSkillFilter(skillState(path, skillCompletions, item.id), skillFilter),
            ),
          }))
          .filter(({ items }) => items.length > 0)
          .map(({ week, items }) => (
          <article className="mypath-week" key={week.weekIndex}>
            <header>
              <b>Week {week.weekIndex + 1}</b>
              <span>
                {saved
                  ? weekDates.get(week.weekIndex)?.resolved
                    ? "Done / known ✓"
                    : `from ${formatDate(weekDates.get(week.weekIndex)?.startDate ?? week.startDate)} · ${weekDates.get(week.weekIndex)?.remainingHours ?? week.hours}h left`
                  : `${formatDate(week.startDate)} · ${week.hours}h`}
              </span>
            </header>
            <ul>
              {items.map((item) => {
                const view = presentation.get(`${week.weekIndex}:${item.kind}:${item.id}`);
                if (view?.role === "continuation") {
                  const title =
                    item.kind === "project"
                      ? projectById.get(item.id)?.title ?? item.id
                      : skillById.get(item.id)?.title ?? item.id;
                  return (
                    <li key={`c-${item.kind}-${item.id}-${week.weekIndex}`}>
                      <button
                        type="button"
                        className="mypath-continuation"
                        onClick={() =>
                          item.kind === "project" ? scrollToProject(item.id) : scrollToSkill(item.id)
                        }
                      >
                        <span aria-hidden="true">↳</span>
                        <span>
                          {item.kind === "project" ? `Project: ${title}` : title}{" "}
                          {item.kind === "project"
                            ? `starts here (Part ${view.part} of ${view.total}) — brief & finish in Week ${view.mainWeekIndex + 1}`
                            : `continues here (Part ${view.part} of ${view.total}) — finish it in Week ${view.mainWeekIndex + 1}`}{" "}
                          · {item.hours}h this week
                        </span>
                      </button>
                    </li>
                  );
                }
                return item.kind === "project" ? (
                  <li key={`p-${item.id}-${week.weekIndex}`} id={`roadmap-project-${item.id}`}>
                    <ProjectCard
                      projectId={item.id}
                      hours={view?.totalHours ?? item.hours}
                      spanText={
                        view && view.total > 1
                          ? `spans Weeks ${view.firstWeekIndex + 1}–${view.lastWeekIndex + 1}`
                          : ""
                      }
                      showCompletion={saved}
                      completion={completions[item.id] ?? emptyProjectCompletion(item.id)}
                      onCompletionChange={updateCompletion}
                    />
                  </li>
                ) : (
                  <li key={`s-${item.id}-${week.weekIndex}`} id={`roadmap-skill-${item.id}`}>
                    <SkillRow
                      skillId={item.id}
                      hours={view?.totalHours ?? item.hours}
                      spanText={
                        view && view.total > 1
                          ? `spans Weeks ${view.firstWeekIndex + 1}–${view.lastWeekIndex + 1} · one entry, tick it here`
                          : ""
                      }
                      learningStyle={learningStyle}
                      learner={learner}
                      state={saved ? skillState(path, skillCompletions, item.id) : "todo"}
                      expanded={expandedSkillId === item.id ? true : undefined}
                      onToggleExpanded={(open) =>
                        setExpandedSkillId(open ? item.id : null)
                      }
                      pendingTarget={
                        pendingAction?.skillId === item.id ? pendingAction.target : null
                      }
                      incompletePrerequisites={
                        saved
                          ? incompletePrerequisites(path, skillCompletions, SKILL_GRAPH, item.id)
                          : []
                      }
                      onRequestState={
                        saved ? (target) => requestSkillState(item.id, target) : undefined
                      }
                      onChangeState={saved ? (state) => changeSkillState(item.id, state) : undefined}
                      onConfirmPending={() =>
                        pendingAction &&
                        applySkillStates([[item.id, pendingAction.target]])
                      }
                      onConfirmWithPrerequisitesKnown={() =>
                        pendingAction &&
                        applySkillStates([
                          ...incompletePrerequisites(
                            path, skillCompletions, SKILL_GRAPH, item.id,
                          ).map((skill): [string, SkillState] => [skill.id, "known"]),
                          [item.id, pendingAction.target],
                        ])
                      }
                      onDoPrerequisitesFirst={() => {
                        const first = incompletePrerequisites(
                          path, skillCompletions, SKILL_GRAPH, item.id,
                        )[0];
                        setPendingAction(null);
                        if (first) scrollToSkill(first.id);
                      }}
                      onCancelPending={() => setPendingAction(null)}
                      onResourceOpened={() => setOpenedResources(markResourceOpened(item.id))}
                    />
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>

      {saved && skillFilter !== "all" &&
        !path.skillIds.some((id) => matchesSkillFilter(skillState(path, skillCompletions, id), skillFilter)) && (
          <p className="mypath-notice" role="status">
            Nothing here yet — {skillFilter === "known"
              ? "use “I know this — skip” on a skill you already know."
              : skillFilter === "done"
                ? "mark a skill done and it will appear here."
                : "everything on this path is done or known."}
          </p>
        )}

      {path.skipped.length > 0 && (
        <>
          <h2 className="mypath-section">Skipped — you already know these</h2>
          <ul className="mypath-reasons">
            {path.skipped.map((item) => (
              <li key={item.skillId}>
                <Check size={14} />
                <span><b>{skillById.get(item.skillId)?.title ?? item.skillId}</b> — {item.reason}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {path.trimmed.length > 0 && (
        <>
          <h2 className="mypath-section">Deferred to keep your timeline</h2>
          <ul className="mypath-reasons">
            {path.trimmed.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <Clock3 size={14} />
                <span>
                  <b>
                    {item.kind === "project"
                      ? projectById.get(item.id)?.title ?? item.id
                      : skillById.get(item.id)?.title ?? item.id}
                  </b>{" "}
                  — {item.reason}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ProjectCard({
  projectId,
  hours,
  spanText,
  showCompletion,
  completion,
  onCompletionChange,
}: {
  projectId: string;
  hours: number;
  spanText: string;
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
            <span>{hours}h{spanText ? ` · ${spanText}` : ""} · {project.scope}</span>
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
              <button
                type="button"
                className="mypath-primary"
                disabled={!ready}
                onClick={() =>
                  onCompletionChange({ ...completion, completedAt: new Date().toISOString() })
                }
              >
                <Check size={15} /> Mark complete
              </button>
            )}
            {!done && !ready && (
              <p className="mypath-hint">Tick every must-have, add evidence, and self-validate to complete.</p>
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
  spanText,
  learningStyle,
  learner,
  state = "todo",
  expanded,
  onToggleExpanded,
  pendingTarget,
  incompletePrerequisites: missingPrerequisites = [],
  onRequestState,
  onChangeState,
  onConfirmPending,
  onConfirmWithPrerequisitesKnown,
  onDoPrerequisitesFirst,
  onCancelPending,
  onResourceOpened,
}: {
  skillId: string;
  hours: number;
  spanText: string;
  learningStyle: LearningStyle;
  learner: { experienceBand: ExperienceBand; ratings: Record<string, SkillRating> };
  state?: SkillState;
  expanded?: boolean;
  onToggleExpanded?: (open: boolean) => void;
  pendingTarget?: "done" | "known" | null;
  incompletePrerequisites?: Skill[];
  onRequestState?: (target: "done" | "known") => void;
  onChangeState?: (state: SkillState) => void;
  onConfirmPending?: () => void;
  onConfirmWithPrerequisitesKnown?: () => void;
  onDoPrerequisitesFirst?: () => void;
  onCancelPending?: () => void;
  onResourceOpened?: () => void;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const open = expanded ?? localOpen;
  const setOpen = (value: boolean) => {
    setLocalOpen(value);
    onToggleExpanded?.(value);
  };
  const skill = skillById.get(skillId);
  if (!skill) return <span>{skillId}</span>;
  const context: LearnerContext = {
    experienceBand: learner.experienceBand,
    rating: skill.ratingKey ? learner.ratings[skill.ratingKey] : undefined,
  };
  const resources = orderResources(skill.resources, learningStyle, context);
  const badge = state === "done" ? " · ✓ Done" : state === "known" ? " · Known ✓" : "";
  const request = (target: "done" | "known") =>
    onRequestState ? onRequestState(target) : onChangeState?.(target);
  return (
    <div className={`mypath-skill ${state}`}>
      <div className="mypath-skill-row">
        {onChangeState && (
          <button
            type="button"
            className={state === "todo" ? "today-check" : `today-check ${state}`}
            aria-pressed={state !== "todo"}
            aria-label={
              state === "todo"
                ? `Mark ${skill.title} done`
                : `Move ${skill.title} back to my path`
            }
            onClick={() =>
              state === "todo" ? request("done") : onChangeState("todo")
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
              {spanText ? ` · ${spanText}` : ""}
            </small>
          </span>
          <ChevronDown size={15} className={open ? "rotated" : ""} />
        </button>
      </div>
      {pendingTarget && onConfirmPending && onCancelPending && (
        <SkillActionConfirm
          skillTitle={skill.title}
          target={pendingTarget}
          incompletePrerequisites={missingPrerequisites}
          onConfirm={onConfirmPending}
          onConfirmWithPrerequisitesKnown={
            onConfirmWithPrerequisitesKnown ?? onConfirmPending
          }
          onDoPrerequisitesFirst={onDoPrerequisitesFirst ?? onCancelPending}
          onCancel={onCancelPending}
        />
      )}
      {open && (
        <>
          {onChangeState && !pendingTarget && (
            <div className="mypath-skill-actions">
              {state === "todo" && (
                <>
                  <button type="button" className="mypath-chip" onClick={() => request("done")}>
                    Mark done
                  </button>
                  <button type="button" className="mypath-chip" onClick={() => request("known")}>
                    I know this — skip
                  </button>
                </>
              )}
              {state === "done" && (
                <>
                  <span>Done — resources stay here to revisit anytime.</span>
                  <button type="button" className="mypath-chip" onClick={() => onChangeState("todo")}>
                    Move back to my path
                  </button>
                </>
              )}
              {state === "known" && (
                <>
                  <span>Skipped — you know this. Resources stay here to revisit anytime.</span>
                  <button type="button" className="mypath-chip" onClick={() => onChangeState("todo")}>
                    Learn it anyway
                  </button>
                  <button type="button" className="mypath-chip" onClick={() => request("done")}>
                    Mark done instead
                  </button>
                </>
              )}
            </div>
          )}
          <p className="mypath-pickone">Pick one — options, not a checklist. All free.</p>
          <ul className="mypath-resources">
            {resources.map((resource, index) => (
              <li key={resource.url}>
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={onResourceOpened}
                >
                  {resource.title} <ExternalLink size={12} />
                </a>
                <span>
                  {index === 0 ? "Recommended · " : ""}
                  {levelLabel(resource, context) ? `${levelLabel(resource, context)} · ` : ""}
                  {resource.kind}
                  {resource.publishedYear ? ` · ${resource.publishedYear}` : ""}
                  {speedTipFor(resource, context) ? ` · ${speedTipFor(resource, context)}` : ""}
                  {index === 0 && resource.hours ? ` · ~${resource.hours}h` : ""}
                  {resource.shared ? " · shared reference, continue where you left off" : ""} · free
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
