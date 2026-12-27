import type { Dispatch, SetStateAction } from "react";
import type { Session } from "@supabase/supabase-js";
import PageIntro from "../components/PageIntro";
import { weeklyTargetLabel } from "../lib/weeklyTarget";
import { Check, Cloud, Download, LogOut, Moon, Sun, Target, Upload } from "lucide-react";

interface SettingsPageProps {
  profile: import("../types").LearnerProfile | null;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  session: Session | null;
  syncStatus: string;
  syncMessage: string;
  lastSyncedAt?: string | null;
  signOut: () => void;
  signInWithGoogle: () => void;
  exportData: () => void;
  importBackup: (file: File) => void;
  setPage: (page: string) => void;
}

export default function SettingsPage(props: SettingsPageProps) {
  const { profile, theme, setTheme, session, syncStatus, syncMessage, lastSyncedAt, signOut, signInWithGoogle, exportData, importBackup, setPage } = props;
  const lastSyncedLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
  return <>
    <PageIntro eyebrow="PREFERENCES & DATA" title="Settings" subtitle="Manage your account, cloud sync and local backup."/>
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
        <div className="settings-symbol"><Target size={20}/></div><h3>Learning profile</h3>
        {profile ? <>
          <p>From your roadmap answers — adjust them anytime from the Roadmap page.</p>
          <div className="setting-row"><span>Experience</span><b>{{student:"Student","0-2":"0–2 years","2-5":"2–5 years","5+":"5+ years"}[profile.experienceBand]}</b></div>
          <div className="setting-row"><span>Current role</span><b>{profile.currentRole}</b></div>
          <div className="setting-row"><span>Stack</span><b>{profile.stack.length ? profile.stack.join(" · ") : "Starting fresh"}</b></div>
          <div className="setting-row"><span>Weekly time</span><b>{weeklyTargetLabel(profile.weeklyHours)}</b></div>
          <div className="setting-row"><span>Timeline</span><b>{profile.timelineMonths} months</b></div>
        </> : <p>No learning profile yet — weekly time: Not set yet. Answer the 6 roadmap questions and your profile will appear here; nothing is preset for you.</p>}
      </section>
      <section className="panel settings-card">
        <div className="settings-symbol"><Cloud size={20}/></div><h3>Cloud sync</h3>
        <p>{session ? "Signed in as "+(session.user.email||"your Google account") : "Sign in with Google to sync progress across your laptop and iPhone."}</p>
        {session ? <>
          <div className={"sync-detail "+syncStatus}>{syncStatus==="synced"?"Your roadmap and progress are backed up in the cloud.":syncStatus==="syncing"?"Sync in progress…":syncStatus==="offline"?"Offline — changes remain saved on this device.":syncStatus==="setup-needed"?"Sync paused — table setup needed. Your roadmap is safe on this device; sync turns on once the learner_core_state table is created in Supabase.":syncStatus==="error"?"Sync needs attention.":"Using local storage."}</div>
          {lastSyncedLabel&&<div className="setting-row"><span>Last roadmap sync</span><b>{lastSyncedLabel}</b></div>}
          <button className="secondary-btn" onClick={signOut}><LogOut size={15}/> Sign out</button>
        </> : <button className="primary-btn" onClick={signInWithGoogle}><Cloud size={16}/> Sign in with Google</button>}
        <div className="setting-note">{syncMessage||"Your browser keeps a local copy. Cloud sync adds a private backup tied to your account, including your roadmap profile, generated path and skill progress."}</div>
      </section>
      <section className="panel settings-card">
        <div className="settings-symbol"><Download size={20}/></div><h3>Data & backup</h3>
        <p>Export all your progress, notes, projects and review as a JSON file, including your roadmap profile, generated path, and skill, project and interview-practice progress. Earlier roadmap progress is preserved in backups and sync even though the interface now uses one personal Roadmap.</p>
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
        <div className="setting-note">Import merges valid backup data with your current workspace, including roadmap profile and progress; it does not delete existing notes, projects or progress. Keep a copy of your JSON backup outside this device.</div>
      </section>
      <section className="panel settings-card">
        <div className="settings-symbol"><Check size={20}/></div><h3>Privacy & terms</h3>
        <p>DevLearner is local-first: your roadmap lives on this device unless you sign in to sync. Read exactly what is stored, synced, and linked.</p>
        <div className="backup-actions">
          <button className="secondary-btn" onClick={()=>setPage("privacy")}>Privacy Policy</button>
          <button className="secondary-btn" onClick={()=>setPage("terms")}>Terms of Service</button>
        </div>
      </section>
    </div>
  </>;
}
