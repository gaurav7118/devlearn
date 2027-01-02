import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { getSupabase } from "../lib/supabase";
import DashboardPage from "../components/DashboardPage";
const KnowledgePage = lazy(() => import("../pages/KnowledgePage"));
const ReviewPage = lazy(() => import("../pages/ReviewPage"));
const SettingsPage = lazy(() => import("../pages/SettingsPage"));
const MyPathPage = lazy(() => import("../pages/MyPathPage"));
const LegalPage = lazy(() => import("../pages/LegalPage"));
const UnsubscribedPage = lazy(() => import("../pages/UnsubscribedPage"));
const SamplePlanCard = lazy(() => import("./SamplePlanCard"));
const AboutPage = lazy(() => import("../pages/AboutPage"));
import WorkspaceNavigation from "../components/WorkspaceNavigation";
import FooterSocialLinks from "./FooterSocialLinks";
import WorkspaceModal from "../components/WorkspaceModal";
import { useWorkspaceNavigation } from "../hooks/useWorkspaceNavigation";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { useDailyQuote } from "../hooks/useDailyQuote";
import { createBackupPayload, createNote, parseBackupPayload } from "../lib/workspaceActions";
import { signInWithEmailMagicLink as runEmailSignIn, signInWithGitHub as runGitHubSignIn, signInWithGoogle as runGoogleSignIn, signOut as runSignOut } from "../lib/authActions";
import SignInModal from "./SignInModal";
import { clearAuthReturn, consumeAuthReturn, rememberAuthReturn } from "../lib/authReturn";
import AccountSwitchPrompt from "./AccountSwitchPrompt";
import { maybeTrackWeek2Return, trackSignedIn } from "../lib/analytics";
import { CORE_STATE_APPLIED_EVENT, dispatchCoreStateApplied, dispatchCoreStateChanged, loadSavedPath, loadSavedProfile, updateProfileWeeklyHours, persistCoreStateLocal, readCoreStateLocal } from "../lib/learnerPathStorage";
import { mergeCoreState } from "../lib/coreStateSync";
import { useCoreStateSync } from "../hooks/useCoreStateSync";
import { combineSyncStatus } from "../lib/syncStatus";
import { resolveViewer } from "../lib/viewerState";
import { weeklyTargetLabel } from "../lib/weeklyTarget";
import { PAGE_LABELS, documentTitleForPage, isPersonaPage, requestFreshRoute } from "../lib/navigation";
import { clearLocalDevLearnerData } from "../lib/progressStorage";
import { DELETE_ACCOUNT_FUNCTION, classifyDeletionResult } from "../lib/accountDeletion";
import { BrainCircuit, Check, ChevronLeft, Cloud, LogOut, Moon, Sun } from "lucide-react";

