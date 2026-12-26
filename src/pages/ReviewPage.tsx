import type { Dispatch, SetStateAction } from "react";
import PageIntro from "../components/PageIntro";
import { CalendarDays, Check } from "lucide-react";

interface ReviewPageProps {
  review: { wins: string; blockers: string; next: string };
  setReview: Dispatch<SetStateAction<{ wins: string; blockers: string; next: string }>>;
  goal: string;
  setGoal: Dispatch<SetStateAction<string>>;
  weeklyHours?: number;
  onSave: () => void;
}

export default function ReviewPage({ review, setReview, goal, setGoal, weeklyHours, onSave }: ReviewPageProps) {
  const commitment = weeklyHours ? `Aim for your planned ${weeklyHours} hours in a week when possible.` : goal ? `Aim for your ${goal} goal in a week when possible.` : "Aim for a realistic number of hours in a week when possible — set your weekly time goal below.";
  return <><PageIntro eyebrow="REFLECT & IMPROVE" title="Weekly review" subtitle="A five-minute review helps you choose a realistic next step — no fixed study days required."/><div className="review-layout"><section className="panel review-form"><div className="review-field"><label>What did you accomplish this week?</label><textarea value={review.wins} onChange={e=>setReview({...review,wins:e.target.value})} placeholder="Topics learned, tasks completed, things shipped..."/></div><div className="review-field"><label>What blocked or slowed you down?</label><textarea value={review.blockers} onChange={e=>setReview({...review,blockers:e.target.value})} placeholder="Confusing concepts, time constraints, technical blockers..."/></div><div className="review-field"><label>What is your one priority for next week?</label><textarea value={review.next} onChange={e=>setReview({...review,next:e.target.value})} placeholder="Be specific and realistic..."/></div><button className="primary-btn" onClick={onSave}>Save weekly review <Check size={15}/></button></section><aside className="panel review-side"><div className="review-icon"><CalendarDays size={20}/></div><h3>Your weekly commitment</h3><p>{commitment} You do not need to study every day; use two or three flexible sessions and adjust around work and life.</p><div className="goal-setting"><label>Weekly time goal</label><select value={goal} onChange={e=>setGoal(e.target.value)}><option value="">Not set yet</option>{["2 hours","3 hours","4 hours","5 hours","6 hours"].map(x=><option key={x}>{x}</option>)}</select></div><div className="time-split"><span>Flexible session idea (choose any days)</span><b>Session 1 · 45–60m learn the concept</b><b>Session 2 · 60–90m implement the core task</b><b>Session 3 · 60–90m test, improve and document</b><b>Optional · 15–20m weekly reflection</b></div></aside></div></>;
}
