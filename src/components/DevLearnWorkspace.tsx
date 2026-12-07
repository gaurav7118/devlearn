import { useState } from "react";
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
import WorkspaceNavigation from "../components/WorkspaceNavigation";
import WorkspaceModal from "../components/WorkspaceModal";
import { useWorkspaceNavigation } from "../hooks/useWorkspaceNavigation";
import PageIntro from "../components/PageIntro";
import type { Week } from "../types";
import { formatDate } from "../lib/date";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { useDailyQuote } from "../hooks/useDailyQuote";
import { createBackupPayload, createNote, createProject } from "../lib/workspaceActions";
import { ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Check, ChevronDown, ChevronLeft, CircleHelp, Cloud, Code2, Download, ExternalLink, FileText, FolderKanban, Github, GraduationCap, Home, LayoutDashboard, Lightbulb, LogOut, Menu, Plus, Search, Settings, Target, Trash2, X } from "lucide-react";

const nav = [{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"knowledge",label:"Knowledge base",icon:BookOpen},{id:"projects",label:"Projects",icon:FolderKanban},{id:"resources",label:"Resources",icon:FileText},{id:"interview",label:"Interview prep",icon:BrainCircuit},{id:"review",label:"Weekly review",icon:CalendarDays},{id:"settings",label:"Settings",icon:Settings}];
export default function DevLearnWorkspace() {
  const {
    page,
    setPage,
    goToPage,
    mobileMoreOpen,
    setMobileMoreOpen,
  } = useWorkspaceNavigation();
  const {
    weeks, setWeeks, notes, setNotes, projects, setProjects, goal, setGoal,
    goalPlan, setGoalPlan, review, setReview, dsaDone, setDsaDone,
    session, authLoading, syncStatus, syncMessage, allTasks, completed,
    progress, completedWeeks, weeksBehind, projectedDate, nextTasks,
    toggleTask, setProjectStatus,
  } = useLearningProgress();
  const [activeWeek,setActiveWeek]=useState(1);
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
  const exportData=()=>{const data=createBackupPayload({weeks,notes,projects,goal,goalPlan,review,dsaDone},new Date().toISOString());const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="devlearn-backup.json";a.click();URL.revokeObjectURL(url);};
  const notify=(msg:string)=>{setToast(msg);window.setTimeout(()=>setToast(""),2400);};
  const signInWithGoogle=async()=>{
    try { const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+import.meta.env.BASE_URL}}); if(error)notify("Google sign-in failed: "+error.message); }
    catch(error) { notify("Google sign-in failed: "+(error instanceof Error ? error.message : "Unexpected error")); }
  };
  const signOut=async()=>{
    try { const {error}=await supabase.auth.signOut(); if(error)notify("Sign-out failed: "+error.message); else notify("Signed out. Your local copy is still available."); }
    catch(error) { notify("Sign-out failed: "+(error instanceof Error ? error.message : "Unexpected error")); }
  };
  const addNote=()=>{if(!noteTitle.trim())return;setNotes(p=>[createNote({id:crypto.randomUUID(),title:noteTitle,body:noteBody,category:noteCategory,date:new Date().toLocaleDateString()}),...p]);setNoteTitle("");setNoteBody("");setModal(null);notify("Knowledge note saved");};
  const addProject=()=>{if(!projectName.trim())return;setProjects(p=>[...p,createProject({id:crypto.randomUUID(),name:projectName,description:projectDescription,stack:projectStack})]);setProjectName("");setProjectDescription("");setProjectStack("");setModal(null);notify("Project added");};
  const { dailyQuote, refreshQuote } = useDailyQuote();
  const current=weeks.find((week)=>week.week===activeWeek) ?? weeks[0];
  const pageTitle = nav.find((item) => item.id === page)?.label ?? "Overview";
  const weekLabel=(n:number)=>unifiedPhaseLabel(n);
  return <div className="app-shell">
    <WorkspaceNavigation page={page} goal={goal} mobileMoreOpen={mobileMoreOpen} setMobileMoreOpen={setMobileMoreOpen} onNavigate={goToPage} />
    <main className="main"><header className="topbar"><div className="crumb">{page!=="overview"&&<button className="back-to-home" onClick={()=>goToPage("overview")} aria-label="Back to overview"><ChevronLeft size={17}/><span>Back</span></button>}<span className="crumb-context">Workspace <i>/</i> {pageTitle}</span></div><div className="top-actions"><div className="week-pill"><span className="live-dot"/> Unified 24-week plan</div><span className={"sync-pill "+syncStatus} title={syncMessage}><Cloud size={14}/>{syncStatus==="local"?"Local only":syncStatus==="syncing"?"Syncing…":syncStatus==="synced"?"Synced":syncStatus==="offline"?"Offline":"Sync issue"}</span>{authLoading?null:session?<button className="auth-action" onClick={signOut} title={session.user.email||"Sign out"}><LogOut size={15}/><span>Sign out</span></button>:<button className="auth-action" onClick={signInWithGoogle}><Cloud size={15}/><span>Sign in to sync</span></button>}<button className="icon-btn" title="Export backup" onClick={exportData}><Download size={17}/></button><div className="avatar small">G</div></div></header>
      <div className="content">
      {page==="overview"&&<DashboardPage dailyQuote={dailyQuote} refreshQuote={()=>refreshQuote(true)} progress={progress} completed={completed} allTasks={allTasks} goal={goal} projects={projects} completedWeeks={completedWeeks} weeksBehind={weeksBehind} goalPlan={goalPlan} projectedDate={projectedDate} formatDate={formatDate} curriculumPhases={curriculumPhases} weeks={weeks} nextTasks={nextTasks} setActiveWeek={setActiveWeek} setPage={setPage} />}
      {page==="roadmap"&&<RoadmapPage weeks={weeks} activeWeek={activeWeek} setActiveWeek={setActiveWeek} toggleTask={toggleTask} goToWeek={goToWeek} />}
      {page==="knowledge"&&<KnowledgePage notes={notes} filteredNotes={filteredNotes} search={search} setSearch={setSearch} setNotes={setNotes} onAddNote={()=>setModal("note")} />}
      {page==="projects"&&<ProjectsPage projects={projects} setProjects={setProjects} setProjectStatus={setProjectStatus} onAddProject={()=>setModal("project")} />}
      {page==="resources"&&<ResourcesPage />}
      {page==="interview"&&<InterviewPage dsaDone={dsaDone} setDsaDone={setDsaDone} />}
      {page==="review"&&<ReviewPage review={review} setReview={setReview} goal={goal} setGoal={setGoal} onSave={()=>notify("Weekly review saved automatically")} />}
      {page==="settings"&&<SettingsPage session={session} syncStatus={syncStatus} syncMessage={syncMessage} signOut={signOut} signInWithGoogle={signInWithGoogle} goalPlan={goalPlan} setGoalPlan={setGoalPlan} completedWeeks={completedWeeks} weeksBehind={weeksBehind} projectedDate={projectedDate} exportData={exportData} />}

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