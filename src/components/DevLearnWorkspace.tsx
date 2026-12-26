import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { unifiedWeeks, unifiedWeeklyDetails, unifiedResourceLibrary, unifiedInterviewQuestions, dsaProblems, flagshipArchitecture, unifiedPhaseLabel, curriculumPhases } from "../data/unifiedCurriculum";
import { projectGuides } from "../data/projectGuides";
import DashboardPage from "../components/DashboardPage";
import RoadmapPage from "../pages/RoadmapPage";
import ResourcesPage from "../pages/ResourcesPage";
import KnowledgePage from "../pages/KnowledgePage";
import ProjectsPage from "../pages/ProjectsPage";
import InterviewPage from "../pages/InterviewPage";
import ReviewPage from "../pages/ReviewPage";
import SettingsPage from "../pages/SettingsPage";
import MyPathPage from "../pages/MyPathPage";
import { loadSavedPath, loadSavedProfile } from "../lib/learnerPathStorage";
import WorkspaceNavigation from "../components/WorkspaceNavigation";
import WorkspaceModal from "../components/WorkspaceModal";
import { useWorkspaceNavigation } from "../hooks/useWorkspaceNavigation";
import PageIntro from "../components/PageIntro";
import type { Week } from "../types";
import { formatDate } from "../lib/date";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { useDailyQuote } from "../hooks/useDailyQuote";
import { createBackupPayload, createNote, createProject, parseBackupPayload } from "../lib/workspaceActions";
import { signInWithGoogle as runGoogleSignIn, signOut as runSignOut } from "../lib/authActions";
import { ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Check, ChevronDown, ChevronLeft, CircleHelp, Cloud, Code2, Download, ExternalLink, FileText, FolderKanban, Github, GraduationCap, Home, LayoutDashboard, Lightbulb, LogOut, Menu, Moon, Plus, Search, Settings, Sun, Route, Target, Trash2, X } from "lucide-react";

