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
  const hasStarted = Boolean(targetDate);
  const status = weeksBehind === 0 ? "On track" : weeksBehind <= 2 ? "A little behind" : "Needs a reset";

  return (
    <section className="panel goal-progress-panel">
      <div className="panel-head">
        <div>
          <h3><Target size={17} /> 24-week learning schedule</h3>
          <p>Start when you're ready. Your estimated finish is calculated from your chosen start date.</p>
        </div>
        {hasStarted && <span className={`goal-status ${weeksBehind === 0 ? "on-track" : weeksBehind <= 2 ? "watch" : "delayed"}`}>{status}</span>}
      </div>
      {hasStarted ? <>
        <div className="goal-metrics">
          <div><small>Completed curriculum weeks</small><b>{completedWeeks} / 24</b></div>
          <div><small>Weeks behind planned pace</small><b>{weeksBehind}</b></div>
          <div><small>Estimated end date</small><b>{formatDate(targetDate)}</b></div>
          <div><small>Projected finish</small><b>{projectedDate}</b></div>
        </div>
        <div className="progress-track"><span style={{ width: (completedWeeks / 24 * 100) + "%" }} /></div>
        <p className="goal-helper">
          {weeksBehind === 0
            ? "Keep going at a sustainable pace. Your original 24-week estimate is still the baseline."
            : `Your forecast has moved by about ${weeksBehind} week${weeksBehind === 1 ? "" : "s"}. You can change your start date in Settings if your schedule has shifted.`}
        </p>
      </> : <p className="goal-helper">Not started yet. Set your start date in Settings when you're ready, and DevLearn will calculate the estimated end date.</p>}
    </section>
  );
}
