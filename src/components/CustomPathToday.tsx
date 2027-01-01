import { useEffect, useMemo, useState } from "react";
import { approxHours } from "../lib/formatHours";
import { goToPrerequisiteLabel, skipSkillLabel } from "../lib/clarityLabels";
import {
  ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, ExternalLink, Flame,
  FolderKanban, RefreshCw, Route, Sparkles,
} from "lucide-react";
import { SKILL_GRAPH } from "../data/skillGraph";
import { todayKey } from "../lib/date";
import { trackFunnelEventOnce } from "../lib/analytics";
import { interviewCountdownWeeks, replanPath, type GeneratedPath } from "../lib/pathEngine";
import {
  CORE_STATE_APPLIED_EVENT,
  loadProjectCompletions,
  loadSavedPath,
  loadSavedProfile,
  loadSkillCompletions,
  markResourceOpened,
  saveProfileAndPath,
  saveSkillCompletions,
  setSkillPartDone,
  setSkillState,
  type ProjectCompletions,
  type SkillCompletions,
} from "../lib/learnerPathStorage";
import {
  activityDates,
  dynamicTimeline,
  incompletePrerequisites,
  pathProgress,
  phaseProgress,
  resolvedSkillIds,
  scheduleStatus,
  skillUndoMessage,
  todayFocus,
  weeklyStreak,
} from "../lib/pathProgress";
import type { LearnerProfile } from "../types";
import { deriveGuidedSession, isFreshPlan } from "../lib/firstSession";
import { todayStatVisibility } from "../lib/dashboardStats";
import { buildCalendarIcs, CALENDAR_WEEKS, nextSession } from "../lib/returnLoop";
import MicroCheckCard from "./MicroCheckCard";
import ProofCardShare from "./ProofCardShare";
import { deriveProofCard } from "../lib/proofCard";
import StuckStep from "./StuckStep";
import { loadMicroCheckResults } from "../lib/microCheck";
import {
  PrerequisiteBadge,
  PrerequisiteNote,
  ResourceMeta,
  UndoToast,
  useUndoToast,
  type ToastAction,
} from "./SkillActionBits";

const projectById = new Map(SKILL_GRAPH.projects.map((project) => [project.id, project]));
const skillById = new Map(SKILL_GRAPH.skills.map((skill) => [skill.id, skill]));
const phaseTitle = new Map(SKILL_GRAPH.phases.map((phase) => [phase.id, phase.title]));

