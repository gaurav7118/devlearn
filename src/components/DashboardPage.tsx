import { ArrowRight, ArrowUpRight, CalendarDays, Cloud, FolderKanban, Route, Sparkles } from "lucide-react";
import Stat from "./Stat";
import { Suspense, lazy } from "react";
const CustomPathToday = lazy(() => import("./CustomPathToday"));
import DailyQuoteCard from "./DailyQuoteCard";
import type { LearnerProfile, Project } from "../types";
import type { ViewerState } from "../lib/viewerState";
import { weeklyTargetLabel } from "../lib/weeklyTarget";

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

const HOW_IT_WORKS = [
  { title: "Answer 6 questions", text: "Experience, stack, goal, timeline and weekly time." },
  { title: "Get your personal route", text: "Skills you know are skipped; honest dates, no overwhelm." },
  { title: "Learn with free resources", text: "Video-first, level-aware, quality-checked. Nothing to buy." },
  { title: "Prove it with projects", text: "Build, check the definition of done, ship evidence." },
];

const EXAMPLES = [
  { who: "Fresher · student", route: "Python basics first, long courses at 1x, first AI project by month 3." },
  { who: "Backend dev · 5+ years", route: "APIs and databases skipped as known; straight to LLM apps and RAG." },
  { who: "Frontend dev · React", route: "TypeScript track: AI features in your stack, first shipped feature in ~3 months." },
];

export default function DashboardPage({ dailyQuote, refreshQuote, goal, projects, setPage, viewer, profile, onSignIn }: Props) {
  const activeProjects = projects.filter((project) => project.status !== "Completed").length;
  const completedProjects = projects.length - activeProjects;
  const weeklyTarget = weeklyTargetLabel(profile?.weeklyHours, goal);

  return (
    <>
      <DailyQuoteCard quote={dailyQuote.quote} author={dailyQuote.author} onRefresh={() => refreshQuote(true)} />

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
          <p className="guest-note">No account needed. Your plan is saved on this device; sign in later to sync.</p>

          <div className="guest-steps">
            {HOW_IT_WORKS.map((step, index) => (
              <div className="guest-step" key={step.title}>
                <span className="guest-step-num">{index + 1}</span>
                <b>{step.title}</b>
                <p>{step.text}</p>
              </div>
            ))}
          </div>

          <div className="guest-examples">
            <h2><Route size={16} /> Same goal, different routes</h2>
            {EXAMPLES.map((example) => (
              <div className="guest-example" key={example.who}>
                <b>{example.who}</b>
                <p>{example.route}</p>
              </div>
            ))}
          </div>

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
          {viewer.showLocalNotice && (
            <div className="local-notice" role="note">
              <Cloud size={15} />
              <span>Saved on this device · Sign in to sync across devices.</span>
              <button className="text-btn" onClick={onSignIn}>Sign in</button>
            </div>
          )}
          <Suspense fallback={<p className="page-loading" role="status">Loading your route…</p>}><CustomPathToday setPage={setPage} /></Suspense>
          {viewer.showStats && (
            <div className="stats-grid">
              <Stat
                icon={<FolderKanban />}
                label="Active projects"
                value={String(activeProjects)}
                sub={completedProjects ? `${completedProjects} completed and ready to showcase` : "Build proof of your skills"}
                color="orange"
              />
              {(
                <Stat
                  icon={<CalendarDays />}
                  label="Weekly target"
                  value={weeklyTarget}
                  sub={weeklyTarget === "Not set yet" ? "Set it in Weekly review" : "Flexible — no daily streak"}
                  color="green"
                />
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
