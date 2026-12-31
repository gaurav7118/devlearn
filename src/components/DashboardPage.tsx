import { ArrowRight, ArrowUpRight, CalendarDays, FolderKanban, Sparkles } from "lucide-react";
import { Suspense, lazy } from "react";
const CustomPathToday = lazy(() => import("./CustomPathToday"));
import DailyQuoteCard from "./DailyQuoteCard";
const SamplePlanCard = lazy(() => import("./SamplePlanCard"));
const DifferenceDemo = lazy(() => import("./DifferenceDemo"));
import type { LearnerProfile, Project } from "../types";
import type { ViewerState } from "../lib/viewerState";
import { weeklyTargetLabel } from "../lib/weeklyTarget";
import { dashboardStatVisibility } from "../lib/dashboardStats";

type Props = {
  dailyQuote: { quote: string; author: string };
  refreshQuote: (force?: boolean) => void;
  goal: string;
  projects: Project[];
  setPage: (page: string) => void;
  viewer: ViewerState;
  profile: LearnerProfile | null;
  onSignIn: () => void;
};

export const HOW_IT_WORKS = [
  { title: "Answer 6 questions", text: "Goal, experience, stack, skill comfort, weekly time and depth." },
  { title: "Get your personal route", text: "Skills you know are skipped; honest dates, no overwhelm." },
  { title: "Learn with free resources", text: "Video-first, level-aware, quality-checked. Nothing to buy." },
  { title: "Prove it with projects", text: "Build, check the definition of done, ship evidence." },
];



export default function DashboardPage({ dailyQuote, refreshQuote, goal, projects, setPage, viewer, profile }: Props) {
  const activeProjects = projects.filter((project) => project.status !== "Completed").length;
  const completedProjects = projects.length - activeProjects;
  const weeklyTarget = weeklyTargetLabel(profile?.weeklyHours, goal);
  // Zero-value stats read as failure, not information: hide each stat
  // until it has something real to say (see lib/dashboardStats).
  const stats = dashboardStatVisibility({
    activeProjects,
    completedProjects,
    weeklyTargetSet: weeklyTarget !== "Not set yet",
  });

  return (
    <>
      {viewer.mode !== "guest" && (
        <DailyQuoteCard quote={dailyQuote.quote} author={dailyQuote.author} onRefresh={() => refreshQuote(true)} />
      )}

      {viewer.mode === "guest" ? (
        <section className="guest-landing" aria-label="About DevLearner">
          <div className="eyebrow">DEVLEARNER · PERSONAL ROADMAP ENGINE</div>
          <h1>Your route, not everyone&apos;s roadmap.</h1>
          <p className="guest-lede">
            Tell DevLearner where you are starting from and where you want to reach.
            It builds a week-by-week route around your experience, stack and weekly
            time — free resources only, honest time estimates, no “job-ready in 30 days”.
          </p>
          <button className="primary-btn guest-cta" onClick={() => setPage("mypath")}>
            Start — 6 questions <ArrowRight size={15} />
          </button>
          <p className="guest-note">Free · No sign-up needed. Your plan is saved on this device; sign in later to sync.</p>

          <Suspense fallback={<p className="page-loading" role="status">Loading the difference demo…</p>}><DifferenceDemo /></Suspense>

          <Suspense fallback={<p className="page-loading" role="status">Loading example route…</p>}><SamplePlanCard onBuildOwn={() => setPage("mypath")} /></Suspense>

          <div className="guest-steps">
            {HOW_IT_WORKS.map((step, index) => (
              <button
                type="button"
                className="guest-step guest-step-btn"
                key={step.title}
                onClick={() => setPage("mypath")}
              >
                <span className="guest-step-num">{index + 1}</span>
                <b>{step.title}</b>
                <p>{step.text}</p>
              </button>
            ))}
          </div>

          <DailyQuoteCard quote={dailyQuote.quote} author={dailyQuote.author} onRefresh={() => refreshQuote(true)} />

          <p className="guest-trust">
            <Sparkles size={14} /> Free resources only · honest timelines · skip what you already know · forgiving re-plans
          </p>
          <p className="guest-legal">
            <button className="text-btn" onClick={() => setPage("privacy")}>Privacy Policy</button>
            <span aria-hidden="true">·</span>
            <button className="text-btn" onClick={() => setPage("terms")}>Terms of Service</button>
          </p>
        </section>
      ) : (
        <>
          <div className="welcome-row">
            <div>
              <div className="eyebrow">YOUR WORKSPACE</div>
              <h1>Build your next level.</h1>
              <p>Your route, not everyone&apos;s roadmap — one focused step at a time.</p>
            </div>
            <button className="date-chip" onClick={() => setPage("mypath")}>
              <CalendarDays size={16} /> View roadmap <ArrowUpRight size={14} />
            </button>
          </div>
          {/* No "Saved on this device" strip here: the header sync
              indicator + "Sign in to sync" already carry that state
              and action (one owner per fact, density pass 31 Dec). */}
          <Suspense fallback={<p className="page-loading" role="status">Loading your route…</p>}><CustomPathToday setPage={setPage} /></Suspense>
          {viewer.showStats && !stats.hasAny && profile && (
            <p className="dashboard-next-step" role="note">
              Your route is ready — start with today&apos;s session above. Your
              stats will appear here as you make progress.
            </p>
          )}
          {viewer.showStats && stats.hasAny && (
            <div className="dashboard-strips">
              {stats.projectsTile && (
                <button
                  type="button"
                  className="dashboard-stat-strip"
                  aria-label={`${stats.projectsTile.label}: ${stats.projectsTile.value}. ${stats.projectsTile.sub}`}
                  onClick={() => {
                    try { sessionStorage.setItem("devlearn.scrollTo", "projects"); } catch { /* private mode */ }
                    setPage("mypath");
                  }}
                >
                  <FolderKanban size={16} aria-hidden="true" />
                  <span>
                    <b>{stats.projectsTile.label} · {stats.projectsTile.value}</b>
                    {" — "}{stats.projectsTile.sub}
                  </span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              )}
              {stats.showWeekly && (
                /* Weekly target lives in the sidebar goal row on
                   desktop (one owner per fact). The sidebar is hidden
                   on phones, so there it survives as this one-line
                   strip instead of the old full-width card. */
                <p className="weekly-target-strip">
                  <CalendarDays size={15} aria-hidden="true" />
                  <span>
                    <b>Weekly target {weeklyTarget}</b>
                    {" · Weekly streak — no daily guilt"}
                  </span>
                </p>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