const nav = [{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"mypath",label:"My Path",icon:Route},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"knowledge",label:"Knowledge base",icon:BookOpen},{id:"projects",label:"Projects",icon:FolderKanban},{id:"resources",label:"Resources",icon:FileText},{id:"interview",label:"Interview prep",icon:BrainCircuit},{id:"review",label:"Weekly review",icon:CalendarDays},{id:"settings",label:"Settings",icon:Settings}];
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
    weeks, setWeeks, notes, setNotes, projects, setProjects, goal, setGoal, deleteNote, deleteProject, mergeBackup, deletedNoteIds, deletedProjectIds, taskUpdatedAt,
    goalPlan, setGoalPlan, review, setReview, dsaDone, setDsaDone,
    session, authLoading, syncStatus, syncMessage, allTasks, completed,
    progress, completedWeeks, weeksBehind, projectedDate, nextTasks,
    toggleTask, setProjectStatus,
  } = useLearningProgress();
  const [activeWeek,setActiveWeek]=useState(1);
  const [hasCustomPath,setHasCustomPath]=useState(()=>Boolean(loadSavedProfile()&&loadSavedPath()));
  const [search,setSearch]=useState("");
  const [modal,setModal]=useState<"note"|"project"|null>(null);
  const [noteTitle,setNoteTitle]=useState("");
  const [noteBody,setNoteBody]=useState("");
  const [noteCategory,setNoteCategory]=useState("AI Engineering");
  const [projectName,setProjectName]=useState("");
  const [projectDescription,setProjectDescription]=useState("");
  const [projectStack,setProjectStack]=useState("");
  const [toast,setToast]=useState("");
  const filteredNotes=notes.filter(n=>(n.title+" "+n.body+" "+n.category).toLowerCase().includes(search.toLowerCase()));
  const weekProgress=(week:Week)=>Math.round(week.tasks.filter(task=>task.done).length/week.tasks.length*100);
  const goToWeek=(week:number)=>setActiveWeek(Math.min(24,Math.max(1,week)));
  const exportData=()=>{const data=createBackupPayload({weeks,notes,projects,goal,goalPlan,review,dsaDone,deletedNoteIds,deletedProjectIds,taskUpdatedAt},new Date().toISOString());const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="devlearn-backup.json";document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);};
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
      if(!window.confirm("Merge this backup with your current DevLearn data? Existing items will be kept; duplicate items will use the imported version where applicable."))return;
      mergeBackup(backup);
      notify("Backup merged successfully");
    }catch(error){notify("Backup import failed: "+(error instanceof Error?error.message:"Invalid backup file"));}
  };
  const addNote=()=>{if(!noteTitle.trim())return;setNotes(p=>[createNote({id:crypto.randomUUID(),title:noteTitle,body:noteBody,category:noteCategory,date:new Date().toLocaleDateString()}),...p]);setNoteTitle("");setNoteBody("");setModal(null);notify("Knowledge note saved");};
  const addProject=()=>{if(!projectName.trim())return;setProjects(p=>[...p,createProject({id:crypto.randomUUID(),name:projectName,description:projectDescription,stack:projectStack})]);setProjectName("");setProjectDescription("");setProjectStack("");setModal(null);notify("Project added");};
  const { dailyQuote, refreshQuote } = useDailyQuote();
  const current=weeks.find((week)=>week.week===activeWeek) ?? weeks[0];
  const pageTitle = nav.find((item) => item.id === page)?.label ?? "Overview";
  const weekLabel=(n:number)=>unifiedPhaseLabel(n);
  return <div className="app-shell" data-theme={theme}>
    <WorkspaceNavigation page={page} goal={goal} mobileMoreOpen={mobileMoreOpen} setMobileMoreOpen={setMobileMoreOpen} onNavigate={goToPage} />
    <main className="main"><header className="topbar"><div className="crumb">{page!=="overview"&&<button className="back-to-home" onClick={()=>goToPage("overview")} aria-label="Back to overview"><ChevronLeft size={17}/><span>Back</span></button>}<span className="crumb-context">Workspace <i>/</i> {pageTitle}</span></div><div className="top-actions"><button className="theme-toggle" onClick={()=>setTheme(current=>current==="dark"?"light":"dark")} aria-label={theme==="dark"?"Switch to light theme":"Switch to dark theme"} title={theme==="dark"?"Switch to light theme":"Switch to dark theme"}>{theme==="dark"?<Sun size={16}/>:<Moon size={16}/>}<span>{theme==="dark"?"Light":"Dark"}</span></button><div className="week-pill"><span className="live-dot"/> Unified 24-week plan</div><span className={"sync-pill "+syncStatus} title={syncMessage}><Cloud size={14}/>{syncStatus==="local"?"Local only":syncStatus==="syncing"?"Syncing…":syncStatus==="synced"?"Synced":syncStatus==="offline"?"Offline":"Sync issue"}</span>{authLoading?null:session?<button className="auth-action" onClick={signOut} title={session.user.email||"Sign out"}><LogOut size={15}/><span>Sign out</span></button>:<button className="auth-action" onClick={signInWithGoogle}><Cloud size={15}/><span>Sign in to sync</span></button>}<button className="icon-btn" title="Export backup" onClick={exportData}><Download size={17}/></button><div className="avatar small">G</div></div></header>
      <div className="content">
      {page==="overview"&&<DashboardPage dailyQuote={dailyQuote} refreshQuote={()=>refreshQuote(true)} progress={progress} completed={completed} allTasks={allTasks} goal={goal} projects={projects} completedWeeks={completedWeeks} weeksBehind={weeksBehind} goalPlan={goalPlan} projectedDate={projectedDate} formatDate={formatDate} curriculumPhases={curriculumPhases} weeks={weeks} nextTasks={nextTasks} setActiveWeek={setActiveWeek} setPage={setPage} hasCustomPath={hasCustomPath} />}
      {page==="mypath"&&<MyPathPage signedIn={Boolean(session)} onSignIn={signInWithGoogle} onPathSaved={()=>setHasCustomPath(true)} />}
      {page==="roadmap"&&<RoadmapPage weeks={weeks} activeWeek={activeWeek} setActiveWeek={setActiveWeek} toggleTask={toggleTask} goToWeek={goToWeek} />}
      {page==="knowledge"&&<KnowledgePage notes={notes} filteredNotes={filteredNotes} search={search} setSearch={setSearch} onDeleteNote={deleteNote} onAddNote={()=>setModal("note")} />}
      {page==="projects"&&<ProjectsPage projects={projects} onDeleteProject={deleteProject} setProjectStatus={setProjectStatus} onAddProject={()=>setModal("project")} />}
      {page==="resources"&&<ResourcesPage />}
      {page==="interview"&&<InterviewPage dsaDone={dsaDone} setDsaDone={setDsaDone} />}
      {page==="review"&&<ReviewPage review={review} setReview={setReview} goal={goal} setGoal={setGoal} onSave={()=>notify("Weekly review saved automatically")} />}
      {page==="settings"&&<SettingsPage theme={theme} setTheme={setTheme} session={session} syncStatus={syncStatus} syncMessage={syncMessage} signOut={signOut} signInWithGoogle={signInWithGoogle} goalPlan={goalPlan} setGoalPlan={setGoalPlan} completedWeeks={completedWeeks} weeksBehind={weeksBehind} projectedDate={projectedDate} exportData={exportData} importBackup={importBackup} />}

      </div><footer className="footer"><span>DEVLEARN <i>·</i> BUILT FOR CONSISTENT GROWTH</span><span>React · TypeScript · Local-first</span></footer>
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
      projectName={projectName}
      setProjectName={setProjectName}
      projectDescription={projectDescription}
      setProjectDescription={setProjectDescription}
      projectStack={projectStack}
      setProjectStack={setProjectStack}
      onAddNote={addNote}
      onAddProject={addProject}
    />
  </div>;
}