const formatDate = (iso: string): string => {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

/**
 * Dashboard home for the custom path (Phase 2b): today-only focus,
 * progress + forgiving weekly streak, and a gentle re-plan offer when
 * life got in the way. Legacy roadmap sections stay below this card —
 * the two tracks run side by side for now.
 */
export default function CustomPathToday({ setPage }: { setPage: (page: string) => void }) {
  const [profile, setProfile] = useState<LearnerProfile | null>(() => loadSavedProfile());
  const [path, setPath] = useState<GeneratedPath | null>(() => loadSavedPath());
  const [skillCompletions, setSkillCompletions] = useState<SkillCompletions>(() =>
    loadSkillCompletions(),
  );
  const [projectCompletions, setProjectCompletions] = useState<ProjectCompletions>(() => loadProjectCompletions());

  // Phase 2c: merged cloud/backup core state applied — reload local state.
  useEffect(() => {
    const reload = () => {
      setProfile(loadSavedProfile());
      setPath(loadSavedPath());
      setSkillCompletions(loadSkillCompletions());
      setProjectCompletions(loadProjectCompletions());
    };
    window.addEventListener(CORE_STATE_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CORE_STATE_APPLIED_EVENT, reload);
  }, []);
  const [replanPreview, setReplanPreview] = useState<GeneratedPath | null>(null);
  const [notice, setNotice] = useState("");
  const undoToast = useUndoToast<SkillCompletions>((previous) => {
    setSkillCompletions(previous);
    saveSkillCompletions(previous);
  });
  // Alternatives stay collapsed by default — Today shows one clear
  // recommendation; the full pick-one list is one quiet tap away.
  const [expandedOptions, setExpandedOptions] = useState<string | null>(null);
  const [sessionChecks, setSessionChecks] = useState<ReadonlySet<number>>(new Set());

  const today = todayKey();

  const derived = useMemo(() => {
    if (!profile || !path) return null;
    const progress = pathProgress(path, skillCompletions, projectCompletions, SKILL_GRAPH, today);
    return {
      progress,
      focus: todayFocus(path, skillCompletions, projectCompletions, SKILL_GRAPH, profile),
      schedule: scheduleStatus(path, progress, today),
      timeline: dynamicTimeline(path, progress, today, profile.studyDays),
      streak: weeklyStreak(activityDates(skillCompletions, projectCompletions), today),
    };
  }, [profile, path, skillCompletions, projectCompletions, today]);

  if (!profile || !path || !derived) {
    return (
      <section className="custom-path-banner" aria-label="Build your roadmap">
        <div className="custom-path-icon"><Route size={20} /></div>
        <div>
          <b>Build your roadmap</b>
          <span>
            Six quick questions. A plan built around your experience, stack, goal and
            weekly time — free resources only.
          </span>
        </div>
        <button className="custom-path-cta" onClick={() => setPage("mypath")}>
          Start <Sparkles size={14} />
        </button>
      </section>
    );
  }

  const { progress, focus, schedule, timeline, streak } = derived;
  const focusProject = focus.projectId ? projectById.get(focus.projectId) : undefined;
  const fresh = isFreshPlan(
    Object.keys(skillCompletions).length,
    Object.values(projectCompletions).filter((item) => item.completedAt).length,
  );
  const guided =
    fresh && focus.items[0]
      ? deriveGuidedSession({
          skill: focus.items[0].skill,
          resource: focus.items[0].resource,
          weeklyHours: path.weeklyHours,
          studyDays: profile.studyDays,
        })
      : null;
  // Zero stats (0%, 0 done, 0 projects, no streak) stay hidden until
  // the progress behind them exists; see lib/dashboardStats.
  const statVisibility = todayStatVisibility({
    percent: progress.percent,
    skillsDone: progress.skillsDone,
    skillsKnown: progress.skillsKnown,
    projectsDone: progress.projectsDone,
    hoursDone: progress.hoursDone,
    streak,
  });
  const proofCard = deriveProofCard({
    goalTitle: SKILL_GRAPH.goals.find((goal) => goal.id === path.goalId)?.title ?? path.goalId,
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
      .filter((id) => Boolean(projectCompletions[id]?.completedAt) || path.completedProjectIds.includes(id))
      .map((id) => projectById.get(id)?.title)
      .filter((title): title is string => Boolean(title)),
    percent: progress.percent,
    streak,
    finishDateLabel: progress.allDone ? null : formatDate(timeline.projectedFinishDate),
    allDone: progress.allDone,
  });
  const upcoming = nextSession(today, path.weeklyHours, profile.studyDays);
  // Phase-completion micro-check: the most recent finished phase that
  // has no check result yet gets a prompt here; every phase's check
  // also lives in the Roadmap phase list, so dismissing/ignoring this
  // never loses access and never blocks the next phase.
  const phases = phaseProgress(path, skillCompletions, SKILL_GRAPH);
  const microCheckResults = loadMicroCheckResults();
  const uncheckedCompletePhase = [...phases]
    .reverse()
    .find((phase) => phase.complete && !microCheckResults[phase.phaseId]);
  const uncheckedPhaseSkills = uncheckedCompletePhase
    ? [...path.completedSkillIds, ...path.skillIds]
        .map((id) => skillById.get(id))
        .filter((skill) => skill?.phase === uncheckedCompletePhase.phaseId)
    : [];
  const uncheckedNextPhaseTitle = uncheckedCompletePhase
    ? phases[phases.indexOf(uncheckedCompletePhase) + 1]?.title
    : undefined;
  const downloadCalendar = () => {
    const ics = buildCalendarIcs({
      todayIso: today,
      weeklyHours: path.weeklyHours,
      studyDays: profile.studyDays,
      focusTitle: focus.items[0]?.skill.title,
    });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "devlearner-sessions.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /**
   * Checkbox is the action: Done/Known apply immediately, no
   * confirmation. The undo toast restores the exact previous snapshot.
   * Prerequisite heads-up is shown upfront in the focus item instead.
   */
  const applySkillStates = (
    entries: [string, "done" | "known"][],
    toastMessage: string,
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
    undoToast.show(toastMessage, skillCompletions, toastOptions);
    setSkillCompletions(next);
    saveSkillCompletions(next);
  };

  const markSkill = (
    skillId: string,
    title: string,
    state: "done" | "known",
    part?: { partIndex: number; partCount: number },
  ) => {
    // Ticking despite incomplete prerequisites still marks the skill —
    // no block, no confirmation — but the undo toast becomes a warning
    // naming what it builds on, with a jump to the roadmap. "Done"
    // ticks only the next open part of a split skill; "known" is
    // whole-skill.
    const missing = incompletePrerequisites(path, skillCompletions, SKILL_GRAPH, skillId);
    const label =
      state === "done" && part && part.partCount > 1
        ? `${title} · Part ${part.partIndex} of ${part.partCount}`
        : title;
    const toastOptions = missing.length > 0
      ? {
          warning: true,
          action: { label: goToPrerequisiteLabel(missing.map((skill) => skill.title)), onClick: () => setPage("mypath") },
        }
      : undefined;
    if (state === "done" && part) {
      const next = setSkillPartDone(
        skillCompletions, skillId, part.partIndex, part.partCount, true,
        new Date().toISOString(),
      );
      if (!Object.values(skillCompletions).some((item) => item.state === "done")) {
        trackFunnelEventOnce("first_skill_completed");
      }
      undoToast.show(
        skillUndoMessage(label, state, missing.map((skill) => skill.title)),
        skillCompletions,
        toastOptions,
      );
      setSkillCompletions(next);
      saveSkillCompletions(next);
      return;
    }
    applySkillStates(
      [[skillId, state]],
      skillUndoMessage(label, state, missing.map((skill) => skill.title)),
      toastOptions,
    );
  };

  const previewReplan = () => {
    const completedSkillIds = resolvedSkillIds(path, skillCompletions);
    const completedProjectIds = Object.values(projectCompletions)
      .filter((item) => item.completedAt)
      .map((item) => item.projectId);
    setReplanPreview(
      replanPath(path, completedSkillIds, profile, SKILL_GRAPH, today, { completedProjectIds }),
    );
    setNotice("");
  };

  const applyReplan = () => {
    if (!replanPreview) return;
    const nextProfile = { ...profile, updatedAt: new Date().toISOString() };
    if (!saveProfileAndPath(nextProfile, replanPreview)) {
      setNotice("Could not save the new plan on this device — browser storage may be full or blocked.");
      return;
    }
    setProfile(nextProfile);
    setPath(replanPreview);
    setReplanPreview(null);
    setNotice("Plan reshuffled from today. Everything finished or known stays pinned.");
  };

  return (
    <section className="today-card" aria-label="Your roadmap today">
      <div className="today-head">
        <div>
          <span className="eyebrow">TODAY · ROADMAP</span>
          <h2>
            {progress.allDone
              ? "Path complete — nicely done"
              : `Week ${timeline.effectiveWeek} of ${progress.totalWeeks}`}
            {progress.currentPhaseId
              ? ` · ${phaseTitle.get(progress.currentPhaseId) ?? progress.currentPhaseId}`
              : ""}
          </h2>
          {!progress.allDone && progress.skillsLeftThisWeek > 0 && (
            <p className="today-week-gate">
              {progress.skillsLeftThisWeek} skill{progress.skillsLeftThisWeek === 1 ? "" : "s"} left this week
              {progress.bankedAhead > 0
                ? ` · ${progress.bankedAhead} skill${progress.bankedAhead === 1 ? "" : "s"} banked ahead`
                : ""}
            </p>
          )}
        </div>
        <div className="today-head-actions">
          <ProofCardShare card={proofCard} buttonClassName="text-btn share-quiet-btn" />
          <button className="text-btn" onClick={() => setPage("mypath")}>
            Full roadmap <ArrowUpRight size={14} />
          </button>
        </div>
      </div>

      {profile.interview && path.goalId === "ai-interview-prep" && !progress.allDone && (
        <p className="today-pace" role="status">
          Interview countdown: ~{interviewCountdownWeeks(profile, today) ?? profile.interview.weeksUntilInterview}{" "}
          weeks to your {profile.interview.targetRole.replace(/-/g, " ")} interviews (
          {profile.interview.companyType.replace(/-/g, " ")}).
        </p>
      )}
      {statVisibility.showProgress && (
        <div className="today-progress" aria-label="Path progress">
          <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percent} aria-label={`${progress.percent}% of path complete`}>
            <span style={{ width: `${progress.percent}%` }} />
          </div>
          <b>{progress.percent}%</b>
        </div>
      )}
      {statVisibility.hasAny ? (
        <div className="today-stats">
          {statVisibility.showSkills && (
            <span><Check size={13} /> {progress.skillsDone} done{progress.skillsKnown > 0 ? ` · ${progress.skillsKnown} known` : ""} / {progress.skillsTotal} skills</span>
          )}
          {statVisibility.showProjects && (
            <span><FolderKanban size={13} /> {progress.projectsDone}/{progress.projectsTotal} projects</span>
          )}
          {statVisibility.showHours && (
            <span><Clock3 size={13} /> {progress.hoursDone}h of {approxHours(progress.hoursTotal)}</span>
          )}
          {statVisibility.showStreak && (
            <span><Flame size={13} /> {streak}-week streak</span>
          )}
          <span>
            <CalendarDays size={13} />{" "}
            {progress.allDone
              ? "Finished"
              : `${approxHours(timeline.remainingHours)} left · ~${timeline.remainingWeeks} ${timeline.remainingWeeks === 1 ? "week" : "weeks"} · finish ~${formatDate(timeline.projectedFinishDate)}`}
          </span>
        </div>
      ) : (
        !progress.allDone && (
          <p className="today-next-step" role="note">
            Your route is ready — today&apos;s first session below is the whole
            job. Your stats will appear here once you finish something.
          </p>
        )
      )}
      {!progress.allDone && timeline.pace !== "on-track" && (
        <p className="today-pace" role="status">
          {timeline.pace === "ahead"
            ? `You're ~${Math.abs(timeline.paceWeeks)} ${Math.abs(timeline.paceWeeks) === 1 ? "week" : "weeks"} ahead — finish moved from ${formatDate(timeline.plannedFinishDate)} to ${formatDate(timeline.projectedFinishDate)}. Skipping what you know works.`
            : `At your current pace finish is ~${formatDate(timeline.projectedFinishDate)} (planned ${formatDate(timeline.plannedFinishDate)}). The date moves with you — no catching-up debt.`}
        </p>
      )}

      {progress.allDone ? (
        <p className="today-done">
          Every skill and project on this roadmap is complete. Adjust your answers in
          Roadmap whenever you are ready for the next route.
        </p>
      ) : (
        <>
          {guided && (
            <div className="guided-session" aria-label="Your first session">
              <span className="eyebrow">YOUR FIRST SESSION · ~{guided.minutes} MIN</span>
              <h4>Start with {guided.skillTitle}</h4>
              <p>
                One sitting, one clear finish — not the whole skill.{" "}
                {guided.resourceUrl && (
                  <a href={guided.resourceUrl} target="_blank" rel="noreferrer" onClick={() => markResourceOpened(guided.skillId)}>
                    {guided.resourceTitle} <ExternalLink size={12} />
                  </a>
                )}
              </p>
              <ol className="guided-checklist">
                {guided.checklist.map((item, index) => (
                  <li key={item}>
                    <label>
                      <input
                        type="checkbox"
                        checked={sessionChecks.has(index)}
                        onChange={() =>
                          setSessionChecks((current) => {
                            const next = new Set(current);
                            if (next.has(index)) next.delete(index);
                            else next.add(index);
                            return next;
                          })
                        }
                      />
                      <span>{item}</span>
                    </label>
                  </li>
                ))}
              </ol>
              <p><b>Tiny build:</b> {guided.task}</p>
              <p><b>Done when:</b> {guided.doneWhen.join(" · ")}</p>
              <p className="guided-note">
                Finished the session but not the whole skill? That is progress — leave the
                skill unticked and pick up next time. Tick it below only when the skill itself feels done.
              </p>
            </div>
          )}
          {!guided && (
          <div className="next-session" aria-label="Next session">
            <CalendarDays size={15} />
            <p>
              <b>Next session:</b> {upcoming.isToday ? "today" : upcoming.dayName}{" "}
              ({formatDate(upcoming.date)}) · ~{upcoming.minutes} min
              {focus.items[0] ? <> · {focus.items[0].skill.title}</> : null}
              {upcoming.usingDefaultDays ? " · Mon/Wed/Fri default — set your days via Adjust answers" : ""}
            </p>
            <button type="button" className="mypath-secondary" onClick={downloadCalendar}>
              Add {CALENDAR_WEEKS} weeks to calendar (.ics)
            </button>
          </div>
          )}
          <p className="today-focus-label">
            {focus.items.length > 0
              ? focus.focusHours > path.weeklyHours
                ? `Your focus now — ${focus.items[0].skill.title} is ${focus.focusHours}h total (about ${Math.ceil(focus.focusHours / path.weeklyHours)} weeks at your pace); aim for ${path.weeklyHours}h this week:`
                : `Your focus now — about ${focus.focusHours}h at your ${path.weeklyHours}h/week pace:`
              : "Skills done — your project is the focus now:"}
          </p>
          <ul className="today-focus">
            {focus.items.map((item) => (
              <li key={item.skill.id}>
                <button
                  type="button"
                  className="today-check"
                  aria-label={
                    item.partCount > 1
                      ? `Mark ${item.skill.title} Part ${item.partIndex} of ${item.partCount} done`
                      : `Mark ${item.skill.title} done`
                  }
                  onClick={() =>
                    markSkill(item.skill.id, item.skill.title, "done", {
                      partIndex: item.partIndex,
                      partCount: item.partCount,
                    })
                  }
                >
                  <span className="empty-check" />
                </button>
                <div>
                  <b>{item.skill.title}</b>
                  <small>
                    {phaseTitle.get(item.skill.phase) ?? item.skill.phase} · {item.hours}h
                    {item.partCount > 1 ? ` · Part ${item.partIndex} of ${item.partCount}` : ""}
                    {(() => {
                      const missing = incompletePrerequisites(
                        path, skillCompletions, SKILL_GRAPH, item.skill.id,
                      );
                      return missing.length > 0 ? (
                        <>
                          {" · "}
                          <PrerequisiteBadge missing={missing} />
                        </>
                      ) : null;
                    })()}
                  </small>
                  {item.resource && (
                    <>
                      <a className="resource-link" href={item.resource.url} target="_blank" rel="noreferrer" onClick={() => markResourceOpened(item.skill.id)}>
                        {item.resource.title} <ExternalLink size={12} />
                      </a>
                      <ResourceMeta
                        resource={item.resource}
                        options={{
                          recommended: true,
                          levelLabel: item.resourceLevelLabel,
                          speedTip: item.speedTip,
                          includeHours: true,
                        }}
                      />
                    </>
                  )}
                  <PrerequisiteNote
                    missing={incompletePrerequisites(
                      path, skillCompletions, SKILL_GRAPH, item.skill.id,
                    )}
                    onDoFirst={() => setPage("mypath")}
                    onKnowToo={() =>
                      applySkillStates(
                        incompletePrerequisites(
                          path, skillCompletions, SKILL_GRAPH, item.skill.id,
                        ).map((skill): [string, "known"] => [skill.id, "known"]),
                        "Prerequisites marked as known",
                      )
                    }
                  />
                  <div className="today-skill-actions">
                    {item.alternatives.length > 0 && (
                      <button
                        type="button"
                        className="today-more-options"
                        aria-label={`More (${item.alternatives.length}) options for ${item.skill.title}`}
                        aria-expanded={expandedOptions === item.skill.id}
                        aria-controls={`today-options-${item.skill.id}`}
                        onClick={() => setExpandedOptions((current) => current === item.skill.id ? null : item.skill.id)}
                      >
                        More ({item.alternatives.length})
                        <ChevronDown
                          size={13}
                          className={expandedOptions === item.skill.id ? "rotated" : ""}
                        />
                      </button>
                    )}
                    <StuckStep skill={item.skill} resource={item.resource} />
                  </div>
                  {item.alternatives.length > 0 && expandedOptions === item.skill.id && (
                    <div id={`today-options-${item.skill.id}`}>
                      <p className="mypath-pickone">
                        Pick one — options, not a checklist. All free.
                      </p>
                      <ul className="mypath-resources today-alternatives">
                        {item.alternatives.map(({ resource, levelLabel, speedTip }) => (
                          <li key={resource.url}>
                            <a
                              className="resource-link"
                              href={resource.url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={() => markResourceOpened(item.skill.id)}
                            >
                              {resource.title} <ExternalLink size={12} />
                            </a>
                            <ResourceMeta resource={resource} options={{ levelLabel, speedTip }} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <button
                    type="button"
                    className="today-know today-skip-skill"
                    title={item.skill.title}
                    aria-label={`Skip ${item.skill.title} — I already know it`}
                    onClick={() => markSkill(item.skill.id, item.skill.title, "known")}
                  >
                    {skipSkillLabel(item.skill.title)}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {focusProject && (
            <p className="today-project">
              <FolderKanban size={14} />
              <span>
                {focus.projectStarted ? "Project in progress: " : "Project coming up: "}
                <b>{focusProject.title}</b> — {focusProject.scope}{" "}
                <button
                  type="button"
                  className="mypath-link"
                  onClick={() => {
                    try { sessionStorage.setItem("devlearn.scrollTo", "projects"); } catch { /* private mode */ }
                    setPage("mypath");
                  }}
                >
                  Open brief
                </button>
              </span>
            </p>
          )}
        </>
      )}

      {uncheckedCompletePhase && (
        <div className="today-micro-check">
          <p>
            <b>Phase complete: {uncheckedCompletePhase.title}.</b> Before the
            next phase, a five-minute explain-it-back check — optional, and
            it never holds your route back.
          </p>
          <MicroCheckCard
            phaseId={uncheckedCompletePhase.phaseId}
            phaseTitle={uncheckedCompletePhase.title}
            phaseSkills={uncheckedPhaseSkills.filter(
              (skill): skill is NonNullable<typeof skill> => Boolean(skill),
            )}
            nextPhaseTitle={uncheckedNextPhaseTitle}
          />
        </div>
      )}

      {schedule.behind && !replanPreview && (
        <div className="today-replan" role="note">
          <RefreshCw size={15} />
          <p>
            Life happens — you are about {schedule.weeksBehind}{" "}
            {schedule.weeksBehind === 1 ? "week" : "weeks"} behind the original dates,
            and that is fine. Want the remaining plan reshuffled from today at{" "}
            {path.weeklyHours} hrs/week? Finished and known work stays pinned.
          </p>
          <button type="button" className="mypath-secondary" onClick={previewReplan}>
            Preview re-plan
          </button>
        </div>
      )}

      {replanPreview && (
        <div className="today-replan preview" role="note" aria-label="Re-plan preview">
          <RefreshCw size={15} />
          <div>
            <p>
              <b>New plan from today:</b> {replanPreview.totalWeeks} weeks at{" "}
              {replanPreview.weeklyHours} hrs/week, finishing ~
              {formatDate(replanPreview.estimatedEndDate)} (was ~
              {formatDate(timeline.plannedFinishDate)}). {replanPreview.skillIds.length} skills
              and {replanPreview.projectIds.length} projects remain;{" "}
              {replanPreview.completedSkillIds.length} finished/known skill
              {replanPreview.completedSkillIds.length === 1 ? "" : "s"} pinned.
            </p>
            <div className="mypath-actions">
              <button type="button" className="mypath-primary" onClick={applyReplan}>
                <Check size={15} /> Use this plan
              </button>
              <button
                type="button"
                className="mypath-secondary"
                onClick={() => setReplanPreview(null)}
              >
                Keep current plan
              </button>
            </div>
          </div>
        </div>
      )}
      {notice && <p className="mypath-notice" role="status">{notice}</p>}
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
    </section>
  );
}
