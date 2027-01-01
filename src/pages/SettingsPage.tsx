import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { parseReminderPreference, REMINDER_PREFERENCE_KEY } from "../lib/returnLoop";
import { getSupabase } from "../lib/supabase";
import { isMissingTableError } from "../lib/syncStatus";
import {
  emailPreferenceRow,
  resolveEmailPreferenceState,
  type ServerEmailPreference,
} from "../lib/weeklyEmail";
import type { Session } from "@supabase/supabase-js";
import PageIntro from "../components/PageIntro";
import { weeklyTargetLabel } from "../lib/weeklyTarget";
import { Check, Cloud, Download, LogOut, Moon, Sun, Target, Trash2, Upload } from "lucide-react";
import SignInOptions from "../components/SignInOptions";
import { DELETE_CONFIRM_PHRASE, deletionRequestMailto, isDeleteConfirmed } from "../lib/accountDeletion";

interface SettingsPageProps {
  profile: import("../types").LearnerProfile | null;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  session: Session | null;
  syncStatus: string;
  syncMessage: string;
  lastSyncedAt?: string | null;
  signOut: () => void;
  signInWithGoogle: () => Promise<string | null>;
  signInWithGitHub: () => Promise<string | null>;
  signInWithEmail: (email: string) => Promise<string | null>;
  exportData: () => void;
  importBackup: (file: File) => void;
  setPage: (page: string) => void;
  hasExportableData?: boolean;
  onClearLocalData?: () => void;
  onDeleteAccount?: () => Promise<{ status: "deleted" | "fallback"; reason?: string }>;
}

