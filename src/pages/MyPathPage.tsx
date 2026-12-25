import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, Clock3,
  ExternalLink, Flag, FolderKanban, Gauge, Route, Sparkles,
} from "lucide-react";
import { SKILL_GRAPH } from "../data/skillGraph";
import { generatePath, type GeneratedPath } from "../lib/pathEngine";
import {
  RATING_KEYS,
  answersFromProfile,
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
  type RatingKey,
} from "../lib/learnerPathStorage";
import type { CurrentRole, ExperienceBand, LearnerProfile, LearningStyle, SkillRating } from "../types";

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
    setAnswers((current) => ({ ...current, ...patch }));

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
    if (!savedProfile) return;
    const profile = { ...savedProfile, updatedAt: new Date().toISOString() };
    const path = generatePath(profile, SKILL_GRAPH);
    if (saveProfileAndPath(profile, path)) {
      setSavedProfile(profile);
      setSavedPath(path);
      setNotice("Path regenerated from your saved answers.");
    }
  };

  if (mode === "saved" && savedProfile && savedPath) {
    return (
      <PathView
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
    <section className="mypath" aria-label="Build my custom path">
      <div className="eyebrow">CUSTOM PATH</div>
      <h1 className="mypath-title">Build my custom path</h1>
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
          <legend>Your stack today</legend>
          <p className="mypath-hint">Pick everything you use. None is fine too.</p>
          <div className="mypath-chips">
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
          <p className="mypath-hint">Honest ratings let us skip what you already know.</p>
          {RATING_KEYS.map((key) => (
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

  return (
    <section className="mypath" aria-label="Your custom path">
      <div className="eyebrow">{saved ? "MY PATH" : "YOUR CUSTOM PATH"}</div>
      <h1 className="mypath-title">{heading}</h1>
      <p className="mypath-sub">
        {goal?.title ?? path.goalId} · {path.depthPreference === "depth" ? "Deep understanding" : "Job-ready core"}
      </p>

      <div className="mypath-headline" role="list" aria-label="Path summary">
        <div role="listitem"><CalendarDays size={16} /><b>{path.totalWeeks} weeks</b><span>until {formatDate(path.estimatedEndDate)}</span></div>
        <div role="listitem"><Clock3 size={16} /><b>{path.weeklyHours} hrs/week</b><span>{path.totalHours} hours total</span></div>
        <div role="listitem"><Route size={16} /><b>{path.skillIds.length} skills</b><span>{phases.length} phases</span></div>
        <div role="listitem"><FolderKanban size={16} /><b>{path.projectIds.length} projects</b><span>proof of skill</span></div>
      </div>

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
      <div className="mypath-weeks">
        {path.weeks.map((week) => (
          <article className="mypath-week" key={week.weekIndex}>
            <header>
              <b>Week {week.weekIndex + 1}</b>
              <span>{formatDate(week.startDate)} · {week.hours}h</span>
            </header>
            <ul>
              {week.items.map((item) =>
                item.kind === "project" ? (
                  <li className="mypath-project" key={`p-${item.id}`}>
                    <FolderKanban size={14} />
                    <div>
                      <b>Project: {projectById.get(item.id)?.title ?? item.id}</b>
                      <span>{item.hours}h · {projectById.get(item.id)?.scope}</span>
                    </div>
                  </li>
                ) : (
                  <li key={`s-${item.id}`}>
                    <SkillRow skillId={item.id} hours={item.hours} />
                  </li>
                ),
              )}
            </ul>
          </article>
        ))}
      </div>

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

function SkillRow({ skillId, hours }: { skillId: string; hours: number }) {
  const [open, setOpen] = useState(false);
  const skill = skillById.get(skillId);
  if (!skill) return <span>{skillId}</span>;
  return (
    <div className="mypath-skill">
      <button
        type="button"
        className="mypath-skill-head"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span>
          <b>{skill.title}</b>
          <small>{phaseTitle.get(skill.phase) ?? skill.phase} · {hours}h</small>
        </span>
        <ChevronDown size={15} className={open ? "rotated" : ""} />
      </button>
      {open && (
        <ul className="mypath-resources">
          {skill.resources.map((resource) => (
            <li key={resource.url}>
              <a href={resource.url} target="_blank" rel="noreferrer">
                {resource.title} <ExternalLink size={12} />
              </a>
              <span>
                {resource.kind}
                {resource.hours ? ` · ~${resource.hours}h` : ""} · free
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
