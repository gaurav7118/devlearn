import { useState } from "react";
import { supabase } from "../lib/supabase";
import { unifiedWeeks, unifiedWeeklyDetails, unifiedResourceLibrary, unifiedInterviewQuestions, dsaProblems, flagshipArchitecture, unifiedPhaseLabel, curriculumPhases } from "../data/unifiedCurriculum";
import { projectGuides } from "../data/projectGuides";
import DashboardPage from "../components/DashboardPage";
import RoadmapPage from "../pages/RoadmapPage";
import WorkspaceNavigation from "../components/WorkspaceNavigation";
import WorkspaceModal from "../components/WorkspaceModal";
import { useWorkspaceNavigation } from "../hooks/useWorkspaceNavigation";
import PageIntro from "../components/PageIntro";
import type { Week } from "../types";
import { formatDate } from "../lib/date";
import { useLearningProgress } from "../hooks/useLearningProgress";
import { useDailyQuote } from "../hooks/useDailyQuote";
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
  const exportData=()=>{const data={curriculumVersion:1,weeks,notes,projects,goal,goalPlan,review,dsaDone,exportedAt:new Date().toISOString()};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="devlearn-backup.json";a.click();URL.revokeObjectURL(url);};
  const notify=(msg:string)=>{setToast(msg);window.setTimeout(()=>setToast(""),2400);};
  const signInWithGoogle=async()=>{
    const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+import.meta.env.BASE_URL}});
    if(error)notify("Google sign-in failed: "+error.message);
  };
  const signOut=async()=>{
    const {error}=await supabase.auth.signOut();
    if(error)notify("Sign-out failed: "+error.message);
    else notify("Signed out. Your local copy is still available.");
  };
  const addNote=()=>{if(!noteTitle.trim())return;setNotes(p=>[{id:crypto.randomUUID(),title:noteTitle.trim(),body:noteBody.trim(),category:noteCategory,date:new Date().toLocaleDateString()},...p]);setNoteTitle("");setNoteBody("");setModal(null);notify("Knowledge note saved");};
  const addProject=()=>{if(!projectName.trim())return;setProjects(p=>[...p,{id:crypto.randomUUID(),name:projectName.trim(),description:projectDescription.trim(),stack:projectStack.trim(),status:"Planned"}]);setProjectName("");setProjectDescription("");setProjectStack("");setModal(null);notify("Project added");};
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
      {page==="knowledge"&&<><PageIntro eyebrow="YOUR SECOND BRAIN" title="Knowledge base" subtitle="Capture concepts, patterns, decisions and lessons as you learn." action={<button className="primary-btn" onClick={()=>setModal("note")}><Plus size={16}/> Add note</button>}/><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search notes, concepts or categories..."/></div><div className="note-grid">{filteredNotes.map(n=><article className="note-card" key={n.id}><div className="note-top"><span className="category-tag">{n.category}</span><button className="icon-btn subtle" onClick={()=>setNotes(p=>p.filter(x=>x.id!==n.id))} title="Delete note"><Trash2 size={15}/></button></div><h3>{n.title}</h3><p>{n.body}</p><small>{n.date}</small></article>)}{filteredNotes.length===0&&<div className="empty-state">No notes found. Add your first learning note.</div>}</div></>}
      {page==="projects"&&<><PageIntro eyebrow="LEARN BY SHIPPING" title="Build your portfolio" subtitle="Turn concepts into demonstrable engineering work." action={<button className="primary-btn" onClick={()=>setModal("project")}><Plus size={16}/> Add project</button>}/><div className="project-grid">{projects.map(p=>{const guide=projectGuides.find(g=>g.id===p.id);return <article className="project-card" key={p.id}><div className="project-icon"><Code2 size={21}/></div><div className="project-heading"><h3>{p.name}</h3><button className="icon-btn subtle" onClick={()=>setProjects(xs=>xs.filter(x=>x.id!==p.id))} aria-label={"Remove "+p.name}><Trash2 size={15}/></button></div><p>{p.description}</p><div className="stack-line">{p.stack}</div><div className="project-footer"><select value={p.status} onChange={e=>setProjectStatus(p.id,e.target.value)} aria-label={"Status for "+p.name}><option>Planned</option><option>In progress</option><option>Completed</option></select><span className="project-status-dot"/></div>{guide&&<details className="project-guide"><summary>View build plan and acceptance criteria</summary><p>{guide.outcome}</p>{guide.milestones.map((m,i)=><section key={i}><b>{m.title}</b><ol>{m.steps.map((step,j)=><li key={j}>{step}</li>)}</ol><b>Done when</b><ul>{m.acceptance.map((item,j)=><li key={j}>{item}</li>)}</ul></section>)}<b>Optional stretch goals</b><ul>{guide.stretch.map((item,i)=><li key={i}>{item}</li>)}</ul></details>}</article>})}</div><section className="panel" style={{padding:20,marginTop:22}}><h3>Flagship repository architecture</h3><p>Use this as the target monorepo structure for the Enterprise AI Knowledge Assistant.</p><pre style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7,background:"var(--surface-2, #111827)",padding:14,borderRadius:10}}>{flagshipArchitecture.map(x=>"├── "+x).join("\n")}</pre><p><b>Required engineering artefacts:</b> architecture diagram, ADRs, API contracts, database schema, evaluation dataset, security tests, performance report, CI/CD and deployment runbook.</p></section></>}
      {page==="resources"&&<><PageIntro eyebrow="CURATED LEARNING" title="Resources & references" subtitle="A combined library of official docs and practical resources aligned to the unified curriculum."/><div className="resource-grid">{unifiedResourceLibrary.map((r,i)=><a className="resource-card" href={r.url} target="_blank" rel="noreferrer" key={i}><div className="resource-icon"><BookOpen size={19}/></div><div className="resource-content"><span className="category-tag">{r.kind}</span><h3>{r.title}</h3><p>{r.note}</p></div><ExternalLink size={15}/></a>)}</div><div className="info-banner"><CircleHelp size={18}/><span>Start with official documentation and build something small after each topic. Add your own links as you discover useful material.</span></div></>}
      {page==="interview"&&<><PageIntro eyebrow="CAREER READINESS" title="Interview preparation" subtitle="Practice explaining programming, backend, AI, architecture and production trade-offs as you progress."/><div className="interview-banner"><div className="interview-icon"><BrainCircuit size={25}/></div><div><h3>Think like a strong software and AI engineer.</h3><p>Don't just memorize definitions. Explain decisions, failure modes, trade-offs and how you would measure success.</p></div></div><div className="question-list">{unifiedInterviewQuestions.map((q,i)=><details className="question-card" key={i}><summary><span className="q-number">{String(i+1).padStart(2,"0")}</span><span><b>{q.category}</b><small>{q.question}</small></span><ChevronDown size={17}/></summary><div className="answer-hint"><b>What a strong answer should cover</b><p>{q.strongAnswer}</p></div></details>)}</div>
        <section className="panel" style={{padding:20,marginTop:22}}>
          <div className="panel-head"><div><h3>DSA practice — {dsaProblems.length} problems</h3><p>One or two problems per week; revise patterns before interviews.</p></div><b>{dsaDone.length}/{dsaProblems.length}</b></div>
          <div className="progress-track"><span style={{width:(dsaDone.length/dsaProblems.length*100)+"%"}}/></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",gap:8,marginTop:16}}>
            {dsaProblems.map((p,i)=><label key={p} className="task-row" style={{display:"flex",alignItems:"center",gap:9}}><input type="checkbox" checked={dsaDone.includes(p)} onChange={e=>setDsaDone(old=>e.target.checked?[...old,p]:old.filter(x=>x!==p))}/><span>{String(i+1).padStart(2,"0")}. {p}</span></label>)}
          </div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}><a className="secondary-btn" href="https://neetcode.io/roadmap" target="_blank" rel="noreferrer">NeetCode roadmap <ExternalLink size={14}/></a><a className="secondary-btn" href="https://leetcode.com/" target="_blank" rel="noreferrer">LeetCode <ExternalLink size={14}/></a></div>
        </section></>}
      {page==="review"&&<><PageIntro eyebrow="REFLECT & IMPROVE" title="Weekly review" subtitle="A five-minute review helps you choose a realistic next step — no fixed study days required."/><div className="review-layout"><section className="panel review-form"><div className="review-field"><label>What did you accomplish this week?</label><textarea value={review.wins} onChange={e=>setReview({...review,wins:e.target.value})} placeholder="Topics learned, tasks completed, things shipped..."/></div><div className="review-field"><label>What blocked or slowed you down?</label><textarea value={review.blockers} onChange={e=>setReview({...review,blockers:e.target.value})} placeholder="Confusing concepts, time constraints, technical blockers..."/></div><div className="review-field"><label>What is your one priority for next week?</label><textarea value={review.next} onChange={e=>setReview({...review,next:e.target.value})} placeholder="Be specific and realistic..."/></div><button className="primary-btn" onClick={()=>notify("Weekly review saved automatically")}>Save weekly review <Check size={15}/></button></section><aside className="panel review-side"><div className="review-icon"><CalendarDays size={20}/></div><h3>Your weekly commitment</h3><p>Aim for 3–5 hours in a week when possible. You do not need to study every day; use two or three flexible sessions and adjust around work and life.</p><div className="goal-setting"><label>Weekly time goal</label><select value={goal} onChange={e=>setGoal(e.target.value)}>{["2 hours","3 hours","4 hours","5 hours","6 hours"].map(x=><option key={x}>{x}</option>)}</select></div><div className="time-split"><span>Flexible session idea (choose any days)</span><b>Session 1 · 45–60m learn the concept</b><b>Session 2 · 60–90m implement the core task</b><b>Session 3 · 60–90m test, improve and document</b><b>Optional · 15–20m weekly reflection</b></div></aside></div></>}
      {page==="settings"&&<><PageIntro eyebrow="PREFERENCES & DATA" title="Settings" subtitle="Manage your account, cloud sync and local backup."/><div className="settings-grid"><section className="panel settings-card"><div className="settings-symbol"><Target size={20}/></div><h3>Learning profile</h3><p>Senior Software Engineer → AI Engineering</p><div className="setting-row"><span>Experience</span><b>7 years</b></div><div className="setting-row"><span>Current stack</span><b>React · Node · TypeScript</b></div><div className="setting-row"><span>Python level</span><b>Basic</b></div><div className="setting-row"><span>Target</span><b>Product-based companies</b></div></section><section className="panel settings-card"><div className="settings-symbol"><Cloud size={20}/></div><h3>Cloud sync</h3><p>{session ? "Signed in as "+(session.user.email||"your Google account") : "Sign in with Google to sync progress across your laptop and iPhone."}</p>{session?<><div className={"sync-detail "+syncStatus}>{syncStatus==="synced"?"Your progress is backed up in the cloud.":syncStatus==="syncing"?"Sync in progress…":syncStatus==="offline"?"Offline — changes remain saved on this device.":syncStatus==="error"?"Sync needs attention.":"Using local storage."}</div><button className="secondary-btn" onClick={signOut}><LogOut size={15}/> Sign out</button></>:<button className="primary-btn" onClick={signInWithGoogle}><Cloud size={16}/> Sign in with Google</button>}<div className="setting-note">{syncMessage||"Your browser keeps a local copy. Cloud sync adds a private backup tied to your account."}</div></section><section className="panel settings-card"><div className="settings-symbol"><Target size={20}/></div><h3>Six-month learning goal</h3><p>Adjust these dates when personal commitments change your plan. Your completed tasks are never reset.</p><div className="goal-date-fields"><label>Start date<input type="date" value={goalPlan.startDate} onChange={e=>setGoalPlan(p=>({...p,startDate:e.target.value}))}/></label><label>Target completion date<input type="date" value={goalPlan.targetDate} min={goalPlan.startDate} onChange={e=>setGoalPlan(p=>({...p,targetDate:e.target.value}))}/></label></div><div className="setting-note">{completedWeeks} of 24 curriculum weeks completed · {weeksBehind} week(s) behind original pace · projected finish {projectedDate}.</div></section><section className="panel settings-card"><div className="settings-symbol"><Download size={20}/></div><h3>Data & backup</h3><p>Export all your progress, notes, projects and review as a JSON file.</p><button className="primary-btn" onClick={exportData}><Download size={16}/> Export backup</button><div className="setting-note">Keep an occasional JSON backup as an extra safety net.</div></section></div></>}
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