const ROLE_LABELS: Record<string, string> = {
  backend: "Backend", frontend: "Frontend", fullstack: "Full-stack",
  data: "Data / ML", devops: "DevOps", student: "Student", other: "Other",
};
const STACK_LABELS: Record<string, string> = {
  python: "Python", java: "Java", spring: "Spring", javascript: "JavaScript",
  typescript: "TypeScript", react: "React", node: "Node.js", go: "Go",
  sql: "SQL", postgres: "PostgreSQL", aws: "AWS", docker: "Docker",
  kubernetes: "Kubernetes", csharp: "C#", dotnet: ".NET", php: "PHP",
  rust: "Rust", git: "Git", linux: "Linux",
};
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function SettingsPage(props: SettingsPageProps) {
  const { profile, theme, setTheme, session, syncStatus, syncMessage, lastSyncedAt, signOut, signInWithGoogle, signInWithGitHub, signInWithEmail, exportData, importBackup, setPage, hasExportableData = true, onClearLocalData, onDeleteAccount } = props;
  const [reminder, setReminder] = useState(() => {
    try { return parseReminderPreference(localStorage.getItem(REMINDER_PREFERENCE_KEY)); }
    catch { return parseReminderPreference(null); }
  });
  const [deleteTyped, setDeleteTyped] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteFallback, setDeleteFallback] = useState("");
  const runDeleteAccount = async () => {
    if (!onDeleteAccount || !isDeleteConfirmed(deleteTyped)) return;
    setDeleteBusy(true);
    setDeleteFallback("");
    try {
      const outcome = await onDeleteAccount();
      if (outcome.status === "fallback") {
        setDeleteFallback(outcome.reason ?? "Deletion could not be completed on the server.");
      }
    } finally {
      setDeleteBusy(false);
    }
  };
  const [serverPreference, setServerPreference] = useState<ServerEmailPreference | null>(null);
  const [preferenceStatus, setPreferenceStatus] = useState<"loading" | "ready" | "setup-needed" | "error">("loading");
  const [preferenceBusy, setPreferenceBusy] = useState(false);
  const userId = session?.user.id ?? null;
  useEffect(() => {
    if (!userId) { setServerPreference(null); setPreferenceStatus("ready"); return; }
    let cancelled = false;
    setPreferenceStatus("loading");
    getSupabase()
      .then((supabase) => supabase
        .from("email_preferences")
        .select("weekly_nudge, confirmed_at")
        .eq("user_id", userId)
        .maybeSingle())
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setPreferenceStatus(isMissingTableError(error) ? "setup-needed" : "error");
          return;
        }
        setServerPreference(data ? { weeklyNudge: data.weekly_nudge === true, confirmedAt: data.confirmed_at ?? null } : null);
        setPreferenceStatus("ready");
      })
      .catch(() => { if (!cancelled) setPreferenceStatus("error"); });
    return () => { cancelled = true; };
  }, [userId]);
  const emailState = resolveEmailPreferenceState({
    signedIn: Boolean(session),
    server: serverPreference,
    localOptIn: reminder.weeklyEmailNudge,
  });
  const saveEmailPreference = async (enabled: boolean) => {
    if (!userId || preferenceBusy) return;
    setPreferenceBusy(true);
    const nowIso = new Date().toISOString();
    try {
      const supabase = await getSupabase();
      const { error } = await supabase
        .from("email_preferences")
        .upsert(emailPreferenceRow(userId, enabled, nowIso), { onConflict: "user_id" });
      if (error) {
        setPreferenceStatus(isMissingTableError(error) ? "setup-needed" : "error");
        return;
      }
      setServerPreference({ weeklyNudge: enabled, confirmedAt: enabled ? nowIso : null });
      setPreferenceStatus("ready");
      const next = { weeklyEmailNudge: enabled, updatedAt: nowIso };
      setReminder(next);
      try { localStorage.setItem(REMINDER_PREFERENCE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    } catch {
      setPreferenceStatus("error");
    } finally {
      setPreferenceBusy(false);
    }
  };
  const lastSyncedLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
  return <>
    <PageIntro eyebrow="PREFERENCES & DATA" title="Settings" subtitle="Manage your account, cloud sync and local backup."/>
    <div className="settings-grid">
      <div className="settings-column">
      <section className="panel settings-card settings-order-1">
        <div className="settings-card-head"><div className="settings-symbol">{theme==="dark"?<Moon size={20}/>:<Sun size={20}/>}</div><h3>Appearance</h3></div><p>Choose a comfortable workspace theme. Your preference is saved on this device.</p>
        <div className="theme-choice-row">
          <button className={theme==="dark"?"theme-choice selected":"theme-choice"} onClick={()=>setTheme("dark")} aria-pressed={theme==="dark"}><Moon size={17}/><span><b>Dark</b><small>Deep navy · low glare</small></span>{theme==="dark"&&<Check size={16}/>}</button>
          <button className={theme==="light"?"theme-choice selected":"theme-choice"} onClick={()=>setTheme("light")} aria-pressed={theme==="light"}><Sun size={17}/><span><b>Light</b><small>Soft neutral · bright</small></span>{theme==="light"&&<Check size={16}/>}</button>
        </div>
      </section>
      <section className="panel settings-card settings-order-3">
        <div className="settings-card-head"><div className="settings-symbol"><Check size={20}/></div><h3>Weekly nudge</h3></div>
        <p>One calm email a week with your next session and a re-plan link — no streak guilt. It goes only to your signed-in account address, only if you opt in, and every email has a one-click unsubscribe.</p>
        {emailState === "signed-out" ? <>
          <label className="mypath-check">
            <input type="checkbox" checked={false} disabled />
            <span>Email me a weekly nudge</span>
          </label>
          <div className="setting-note">Sign in first (Cloud sync card below) — the nudge uses your account email, so there is no separate address to collect. Calendar sessions from your dashboard work today.</div>
        </> : preferenceStatus === "loading" ? (
          <div className="setting-note">Checking your email preference…</div>
        ) : preferenceStatus === "setup-needed" ? (
          <div className="setting-note">Email preference setup is still needed on the server, so this cannot be saved yet and no emails are being sent. Calendar sessions from your dashboard work today.</div>
        ) : emailState === "needs-confirm" ? <>
          <p><b>Weekly email is launching.</b> You saved this preference on this device earlier — confirm to start receiving it at {session?.user.email || "your account email"}. Nothing is sent until you confirm.</p>
          <div className="backup-actions">
            <button className="primary-btn" disabled={preferenceBusy} onClick={() => saveEmailPreference(true)}>Confirm weekly email</button>
            <button className="secondary-btn" disabled={preferenceBusy} onClick={() => saveEmailPreference(false)}>No thanks</button>
          </div>
        </> : <>
          <label className="mypath-check">
            <input
              type="checkbox"
              checked={emailState === "enabled"}
              disabled={preferenceBusy}
              onChange={(event) => saveEmailPreference(event.target.checked)}
            />
            <span>Email me a weekly nudge</span>
          </label>
          <div className="setting-note">{preferenceStatus === "error"
            ? "Could not reach the server just now — your saved preference is unchanged. Try again in a moment."
            : emailState === "enabled"
              ? `On — one email a week to ${session?.user.email || "your account email"}, Mondays. Unsubscribe here or from any email.`
              : "Off. Calendar sessions from your dashboard work today."}</div>
        </>}
      </section>
      <section className="panel settings-card settings-order-5">
        <div className="settings-card-head"><div className="settings-symbol"><Download size={20}/></div><h3>Data & backup</h3></div>
        <p>Export your roadmap, progress, notes, projects and review as one JSON file.</p>
        <div className="backup-actions">
          <button className="primary-btn" onClick={exportData} disabled={!hasExportableData} title={hasExportableData ? "Export backup" : "Nothing to export yet"}><Download size={16}/> Export backup</button>
          <label className="secondary-btn backup-import"><Upload size={15}/> Import & merge backup
            <input type="file" accept="application/json,.json" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) importBackup(file);
              event.currentTarget.value = "";
            }}/>
          </label>
        </div>
        {!hasExportableData && <div className="setting-note">Nothing to export yet — build a roadmap or add a note first.</div>}
        <div className="setting-note">Import merges with your current workspace — it deletes nothing. Keep a copy outside this device.</div>
      </section>
      </div>
      <div className="settings-column">
      <section className="panel settings-card settings-order-2">
        <div className="settings-card-head"><div className="settings-symbol"><Target size={20}/></div><h3>Learning profile</h3></div>
        {profile ? <>
          <p>From your roadmap answers — adjust them anytime from the Roadmap page.</p>
          <div className="setting-row"><span>Experience</span><b>{{student:"Student","0-2":"0–2 years","2-5":"2–5 years","5+":"5+ years"}[profile.experienceBand]}</b></div>
          <div className="setting-row"><span>Current role</span><b>{ROLE_LABELS[profile.currentRole] ?? profile.currentRole}</b></div>
          <div className="setting-row"><span>Stack</span><b>{profile.stack.length ? profile.stack.map((item) => STACK_LABELS[item] ?? item).join(" · ") : "Starting fresh"}</b></div>
          <div className="setting-row"><span>Weekly time</span><b>{weeklyTargetLabel(profile.weeklyHours)}</b></div>
          <div className="setting-row"><span>Timeline</span><b>{`${profile.timelineMonths} month${profile.timelineMonths === 1 ? "" : "s"}`}</b></div>
          <div className="setting-row"><span>Depth</span><b>{profile.depthPreference === "depth" ? "Deep understanding" : "Job-ready core"}</b></div>
          {profile.studyDays?.length ? <div className="setting-row"><span>Study days</span><b>{profile.studyDays.map((day) => DAY_LABELS[day]).join(" · ")}</b></div> : null}
        </> : <>
          <p>No learning profile yet — weekly time: Not set yet. Answer the 6 roadmap questions and your profile will appear here; nothing is preset for you.</p>
          <button className="primary-btn" onClick={() => setPage("mypath")}>Build my roadmap</button>
        </>}
      </section>
      <section className="panel settings-card settings-order-4">
        <div className="settings-card-head"><div className="settings-symbol"><Cloud size={20}/></div><h3>Cloud sync</h3></div>
        <p>{session ? "Signed in as "+(session.user.email||"your account") : "Sign in with Google, GitHub, or an email magic link to sync progress across your devices."}</p>
        {session ? <>
          <div className={"sync-detail "+syncStatus}>{syncStatus==="synced"?"Your roadmap and progress are backed up in the cloud.":syncStatus==="syncing"?"Sync in progress…":syncStatus==="offline"?"Offline — changes remain saved on this device.":syncStatus==="setup-needed"?"Sync paused — table setup needed. Your roadmap is safe on this device; sync turns on once the learner_core_state table is created in Supabase.":syncStatus==="error"?"Sync needs attention.":"Using local storage."}</div>
          {lastSyncedLabel&&<div className="setting-row"><span>Last roadmap sync</span><b>{lastSyncedLabel}</b></div>}
          <button className="secondary-btn" onClick={signOut}><LogOut size={15}/> Sign out</button>
        </> : <SignInOptions compact onGoogle={signInWithGoogle} onGitHub={signInWithGitHub} onEmailMagicLink={signInWithEmail}/>}
        <div className="setting-note">{syncMessage||"Your browser keeps a local copy. Cloud sync adds a private backup tied to your account, including your roadmap profile, generated path and skill progress."}</div>
      </section>
      <section className="panel settings-card settings-order-6 danger-zone">
        <div className="settings-card-head"><div className="settings-symbol"><Trash2 size={20}/></div><h3>Delete data &amp; account</h3></div>
        <p>Export a backup first if you may want your roadmap back — deletion cannot be undone.</p>
        <div className="backup-actions">
          <button className="text-btn settings-export-quiet" onClick={exportData} disabled={!hasExportableData}><Download size={15}/> Export backup first</button>
          <button className="secondary-btn danger-btn" onClick={onClearLocalData}><Trash2 size={15}/> Clear local data only</button>
        </div>
        {session ? <>
          <p>Permanently delete your account ({session.user.email || "signed-in account"}) and all synced data — roadmap, progress, notes and review. Type {DELETE_CONFIRM_PHRASE} to confirm.</p>
          <label className="delete-confirm-label" htmlFor="delete-confirm-input">Type {DELETE_CONFIRM_PHRASE} to confirm account deletion</label>
          <input
            id="delete-confirm-input"
            className="delete-confirm-input"
            type="text"
            autoComplete="off"
            value={deleteTyped}
            onChange={(event) => setDeleteTyped(event.target.value)}
            placeholder={DELETE_CONFIRM_PHRASE}
          />
          <div className="backup-actions">
            <button
              className="secondary-btn danger-btn"
              disabled={!isDeleteConfirmed(deleteTyped) || deleteBusy}
              onClick={runDeleteAccount}
            >
              <Trash2 size={15}/> {deleteBusy ? "Deleting…" : "Delete my account and data"}
            </button>
          </div>
          {deleteFallback && <div className="setting-note" role="alert">
            {deleteFallback} Your account has <b>not</b> been deleted yet. You can email us and we will delete it manually:{" "}
            <a href={deletionRequestMailto(session.user.email)}>support@devlearner.co.in</a>
          </div>}
        </> : <p>You are not signed in, so there is no account to delete — clearing local data above removes everything on this device. If you previously synced an account, sign in first, then delete it here.</p>}
      </section>
      <section className="panel settings-card settings-order-7">
        <div className="settings-card-head"><div className="settings-symbol"><Check size={20}/></div><h3>Privacy & terms</h3></div>
        <p>DevLearner is local-first: your roadmap lives on this device unless you sign in to sync. Read exactly what is stored, synced, and linked.</p>
        <div className="backup-actions">
          <button className="secondary-btn" onClick={()=>setPage("privacy")}>Privacy Policy</button>
          <button className="secondary-btn" onClick={()=>setPage("terms")}>Terms of Service</button>
        </div>
      </section>
      </div>
    </div>
  </>;
}
