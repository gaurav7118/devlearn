import { useMemo, useState } from "react";
import { CalendarClock, Check, Route, SkipForward, Zap } from "lucide-react";
import { SKILL_GRAPH } from "../data/skillGraph";
import { buildSamplePlan } from "../lib/samplePlan";
import { approxHours } from "../lib/formatHours";

/**
 * Landing difference demo (Week 1): the 30-second before/after.
 * Numbers come from the real engine's example route (backend
 * developer, 5 hrs/week) — never hand-written — so the demo cannot
 * drift from what onboarding actually produces. The missed-week
 * toggle shows the forgiving re-plan: the finish date moves, no
 * catching-up debt is added.
 */

type DemoView = "generic" | "route";

const GENERIC_BOXES = 120;

const formatDate = (iso: string): string => {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const addDaysIso = (iso: string, days: number): string => {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

export default function DifferenceDemo({ hideReliability = false }: { hideReliability?: boolean } = {}) {
  const [view, setView] = useState<DemoView>("route");
  const [missedWeek, setMissedWeek] = useState(false);
  const sample = useMemo(
    () => buildSamplePlan(SKILL_GRAPH, new Date().toISOString()),
    [],
  );
  const { path } = sample;
  const finishDate = missedWeek
    ? addDaysIso(path.estimatedEndDate, 7)
    : path.estimatedEndDate;

  return (
    <section className="difference-demo" aria-label="How DevLearner differs from a generic roadmap">
      <div className="difference-demo-head">
        <span className="eyebrow"><Route size={13} /> SEE THE DIFFERENCE</span>
        <h2>Same goal. Two very different maps.</h2>
        <div className="difference-toggle" role="group" aria-label="Compare generic roadmap with your route">
          <button
            type="button"
            aria-pressed={view === "generic"}
            className={view === "generic" ? "selected" : undefined}
            onClick={() => setView("generic")}
          >
            Generic roadmap
          </button>
          <button
            type="button"
            aria-pressed={view === "route"}
            className={view === "route" ? "selected" : undefined}
            onClick={() => setView("route")}
          >
            Your route
          </button>
        </div>
      </div>

      {view === "generic" ? (
        <div className="difference-panel">
          <p className="difference-title">
            Generic roadmap: {GENERIC_BOXES} boxes, same for everyone
          </p>
          <div className="difference-boxes" aria-hidden="true">
            {Array.from({ length: GENERIC_BOXES }, (_, index) => (
              <span key={index} />
            ))}
          </div>
          <p className="difference-note">
            No idea what you already know, how many hours your week has, or
            when you would finish. Deciding what to skip is left to you.
          </p>
        </div>
      ) : (
        <div className="difference-panel">
          <p className="difference-title">
            Your route: {path.skillIds.length} skills, {path.skipped.length} skipped
            as known, {sample.profile.weeklyHours} hrs/week
          </p>
          <ul className="difference-stats">
            <li><Check size={14} /> {path.totalWeeks} weeks · {approxHours(path.totalHours)} total</li>
            <li><SkipForward size={14} /> {path.skipped.length} skills skipped — already known</li>
            <li>
              <CalendarClock size={14} /> Finish ~{formatDate(finishDate)}
              {missedWeek ? " (moved one week — no catching-up debt)" : ""}
            </li>
          </ul>
          <button
            type="button"
            className="difference-missed"
            aria-pressed={missedWeek}
            onClick={() => setMissedWeek((current) => !current)}
          >
            {missedWeek ? "Undo: I didn't miss a week" : "What if I miss a week?"}
          </button>
          {missedWeek && (
            <p className="difference-note" role="status">
              Life happens. The remaining weeks reshuffle from today and the
              finish date moves with you — finished and known work stays pinned.
            </p>
          )}
        </div>
      )}

      {!hideReliability && <p className="difference-reliability">
        <Zap size={14} /> A route that knows where you're starting from —
        ready in seconds, re-plans when life happens.
      </p>}
    </section>
  );
}
