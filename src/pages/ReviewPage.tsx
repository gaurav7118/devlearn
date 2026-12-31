import type { Dispatch, SetStateAction } from "react";
import PageIntro from "../components/PageIntro";
import { CalendarDays, Check } from "lucide-react";
import {
  WEEKLY_HOUR_OPTIONS,
  formatSessionMinutes,
  weeklySessionSplit,
  parseWeeklyGoal,
  weeklyGoalSelectValue,
  weeklyTargetHours,
} from "../lib/weeklyTarget";

interface ReviewPageProps {
  review: { wins: string; blockers: string; next: string };
  setReview: Dispatch<SetStateAction<{ wins: string; blockers: string; next: string }>>;
  goal: string;
  setGoal: Dispatch<SetStateAction<string>>;
  weeklyHours?: number;
  studyDays?: number[];
  /** Persist a new target to the learner profile (core sync) when one exists. */
  onWeeklyHoursChange?: (hours: number | null) => void;
  onSave: () => void;
}

export default function ReviewPage({ review, setReview, goal, setGoal, weeklyHours, studyDays, onWeeklyHoursChange, onSave }: ReviewPageProps) {
  // Single source of truth: profile weeklyHours wins; legacy goal is fallback.
  const targetHours = weeklyTargetHours(weeklyHours, goal);
  const commitment = targetHours
    ? `Aim for your planned ${targetHours} hours in a week when possible.`
    : "Aim for a realistic number of hours in a week when possible — set your weekly time goal below.";
  const sessions = weeklySessionSplit(targetHours, studyDays);
  const hasReviewText = Boolean(review.wins.trim() || review.blockers.trim() || review.next.trim());
  const changeGoal = (value: string) => {
    setGoal(value);
    onWeeklyHoursChange?.(parseWeeklyGoal(value));
  };
  return (
    <>
      <PageIntro eyebrow="REFLECT & IMPROVE" title="Weekly review" subtitle="A five-minute review helps you choose a realistic next step." />
      <div className="review-layout">
        <section className="panel review-form">
          <div className="review-field"><label htmlFor="review-wins">What did you accomplish this week?</label><textarea id="review-wins" value={review.wins} onChange={(e) => setReview({ ...review, wins: e.target.value })} placeholder="Topics learned, tasks completed, things shipped..." /></div>
          <div className="review-field"><label htmlFor="review-blockers">What blocked or slowed you down?</label><textarea id="review-blockers" value={review.blockers} onChange={(e) => setReview({ ...review, blockers: e.target.value })} placeholder="Confusing concepts, time constraints, technical blockers..." /></div>
          <div className="review-field"><label htmlFor="review-next">What is your one priority for next week?</label><textarea id="review-next" value={review.next} onChange={(e) => setReview({ ...review, next: e.target.value })} placeholder="Be specific and realistic..." /></div>
          <div className="review-save-row"><button className="primary-btn" onClick={onSave} disabled={!hasReviewText} aria-describedby={!hasReviewText ? "review-save-hint" : undefined}>Save weekly review <Check size={15} /></button>{!hasReviewText&&<span id="review-save-hint" className="review-save-hint">Write a line in any box to save.</span>}</div>
        </section>
        <aside className="panel review-side">
          <div className="review-icon"><CalendarDays size={20} /></div>
          <h3>Your weekly commitment</h3>
          <p>{commitment} {studyDays?.length ? "Sessions below use your chosen study days." : "Use the flexible sessions below and adjust around work and life."}</p>
          <div className="goal-setting">
            <label htmlFor="weekly-time-goal">Weekly time goal</label>
            <select id="weekly-time-goal" value={weeklyGoalSelectValue(weeklyHours, goal)} onChange={(e) => changeGoal(e.target.value)}>
              <option value="" disabled={weeklyHours !== undefined}>Not set yet</option>
              {WEEKLY_HOUR_OPTIONS.map((hours) => (
                <option key={hours} value={`${hours} hours`}>{hours} hours</option>
              ))}
              {targetHours !== null && !WEEKLY_HOUR_OPTIONS.includes(targetHours as typeof WEEKLY_HOUR_OPTIONS[number]) && (
                <option value={`${targetHours} hours`}>{targetHours} hours</option>
              )}
            </select>
          </div>
          <div className="time-split">
            <span>{targetHours ? `Session split for ${targetHours} hours/week` : "Set a weekly goal to see a session split"}</span>
            {sessions.map((session) => (
              <b key={session.label}>{session.label} · {formatSessionMinutes(session.minutes)}</b>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}
