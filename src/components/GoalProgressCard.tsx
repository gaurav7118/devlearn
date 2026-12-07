import { Target } from "lucide-react";

type GoalProgressCardProps = {
  completedWeeks: number;
  weeksBehind: number;
  targetDate: string;
  projectedDate: string;
  formatDate: (value: string) => string;
};

export default function GoalProgressCard({
  completedWeeks,
  weeksBehind,
  targetDate,
  projectedDate,
  formatDate,
}: GoalProgressCardProps) {
  const status = weeksBehind === 0 ? "On track" : weeksBehind <= 2 ? "A little behind" : "Needs a reset";

  return (
    <section className="panel goal-progress-panel">
      <div className="panel-head">
        <div>
          <h3><Target size={17} /> Six-month goal tracker</h3>
          <p>Progress at your pace. Missed weeks move the forecast, not your sense of achievement.</p>
        </div>
        <span className={`goal-status ${weeksBehind === 0 ? "on-track" : weeksBehind <= 2 ? "watch" : "delayed"}`}>{status}</span>
      </div>
      <div className="goal-metrics">
        <div><small>Completed curriculum weeks</small><b>{completedWeeks} / 24</b></div>
        <div><small>Weeks behind original pace</small><b>{weeksBehind}</b></div>
        <div><small>Original target</small><b>{formatDate(targetDate)}</b></div>
        <div><small>Projected finish</small><b>{projectedDate}</b></div>
      </div>
      <div className="progress-track"><span style={{ width: (completedWeeks / 24 * 100) + "%" }} /></div>
      <p className="goal-helper">
        {weeksBehind === 0
          ? "Keep going at a sustainable pace. Your original six-month target is still within reach."
          : `Your forecast has moved by about ${weeksBehind} week${weeksBehind === 1 ? "" : "s"}. You can update your target date in Settings whenever life gets busy.`}
      </p>
    </section>
  );
}
