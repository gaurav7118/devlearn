import type { Dispatch, SetStateAction } from "react";
import type { Session } from "@supabase/supabase-js";
import type { GoalPlan } from "../types";
import PageIntro from "../components/PageIntro";
import { Cloud, Download, LogOut, Target } from "lucide-react";
import { createGoalPlan, formatDate } from "../lib/date";

interface SettingsPageProps {
  session: Session | null;
  syncStatus: string;
  syncMessage: string;
  signOut: () => void;
  signInWithGoogle: () => void;
  goalPlan: GoalPlan;
  setGoalPlan: Dispatch<SetStateAction<GoalPlan>>;
  completedWeeks: number;
  weeksBehind: number;
  projectedDate: string;
  exportData: () => void;
}

export default function SettingsPage(props: SettingsPageProps) {
  const { session, syncStatus, syncMessage, signOut, signInWithGoogle, goalPlan, setGoalPlan, completedWeeks, weeksBehind, projectedDate, exportData } = props;
  return <>
    <PageIntro eyebrow="PREFERENCES & DATA" title="Settings" subtitle="Manage your account, learning schedule, cloud sync and local backup."/>
    <div className="settings-grid">
      <section className="panel settings-card">
        <div className="settings-symbol"><Target size={20}/></div><h3>Learning profile</h3><p>Senior Software Engineer → AI Engineering</p>
        <div className="setting-row"><span>Experience</span><b>7 years</b></div>
        <div className="setting-row"><span>Current stack</span><b>React · Node · TypeScript</b></div>
        <div className="setting-row"><span>Python level</span><b>Basic</b></div>
        <div className="setting-row"><span>Target</span><b>Product-based companies</b></div>
      </section>
      <section className="panel settings-card">
        <div className="settings-symbol"><Cloud size={20}/></div><h3>Cloud sync</h3>
        <p>{session ? "Signed in as "+(session.user.email||"your Google account") : "Sign in with Google to sync progress across your laptop and iPhone."}</p>
        {session ? <>
          <div className={"sync-detail "+syncStatus}>{syncStatus==="synced"?"Your progress is backed up in the cloud.":syncStatus==="syncing"?"Sync in progress…":syncStatus==="offline"?"Offline — changes remain saved on this device.":syncStatus==="error"?"Sync needs attention.":"Using local storage."}</div>
          <button className="secondary-btn" onClick={signOut}><LogOut size={15}/> Sign out</button>
        </> : <button className="primary-btn" onClick={signInWithGoogle}><Cloud size={16}/> Sign in with Google</button>}
        <div className="setting-note">{syncMessage||"Your browser keeps a local copy. Cloud sync adds a private backup tied to your account."}</div>
      </section>
      <section className="panel settings-card">
        <div className="settings-symbol"><Target size={20}/></div><h3>Learning schedule</h3>
        <p>Choose when you actually begin. DevLearn calculates the estimated finish date from the 24-week curriculum. You can change or clear the start date at any time; completed tasks are kept.</p>
        <div className="goal-date-fields">
          <label>Start date
            <input type="date" value={goalPlan.startDate} onChange={event=>setGoalPlan(createGoalPlan(event.target.value))}/>
          </label>
          <label>Estimated end date
            <input type="text" value={goalPlan.targetDate ? formatDate(goalPlan.targetDate) : "Set a start date first"} readOnly aria-label="Estimated end date"/>
          </label>
        </div>
        <div className="setting-note">
          {goalPlan.startDate
            ? `24 weeks · ${completedWeeks} curriculum weeks completed · ${weeksBehind} week(s) behind planned pace · projected finish ${projectedDate}.`
            : "Not started yet. Set your start date when you're ready; your 24-week timeline will begin then."}
        </div>
      </section>
      <section className="panel settings-card">
        <div className="settings-symbol"><Download size={20}/></div><h3>Data & backup</h3>
        <p>Export all your progress, notes, projects and review as a JSON file.</p>
        <button className="primary-btn" onClick={exportData}><Download size={16}/> Export backup</button>
        <div className="setting-note">Keep an occasional JSON backup as an extra safety net.</div>
      </section>
    </div>
  </>;
}
