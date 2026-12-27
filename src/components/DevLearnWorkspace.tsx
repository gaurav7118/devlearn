import { Suspense, lazy, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import DashboardPage from "../components/DashboardPage";
const KnowledgePage = lazy(() => import("../pages/KnowledgePage"));
const ReviewPage = lazy(() => import("../pages/ReviewPage"));
const SettingsPage = lazy(() => import("../pages/SettingsPage"));
const MyPathPage = lazy(() => import("../pages/MyPathPage"));
const LegalPage = lazy(() => import("../pages/LegalPage"));
import WorkspaceNavigation from "../components/WorkspaceNavigation";
import WorkspaceModal from "../components/WorkspaceModal";
import { useWorkspaceNavigation } from "../hooks/useWorkspaceNavigation";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { useDailyQuote } from "../hooks/useDailyQuote";
import { createBackupPayload, createNote, parseBackupPayload } from "../lib/workspaceActions";
import { signInWithGoogle as runGoogleSignIn, signOut as runSignOut } from "../lib/authActions";
import { CORE_STATE_APPLIED_EVENT, dispatchCoreStateApplied, dispatchCoreStateChanged, loadSavedPath, loadSavedProfile, updateProfileWeeklyHours, persistCoreStateLocal, readCoreStateLocal } from "../lib/learnerPathStorage";
import { mergeCoreState } from "../lib/coreStateSync";
import { useCoreStateSync } from "../hooks/useCoreStateSync";
import { combineSyncStatus } from "../lib/syncStatus";
import { resolveViewer } from "../lib/viewerState";
import { weeklyTargetLabel } from "../lib/weeklyTarget";
import { BookOpen, CalendarDays, Check, ChevronLeft, Cloud, Download, LayoutDashboard, LogOut, Moon, Route, Settings, Sun } from "lucide-react";

const nav = [{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"mypath",label:"Roadmap",icon:Route},{id:"knowledge",label:"Knowledge base",icon:BookOpen},{id:"review",label:"Weekly review",icon:CalendarDays},{id:"settings",label:"Settings",icon:Settings}];
export default function DevLearnWorkspace() {
  const [theme,setTheme]=useState<"dark"|"light">(()=>{try{return localStorage.getItem("devlearn-theme")==="light"?"light":"dark";}catch{return "dark";}});
  useEffect(()=>{try{localStorage.setItem("devlearn-theme",theme);}catch{}},[theme]);
  const {
    page,
    setPage,
    goToPage,
    mobileMoreOpen,
    setMobileMoreOpen,
  } = useWorkspaceNavigation();
  const {
    weeks, setWeeks, notes, setNotes, projects, setProjects, goal, setGoal, deleteNote, mergeBackup, deletedNoteIds, deletedProjectIds, taskUpdatedAt,
    goalPlan, review, setReview, dsaDone,
    session, authLoading, syncStatus, syncMessage,
  } = useLearningProgress();
  const [search,setSearch]=useState("");
  const [modal,setModal]=useState<"note"|null>(null);
  const [noteTitle,setNoteTitle]=useState("");
  const [noteBody,setNoteBody]=useState("");
  const [noteCategory,setNoteCategory]=useState("AI Engineering");
  const [toast,setToast]=useState("");
  const filteredNotes=notes.filter(n=>(n.title+" "+n.body+" "+n.category).toLowerCase().includes(search.toLowerCase()));
  const exportData=()=>{const data=createBackupPayload({weeks,notes,projects,goal,goalPlan,review,dsaDone,deletedNoteIds,deletedProjectIds,taskUpdatedAt},new Date().toISOString(),readCoreStateLocal());const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="devlearner-backup.json";document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const notify=(msg:string)=>{setToast(msg);window.setTimeout(()=>setToast(""),2400);};
  const signInWithGoogle=async()=>{
    const error = await runGoogleSignIn(supabase.auth, window.location.origin+import.meta.env.BASE_URL);
    if(error)notify("Google sign-in failed: "+error);
  };
  const signOut=async()=>{
    const error = await runSignOut(supabase.auth);
    if(error)notify("Sign-out failed: "+error); else notify("Signed out. Your local copy is still available.");
  };
  const importBackup=async(file:File)=>{
    if(file.size>10*1024*1024){notify("Backup file is larger than 10 MB.");return;}
    try{
      const backup=parseBackupPayload(await file.text());
      if(!window.confirm("Merge this backup with your current DevLearner data? Existing items will be kept; duplicate items will use the imported version where applicable."))return;
      mergeBackup(backup);
      if(backup.coreState){
        const merged=mergeCoreState(readCoreStateLocal(),backup.coreState);
        persistCoreStateLocal(merged.state);
        dispatchCoreStateApplied();
        dispatchCoreStateChanged();
      }
      notify("Backup merged successfully");
    }catch(error){notify("Backup import failed: "+(error instanceof Error?error.message:"Invalid backup file"));}
  };
  const addNote=()=>{if(!noteTitle.trim())return;setNotes(p=>[createNote({id:crypto.randomUUID(),title:noteTitle,body:noteBody,category:noteCategory,date:new Date().toLocaleDateString()}),...p]);setNoteTitle("");setNoteBody("");setModal(null);notify("Knowledge note saved");};
  const { dailyQuote, refreshQuote } = useDailyQuote();
  const [learnerProfile, setLearnerProfile] = useState(() => loadSavedProfile());
  const [hasSavedPath, setHasSavedPath] = useState(() => Boolean(loadSavedPath()));
  useEffect(() => { setLearnerProfile(loadSavedProfile()); setHasSavedPath(Boolean(loadSavedPath())); }, [page, session]);
  // Phase 2c core sync (roadmap profile/path/progress) alongside legacy sync.
  const coreSync = useCoreStateSync(session);
  useEffect(() => {
    const reload = () => { setLearnerProfile(loadSavedProfile()); setHasSavedPath(Boolean(loadSavedPath())); };
    window.addEventListener(CORE_STATE_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CORE_STATE_APPLIED_EVENT, reload);
  }, []);
  const combinedSyncStatus = combineSyncStatus(Boolean(session), syncStatus, coreSync.status);
  const combinedSyncMessage = [...new Set([coreSync.message, syncMessage].filter(Boolean))].join(" ");
  const lastSyncedLabel = coreSync.lastSyncedAt
    ? new Date(coreSync.lastSyncedAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : "";
  const syncPillTitle = combinedSyncMessage + (lastSyncedLabel ? ` Last roadmap sync: ${lastSyncedLabel}.` : "");
  const viewer = resolveViewer({
    signedIn: Boolean(session),
    accountName: (session?.user.user_metadata?.full_name as string | undefined) ?? (session?.user.user_metadata?.name as string | undefined),
    accountEmail: session?.user.email,
    profile: learnerProfile,
    hasSavedPath,
  });
  const weeklyGoalLabel = weeklyTargetLabel(learnerProfile?.weeklyHours, goal);
  const pageTitle = nav.find((item) => item.id === page)?.label ?? "Overview";
  return <div className="app-shell" data-theme={theme}>
    <WorkspaceNavigation page={page} goal={weeklyGoalLabel} viewer={viewer} mobileMoreOpen={mobileMoreOpen} setMobileMoreOpen={setMobileMoreOpen} onNavigate={goToPage} />
    <main className="main"><header className="topbar"><div className="crumb">{page!=="overview"&&<button className="back-to-home" onClick={()=>goToPage("overview")} aria-label="Back to overview"><ChevronLeft size={17}/><span>Back</span></button>}<span className="crumb-context">Workspace <i>/</i> {pageTitle}</span></div><div className="top-actions"><button className="theme-toggle" onClick={()=>setTheme(current=>current==="dark"?"light":"dark")} aria-label={theme==="dark"?"Switch to light theme":"Switch to dark theme"} title={theme==="dark"?"Switch to light theme":"Switch to dark theme"}>{theme==="dark"?<Sun size={16}/>:<Moon size={16}/>}<span>{theme==="dark"?"Light":"Dark"}</span></button>{viewer.mode!=="guest"&&<div className="week-pill"><span className="live-dot"/> Personal roadmap</div>}{viewer.mode!=="guest"&&<span className={"sync-pill "+combinedSyncStatus} title={syncPillTitle}><Cloud size={14}/>{combinedSyncStatus==="local"?"Local only":combinedSyncStatus==="syncing"?"Syncing…":combinedSyncStatus==="synced"?"Synced":combinedSyncStatus==="offline"?"Offline":combinedSyncStatus==="setup-needed"?"Sync paused":"Sync issue"}</span>}{authLoading?null:session?<button className="auth-action" onClick={signOut} title={session.user.email||"Sign out"}><LogOut size={15}/><span>Sign out</span></button>:<button className="auth-action" onClick={signInWithGoogle}><Cloud size={15}/><span>Sign in to sync</span></button>}{viewer.showBackup&&<button className="icon-btn" title="Export backup" onClick={exportData}><Download size={17}/></button>}{viewer.mode!=="guest"&&<div className="avatar small">{viewer.initial}</div>}</div></header>
      <div className="content">
      <Suspense fallback={<p className="page-loading" role="status">Loading…</p>}>
      {page==="overview"&&<DashboardPage dailyQuote={dailyQuote} refreshQuote={()=>refreshQuote(true)} goal={goal} projects={projects} setPage={setPage} viewer={viewer} profile={learnerProfile} onSignIn={signInWithGoogle} />}
      {page==="mypath"&&<MyPathPage signedIn={Boolean(session)} onSignIn={signInWithGoogle} onPathSaved={()=>{}} />}
      {page==="knowledge"&&<KnowledgePage notes={notes} filteredNotes={filteredNotes} search={search} setSearch={setSearch} onDeleteNote={deleteNote} onAddNote={()=>setModal("note")} />}
      {page==="review"&&<ReviewPage review={review} setReview={setReview} goal={goal} setGoal={setGoal} weeklyHours={learnerProfile?.weeklyHours} onWeeklyHoursChange={(hours)=>{ if(hours!==null) updateProfileWeeklyHours(hours); setLearnerProfile(loadSavedProfile()); }} onSave={()=>notify("Weekly review saved automatically")} />}
      {page==="privacy"&&<LegalPage kind="privacy" setPage={setPage} />}
      {page==="terms"&&<LegalPage kind="terms" setPage={setPage} />}
      {page==="settings"&&<SettingsPage profile={learnerProfile} theme={theme} setTheme={setTheme} session={session} syncStatus={combinedSyncStatus} syncMessage={combinedSyncMessage} lastSyncedAt={coreSync.lastSyncedAt} signOut={signOut} signInWithGoogle={signInWithGoogle} exportData={exportData} importBackup={importBackup} setPage={setPage} />}

      </Suspense>
      </div><footer className="footer"><span>DEVLEARNER <i>·</i> YOUR ROUTE, NOT EVERYONE'S ROADMAP</span><span className="footer-links"><button className="footer-link" onClick={()=>setPage("privacy")}>Privacy</button><button className="footer-link" onClick={()=>setPage("terms")}>Terms</button><a className="footer-link" href="mailto:support@devlearner.co.in?subject=DevLearner%20feedback">Feedback</a></span></footer>
    </main>
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
    <WorkspaceModal
      modal={modal}
      setModal={setModal}
      noteTitle={noteTitle}
      setNoteTitle={setNoteTitle}
      noteBody={noteBody}
      setNoteBody={setNoteBody}
      noteCategory={noteCategory}
      setNoteCategory={setNoteCategory}
      onAddNote={addNote}
    />
  </div>;
}