export default function DevLearnWorkspace() {
  const [theme,setTheme]=useState<"dark"|"light">(()=>{try{return localStorage.getItem("devlearn-theme")==="light"?"light":"dark";}catch{return "dark";}});
  useEffect(()=>{try{localStorage.setItem("devlearn-theme",theme);}catch{}document.documentElement.dataset.theme=theme;document.querySelector('meta[name="theme-color"]')?.setAttribute("content",theme==="light"?"#f3f6fa":"#0b1020");},[theme]);
  useEffect(()=>{const onStorage=(e:StorageEvent)=>{if(e.key==="devlearn-theme")setTheme(e.newValue==="light"?"light":"dark");};window.addEventListener("storage",onStorage);return()=>window.removeEventListener("storage",onStorage);},[]);
  const {
    page,
    setPage,
    goToPage,
    goBack,
    mobileMoreOpen,
    setMobileMoreOpen,
  } = useWorkspaceNavigation();
  const {
    weeks, setWeeks, notes, setNotes, projects, setProjects, goal, setGoal, deleteNote, restoreNote, mergeBackup, deletedNoteIds, deletedProjectIds, taskUpdatedAt,
    goalPlan, review, setReview, dsaDone,
    session, authLoading, syncStatus, syncMessage, syncSession, ownerChoice, ownerPromptUserId, resolveOwnerChoice,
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
  const [signInOpen,setSignInOpen]=useState(false);
  const [swUpdateReady,setSwUpdateReady]=useState(false);
  useEffect(()=>{const onUpdate=()=>setSwUpdateReady(true);window.addEventListener("devlearn:sw-update",onUpdate);return()=>window.removeEventListener("devlearn:sw-update",onUpdate);},[]);
  const applySwUpdate=async()=>{const registration=await navigator.serviceWorker?.getRegistration();registration?.waiting?.postMessage({type:"SKIP_WAITING"});};
  const authRedirect = () => window.location.origin+import.meta.env.BASE_URL;
  // Remember where sign-in started: OAuth returns to the site root
  // even when the learner closes the Google chooser, so the cancel
  // path restores this page and reopens the popup (lib/authReturn).
  const signInWithGoogle=async()=>{rememberAuthReturn(page);return runGoogleSignIn((await getSupabase()).auth, authRedirect());};
  const signInWithGitHub=async()=>{rememberAuthReturn(page);return runGitHubSignIn((await getSupabase()).auth, authRedirect());};
  useEffect(()=>{
    const decision=consumeAuthReturn(window.location.search,window.location.hash);
    if(decision.action!=="restore")return;
    // Strip the auth error from the URL so refresh/share stays clean.
    window.history.replaceState(null,"",window.location.pathname);
    if(decision.page&&decision.page!==page)goToPage(decision.page);
    setSignInOpen(true);
    notify(decision.cancelled?"Sign-in cancelled — you're back where you started.":"Sign-in didn't complete. Please try again.");
    // Run once on load: this inspects the OAuth return URL only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  const signInWithEmail=async(email:string)=>runEmailSignIn((await getSupabase()).auth, email, authRedirect());
  const openSignIn=()=>setSignInOpen(true);
  const signOut=async()=>{
    const error = await runSignOut((await getSupabase()).auth);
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
  const coreSync = useCoreStateSync(syncSession, ownerChoice);
  useEffect(() => {
    const reload = () => { setLearnerProfile(loadSavedProfile()); setHasSavedPath(Boolean(loadSavedPath())); };
    window.addEventListener(CORE_STATE_APPLIED_EVENT, reload);
    return () => window.removeEventListener(CORE_STATE_APPLIED_EVENT, reload);
  }, []);
  // Funnel: signed_in once per session appearance (provider name only),
  // returned_week2 derived locally from profile age. No personal data.
  const signedInTrackedForRef = useRef<string | null>(null);
  useEffect(() => {
    const userId = session?.user.id ?? null;
    if (!userId) { signedInTrackedForRef.current = null; return; }
    if (signedInTrackedForRef.current === userId) return;
    signedInTrackedForRef.current = userId;
    trackSignedIn(session?.user.app_metadata?.provider as string | undefined);
  }, [session?.user.id, session?.user.app_metadata?.provider]);
  useEffect(() => { maybeTrackWeek2Return(learnerProfile?.createdAt); }, [learnerProfile?.createdAt]);
  const combinedSyncStatus = combineSyncStatus(Boolean(session), syncStatus, coreSync.status);
  const combinedSyncMessage = [...new Set([coreSync.message, syncMessage].filter(Boolean))].join(" ");
  const lastSyncedLabel = coreSync.lastSyncedAt
    ? new Date(coreSync.lastSyncedAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : "";
  const syncPillTitle = combinedSyncMessage + (lastSyncedLabel ? ` Last roadmap sync: ${lastSyncedLabel}.` : "");
  const syncStatusLabel = combinedSyncStatus==="local"?"Saved on device":combinedSyncStatus==="syncing"?"Syncing…":combinedSyncStatus==="synced"?"Synced":combinedSyncStatus==="offline"?"Offline":combinedSyncStatus==="setup-needed"?"Sync paused":"Sync issue";
  const syncIndicatorLabel = syncStatusLabel + (syncPillTitle ? `. ${syncPillTitle}` : "");
  const viewer = resolveViewer({
    signedIn: Boolean(session),
    accountName: (session?.user.user_metadata?.full_name as string | undefined) ?? (session?.user.user_metadata?.name as string | undefined),
    accountEmail: session?.user.email,
    profile: learnerProfile,
    hasSavedPath,
  });
  const weeklyGoalLabel = weeklyTargetLabel(learnerProfile?.weeklyHours, goal);
  const pageTitle = PAGE_LABELS[page];
  // Route changes start at the top with a matching tab title; without
  // this, lazy pages appeared to retain the previous page's scroll.
  useEffect(() => {
    document.title = documentTitleForPage(page);
    window.scrollTo({ top: 0, behavior: "auto" });
    // Desktop layout scrolls .main, not the window (fixed sidebar).
    document.querySelector(".main")?.scrollTo({ top: 0, behavior: "auto" });
  }, [page]);
  const hasExportableData = Boolean(
    learnerProfile || hasSavedPath || notes.length || projects.length ||
    goal || review.wins || review.blockers || review.next,
  );
  const deleteAccount = async (): Promise<{ status: "deleted" | "fallback"; reason?: string }> => {
    try {
      const supabase = await getSupabase();
      const { data, error } = await supabase.functions.invoke(DELETE_ACCOUNT_FUNCTION, { method: "POST" });
      const outcome = classifyDeletionResult(error, data);
      if (outcome.status === "deleted") {
        clearLocalDevLearnerData();
        try { await supabase.auth.signOut(); } catch { /* account already gone */ }
        window.location.assign("/");
        return { status: "deleted" };
      }
      return outcome;
    } catch {
      return { status: "fallback", reason: "Self-service deletion is not switched on yet on the server." };
    }
  };
  const clearLocalData = () => {
    const warning = session
      ? "Clear DevLearner data stored in this browser? You are signed in, so cloud-synced data may return on the next sync. Sign out first for a local-only reset, or contact support@devlearner.co.in to delete your account and synced data."
      : "Clear all DevLearner data stored in this browser? This removes your local roadmap, progress, notes and review. Export a backup first if you may want them back.";
    if (!window.confirm(warning)) return;
    clearLocalDevLearnerData();
    window.location.assign("/");
  };
  return <div className="app-shell" data-theme={theme}>
    <WorkspaceNavigation page={page} goal={weeklyGoalLabel} viewer={viewer} mobileMoreOpen={mobileMoreOpen} setMobileMoreOpen={setMobileMoreOpen} onNavigate={goToPage} />
    <main className="main"><header className="topbar"><button type="button" className="toolbar-brand" onClick={()=>goToPage("about")} aria-label="About DevLearner"><span className="brand-mark toolbar-brand-mark"><BrainCircuit size={17}/></span><strong>DevLearner</strong></button><div className="crumb">{page!=="overview"&&<button type="button" className="back-to-home" onClick={goBack} aria-label="Back" title="Back"><ChevronLeft size={20}/></button>}<span className="crumb-context">Workspace <i>/</i> {pageTitle}</span></div><div className="top-actions"><button className="theme-toggle" onClick={()=>setTheme(current=>current==="dark"?"light":"dark")} aria-label={theme==="dark"?"Switch to light theme":"Switch to dark theme"} title={theme==="dark"?"Switch to light theme":"Switch to dark theme"}>{theme==="dark"?<Sun size={16}/>:<Moon size={16}/>}<span>{theme==="dark"?"Light":"Dark"}</span></button>{viewer.mode!=="guest"&&<span className={"sync-pill sync-indicator "+combinedSyncStatus} title={syncIndicatorLabel} role="status" aria-label={syncIndicatorLabel}><Cloud size={16}/><span className="sync-dot" aria-hidden="true"/></span>}{authLoading?null:session?<button className="auth-action sign-out-action" onClick={signOut} aria-label="Sign out" title={session.user.email?`Sign out (${session.user.email})`:"Sign out"}><LogOut size={15}/><span>Sign out</span></button>:<button className="auth-action" onClick={openSignIn} aria-label="Sign in to sync"><Cloud size={15}/><span>Sign in<span className="auth-action-suffix"> to sync</span></span></button>}{viewer.mode==="member"&&<div className="avatar small" aria-hidden="true">{viewer.initial}</div>}</div></header>
      <div className="content">
      <Suspense key={page} fallback={<p className="page-loading" role="status">Loading…</p>}>
      {page==="overview"&&<DashboardPage dailyQuote={dailyQuote} refreshQuote={()=>refreshQuote(true)} goal={goal} projects={projects} setPage={setPage} viewer={viewer} profile={learnerProfile} onSignIn={openSignIn} />}
      {page==="mypath"&&<MyPathPage signedIn={Boolean(session)} onPathSaved={()=>{}} />}
      {page==="knowledge"&&<KnowledgePage notes={notes} filteredNotes={filteredNotes} search={search} setSearch={setSearch} onDeleteNote={deleteNote} onRestoreNote={restoreNote} onAddNote={()=>setModal("note")} />}
      {page==="review"&&<ReviewPage review={review} setReview={setReview} goal={goal} setGoal={setGoal} weeklyHours={learnerProfile?.weeklyHours} studyDays={learnerProfile?.studyDays} onWeeklyHoursChange={(hours)=>{ if(hours!==null) updateProfileWeeklyHours(hours); setLearnerProfile(loadSavedProfile()); }} onSave={()=>notify("Weekly review saved automatically")} />}
      {page==="privacy"&&<LegalPage kind="privacy" setPage={setPage} />}
      {page==="terms"&&<LegalPage kind="terms" setPage={setPage} />}
      {page==="unsubscribed"&&<UnsubscribedPage setPage={setPage} />}
      {isPersonaPage(page)&&<section aria-label="Example DevLearner route"><SamplePlanCard personaId={page} hasSavedRoute={Boolean(learnerProfile)} onBuildOwn={()=>{if(learnerProfile)requestFreshRoute();goToPage("mypath");}} /></section>}
      {page==="not-found"&&<section className="panel not-found" aria-label="Page not found"><div className="eyebrow">404</div><h1>Page not found</h1><p>That link does not lead anywhere in DevLearner. Your roadmap and progress are safe.</p><div className="not-found-actions"><button type="button" className="primary-btn" onClick={()=>goToPage("overview")}>Go home</button><button type="button" className="secondary-btn" onClick={()=>goToPage("mypath")}>Open my roadmap</button></div></section>}
      {page==="about"&&<AboutPage setPage={setPage} hasSavedRoute={hasSavedPath} />}
      {page==="settings"&&<SettingsPage profile={learnerProfile} theme={theme} setTheme={setTheme} session={session} syncStatus={combinedSyncStatus} syncMessage={combinedSyncMessage} lastSyncedAt={coreSync.lastSyncedAt} signOut={signOut} signInWithGoogle={signInWithGoogle} signInWithGitHub={signInWithGitHub} signInWithEmail={signInWithEmail} exportData={exportData} importBackup={importBackup} setPage={setPage} hasExportableData={hasExportableData} onClearLocalData={clearLocalData} onDeleteAccount={deleteAccount} />}

      </Suspense>
      </div><footer className="footer"><span className="footer-brand">© {new Date().getFullYear()} DevLearner <i>·</i> YOUR ROUTE, NOT EVERYONE'S ROADMAP</span><span className="footer-end"><FooterSocialLinks/><span className="footer-links"><button className="footer-link" onClick={()=>setPage("about")}>About</button><button className="footer-link" onClick={()=>setPage("privacy")}>Privacy</button><button className="footer-link" onClick={()=>setPage("terms")}>Terms</button><a className="footer-link" href="mailto:support@devlearner.co.in?subject=DevLearner%20feedback">Feedback</a></span></span></footer>
    </main>
    {toast&&<div className="toast" role="status" aria-live="polite"><Check size={16}/>{toast}</div>}
    {swUpdateReady&&<div className="toast sw-update" role="status" aria-live="polite"><span>A new version of DevLearner is ready.</span><button type="button" className="toast-action" onClick={applySwUpdate}>Reload</button><button type="button" className="toast-action subtle" onClick={()=>setSwUpdateReady(false)}>Later</button></div>}
    {signInOpen&&!session&&<SignInModal onClose={()=>{clearAuthReturn();setSignInOpen(false);}} onGoogle={signInWithGoogle} onGitHub={signInWithGitHub} onEmailMagicLink={signInWithEmail}/>}
    {ownerPromptUserId&&session&&<AccountSwitchPrompt accountLabel={session.user.email||"your account"} onChoose={resolveOwnerChoice} onExportBackup={exportData} onSignOut={signOut}/>}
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