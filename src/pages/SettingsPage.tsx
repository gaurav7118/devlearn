import type { Dispatch, SetStateAction } from "react";
import type { Session } from "@supabase/supabase-js";
import type { GoalPlan } from "../types";
import PageIntro from "../components/PageIntro";
import { Check, Cloud, Download, LogOut, Moon, Sun, Target, Upload } from "lucide-react";
import { createGoalPlan, formatDate } from "../lib/date";

interface SettingsPageProps {
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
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
  importBackup: (file: File) => void;
}

export default function SettingsPage(props: SettingsPageProps) {
  const { theme, setTheme, session, syncStatus, syncMessage, signOut, signInWithGoogle, goalPlan, setGoalPlan, completedWeeks, weeksBehind, projectedDate, exportData, importBackup } = props;
  return <>
    <PageIntro eyebrow="PREFERENCES & DATA" title="Settings" subtitle="Manage your account, learning schedule, cloud sync and local backup."/>
    <div className="settings-grid">
      <section className="panel settings-card">
        <div className="settings-symbol">{theme==="dark"?<Moon size={20}/>:<Sun size={20}/>}</div><h3>Appearance</h3><p>Choose a comfortable workspace theme. Your preference is saved on this device.</p>
        <div className="theme-choice-row">
          <button className={theme==="dark"?"theme-choice selected":"theme-choice"} onClick={()=>setTheme("dark")} aria-pressed={theme==="dark"}><Moon size={17}/><span><b>Dark</b><small>Deep navy · low glare</small></span>{theme==="dark"&&<Check size={16}/>}</button>
          <button className={theme==="light"?"theme-choice selected":"theme-choice"} onClick={()=>setTheme("light")} aria-pressed={theme==="light"}><Sun size={17}/><span><b>Light</b><small>Soft neutral · bright</small></span>{theme==="light"&&<Check size={16}/>}</button>
        </div>
        <div className="setting-note">Use the theme button in the top bar to switch quickly at any time.</div>
      </section>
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
        <p>Select a date, then confirm when you're ready to begin. Choosing a date alone does not start the 24-week schedule.</p>
        <div className="goal-date-fields">
          <label>Planned start date
            <input type="date" value={goalPlan.startDate} onChange={event => setGoalPlan(createGoalPlan(event.target.value, false))}/>
          </label>
          <label>Estimated end date
            <input type="text" value={goalPlan.started && goalPlan.targetDate ? formatDate(goalPlan.targetDate) : "Available after you start"} readOnly aria-label="Estimated end date"/>
          </label>
        </div>
        {goalPlan.startDate && !goalPlan.started && (
          <button className="primary-btn schedule-start-btn" onClick={() => setGoalPlan(createGoalPlan(goalPlan.startDate, true))}>Confirm start date</button>
        )}
        {goalPlan.started && (
          <button className="secondary-btn schedule-start-btn" onClick={() => setGoalPlan(createGoalPlan("", false))}>Reset learning schedule</button>
        )}
        <div className="setting-note">
          {goalPlan.started
            ? `Schedule started · 24 weeks · ${completedWeeks} curriculum weeks completed · ${weeksBehind} week(s) behind planned pace · projected finish ${projectedDate}.`
            : "Not started. Your timeline and estimated finish date will appear only after you confirm your start date."}
        </div>
      </section>
      <section className="panel settings-card">
        <div className="settings-symbol"><Download size={20}/></div><h3>Data & backup</h3>
        <p>Export all your progress, notes, projects and review as a JSON file.</p>
        <div className="backup-actions">
          <button className="primary-btn" onClick={exportData}><Download size={16}/> Export backup</button>
          <label className="secondary-btn backup-import"><Upload size={15}/> Import & merge backup
            <input type="file" accept="application/json,.json" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) importBackup(file);
              event.currentTarget.value = "";
            }}/>
          </label>
        </div>
        <div className="setting-note">Import merges valid backup data with your current workspace; it does not delete existing notes, projects or progress. Keep a copy of your JSON backup outside this device.</div>
      </section>
    </div>
  </>;
}
