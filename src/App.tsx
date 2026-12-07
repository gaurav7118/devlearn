import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { weeklyDetails, resourceLibrary, interviewQuestions, dsaProblems, flagshipArchitecture } from "./data/learningPlan";
import { Activity, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Check, ChevronDown, ChevronLeft, CircleHelp, Cloud, Code2, Download, ExternalLink, FileText, FolderKanban, Gauge, Github, GraduationCap, Home, LayoutDashboard, Lightbulb, ListChecks, LogOut, Menu, Plus, Search, Settings, Target, Trash2, Trophy, X } from "lucide-react";

type Task = { id: string; title: string; done: boolean };
type Week = { week: number; title: string; focus: string; tasks: Task[] };
type Note = { id: string; title: string; category: string; body: string; date: string };
type Project = { id: string; name: string; description: string; status: string; stack: string };
const initialWeeks: Week[] = [
  { week: 1, title: "Python foundations for engineers", focus: "Refresh Python, typing, environments and clean code.", tasks: [{id:"w1a",title:"Complete Python syntax, collections and comprehensions",done:false},{id:"w1b",title:"Practice typing, dataclasses and error handling",done:false},{id:"w1c",title:"Build a CLI habit tracker with tests",done:false}] },
  { week: 2, title: "Async Python and tooling", focus: "Become productive with modern Python workflows.", tasks: [{id:"w2a",title:"Learn venv, pip, uv and project structure",done:false},{id:"w2b",title:"Practice asyncio, httpx and Pydantic",done:false},{id:"w2c",title:"Publish a typed API client to GitHub",done:false}] },
  { week: 3, title: "ML and AI fundamentals", focus: "Understand model behavior before using frameworks.", tasks: [{id:"w3a",title:"Study tokens, embeddings and transformers",done:false},{id:"w3b",title:"Explore inference parameters and context windows",done:false},{id:"w3c",title:"Write a short explainer with diagrams",done:false}] },
  { week: 4, title: "Model APIs", focus: "Integrate hosted LLMs reliably.", tasks: [{id:"w4a",title:"Call an LLM API from Python",done:false},{id:"w4b",title:"Add streaming, retries and structured output",done:false},{id:"w4c",title:"Build a small AI endpoint with FastAPI",done:false}] },
  { week: 5, title: "Prompt and context engineering", focus: "Design reliable prompts and context flows.", tasks: [{id:"w5a",title:"Practice system prompts and few-shot examples",done:false},{id:"w5b",title:"Compare prompt versions with a small eval set",done:false},{id:"w5c",title:"Document prompt patterns and failure modes",done:false}] },
  { week: 6, title: "Structured outputs and tools", focus: "Make models useful inside real applications.", tasks: [{id:"w6a",title:"Use schemas and function/tool calling",done:false},{id:"w6b",title:"Implement validation and safe tool boundaries",done:false},{id:"w6c",title:"Build a tool-using assistant",done:false}] },
  { week: 7, title: "Embeddings and vector search", focus: "Understand semantic retrieval.", tasks: [{id:"w7a",title:"Generate and compare embeddings",done:false},{id:"w7b",title:"Try cosine similarity and vector indexes",done:false},{id:"w7c",title:"Build semantic search over personal notes",done:false}] },
  { week: 8, title: "RAG foundations", focus: "Build retrieval-augmented generation end to end.", tasks: [{id:"w8a",title:"Implement document ingestion and chunking",done:false},{id:"w8b",title:"Add retrieval, citations and source metadata",done:false},{id:"w8c",title:"Evaluate answer quality and retrieval misses",done:false}] },
  { week: 9, title: "RAG quality", focus: "Improve relevance, grounding and observability.", tasks: [{id:"w9a",title:"Experiment with chunk sizes and overlap",done:false},{id:"w9b",title:"Add reranking and hybrid search",done:false},{id:"w9c",title:"Create a repeatable RAG evaluation set",done:false}] },
  { week: 10, title: "AI application architecture", focus: "Design maintainable AI-enabled systems.", tasks: [{id:"w10a",title:"Study latency, cost and caching trade-offs",done:false},{id:"w10b",title:"Add queues and background processing",done:false},{id:"w10c",title:"Write an architecture decision record",done:false}] },
  { week: 11, title: "Agents and workflows", focus: "Know when to use deterministic workflows vs agents.", tasks: [{id:"w11a",title:"Learn agent loops, state and tool routing",done:false},{id:"w11b",title:"Add checkpoints and human approval",done:false},{id:"w11c",title:"Build a bounded research workflow",done:false}] },
  { week: 12, title: "Capstone 1 — Knowledge assistant", focus: "Ship a useful RAG application.", tasks: [{id:"w12a",title:"Define scope, architecture and acceptance tests",done:false},{id:"w12b",title:"Build ingestion, retrieval and chat UI",done:false},{id:"w12c",title:"Deploy, document and record a demo",done:false}] },
  { week: 13, title: "Production backend patterns", focus: "Harden services for real workloads.", tasks: [{id:"w13a",title:"Review API design, auth and rate limits",done:false},{id:"w13b",title:"Add structured logs, metrics and tracing",done:false},{id:"w13c",title:"Load test and document bottlenecks",done:false}] },
  { week: 14, title: "AI safety and security", focus: "Protect users, data and tool execution.", tasks: [{id:"w14a",title:"Study prompt injection and data leakage",done:false},{id:"w14b",title:"Implement input/output guardrails",done:false},{id:"w14c",title:"Threat-model your capstone",done:false}] },
  { week: 15, title: "Evaluation and testing", focus: "Measure quality systematically.", tasks: [{id:"w15a",title:"Build golden datasets and regression tests",done:false},{id:"w15b",title:"Evaluate relevance, groundedness and latency",done:false},{id:"w15c",title:"Add CI checks for AI behavior",done:false}] },
  { week: 16, title: "Fine-tuning and model selection", focus: "Understand adaptation and trade-offs.", tasks: [{id:"w16a",title:"Compare prompting, RAG and fine-tuning",done:false},{id:"w16b",title:"Study open vs hosted model trade-offs",done:false},{id:"w16c",title:"Write a model selection scorecard",done:false}] },
  { week: 17, title: "Frontend AI experiences", focus: "Build polished AI product interfaces.", tasks: [{id:"w17a",title:"Implement streaming chat UX",done:false},{id:"w17b",title:"Handle retries, cancellation and optimistic UI",done:false},{id:"w17c",title:"Add citations, feedback and history",done:false}] },
  { week: 18, title: "Data pipelines", focus: "Make ingestion robust and repeatable.", tasks: [{id:"w18a",title:"Design ingestion jobs and idempotency",done:false},{id:"w18b",title:"Add document versioning and re-indexing",done:false},{id:"w18c",title:"Monitor pipeline failures",done:false}] },
  { week: 19, title: "Cloud and deployment", focus: "Ship AI services with operational confidence.", tasks: [{id:"w19a",title:"Containerize API and worker",done:false},{id:"w19b",title:"Deploy with secrets and environment config",done:false},{id:"w19c",title:"Add health checks and rollback notes",done:false}] },
  { week: 20, title: "System design for AI", focus: "Prepare architecture discussions.", tasks: [{id:"w20a",title:"Design scalable chat and RAG systems",done:false},{id:"w20b",title:"Estimate token cost, throughput and capacity",done:false},{id:"w20c",title:"Practice one system design interview",done:false}] },
  { week: 21, title: "Capstone 2 — AI feature in a product", focus: "Integrate AI into a realistic full-stack product.", tasks: [{id:"w21a",title:"Choose user problem and define success metrics",done:false},{id:"w21b",title:"Build React + Node + Python AI workflow",done:false},{id:"w21c",title:"Add tests, analytics and documentation",done:false}] },
  { week: 22, title: "Senior engineering depth", focus: "Demonstrate ownership and technical leadership.", tasks: [{id:"w22a",title:"Review distributed systems fundamentals",done:false},{id:"w22b",title:"Write trade-off analysis for key decisions",done:false},{id:"w22c",title:"Prepare a technical deep-dive presentation",done:false}] },
  { week: 23, title: "Interview preparation", focus: "Connect hands-on work to interview narratives.", tasks: [{id:"w23a",title:"Practice coding and backend fundamentals",done:false},{id:"w23b",title:"Practice AI/LLM and system design questions",done:false},{id:"w23c",title:"Prepare STAR stories and project walkthroughs",done:false}] },
  { week: 24, title: "Portfolio and job readiness", focus: "Polish proof of work and close learning gaps.", tasks: [{id:"w24a",title:"Polish READMEs, diagrams and demo videos",done:false},{id:"w24b",title:"Update resume and LinkedIn with measurable impact",done:false},{id:"w24c",title:"Run mock interviews and final gap review",done:false}] }
];
const starterNotes: Note[] = [
  {id:"n1",title:"RAG — the mental model",category:"AI Engineering",body:"Retrieval-Augmented Generation combines a retrieval step with generation. Retrieve relevant, permission-filtered context first; then ask the model to answer using that context. Track retrieval quality separately from answer quality.",date:"Starter note"},
  {id:"n2",title:"LLM production checklist",category:"Engineering",body:"Timeouts, retries with backoff, rate limits, token budgets, streaming, structured logs, tracing, caching, fallback models, secrets management, PII handling and evaluation should be considered before production.",date:"Starter note"},
  {id:"n3",title:"Prompt injection",category:"AI Safety",body:"Treat retrieved documents and user-provided content as untrusted data, not instructions. Keep tools least-privileged, validate arguments server-side, isolate secrets and require human approval for consequential actions.",date:"Starter note"}
];
const starterProjects: Project[] = [
  {id:"p1",name:"Personal Knowledge Assistant",description:"RAG assistant over notes and documents with citations and an evaluation set.",status:"Planned",stack:"React · FastAPI · embeddings · vector DB"},
  {id:"p2",name:"AI Product Feature",description:"A production-style AI feature integrated into a full-stack application.",status:"Planned",stack:"React · Node.js · TypeScript · Python"},
  {id:"p3",name:"GitHub Engineering Agent",description:"A bounded agent that reads repository context, proposes changes, runs checks and opens a human-reviewed pull request.",status:"Planned",stack:"TypeScript · Python · LangGraph · MCP · GitHub API"}
];
const nav = [{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"knowledge",label:"Knowledge base",icon:BookOpen},{id:"projects",label:"Projects",icon:FolderKanban},{id:"resources",label:"Resources",icon:FileText},{id:"interview",label:"Interview prep",icon:BrainCircuit},{id:"review",label:"Weekly review",icon:CalendarDays},{id:"settings",label:"Settings",icon:Settings}];
const load = <T,>(key:string, fallback:T):T => { try { const raw=localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };
type ProgressSnapshot = { weeks: Week[]; notes: Note[]; projects: Project[]; goal: string; review: {wins:string;blockers:string;next:string}; dsaDone: string[] };
const readProgress = (): ProgressSnapshot => ({
  weeks: load("devlearn-weeks", initialWeeks), notes: load("devlearn-notes", starterNotes),
  projects: load("devlearn-projects", starterProjects), goal: load("devlearn-goal", "5 hours"),
  review: load("devlearn-review", {wins:"",blockers:"",next:""}), dsaDone: load("devlearn-dsa-done", []),
});
const mergeProgress = (local: ProgressSnapshot, cloud: ProgressSnapshot): ProgressSnapshot => {
  const weeksById = new Map<number, Week>();
  [...cloud.weeks, ...local.weeks].forEach((week) => {
    const existing = weeksById.get(week.week);
    if (!existing) { weeksById.set(week.week, week); return; }
    const tasks = new Map(existing.tasks.map((task) => [task.id, task]));
    week.tasks.forEach((task) => { const old = tasks.get(task.id); tasks.set(task.id, old ? {...old,...task,done:old.done||task.done} : task); });
    weeksById.set(week.week, {...existing,...week,tasks:[...tasks.values()]});
  });
  const mergeById = <T extends {id:string}>(a:T[], b:T[]) => {
    const map = new Map<string,T>();
    [...a,...b].forEach((item) => map.set(item.id,{...map.get(item.id),...item}));
    return [...map.values()];
  };
  return {
    weeks:[...weeksById.values()].sort((a,b)=>a.week-b.week),
    notes:mergeById(cloud.notes,local.notes), projects:mergeById(cloud.projects,local.projects),
    goal:local.goal||cloud.goal||"5 hours",
    review:{wins:local.review.wins||cloud.review.wins||"",blockers:local.review.blockers||cloud.review.blockers||"",next:local.review.next||cloud.review.next||""},
    dsaDone:[...new Set([...cloud.dsaDone,...local.dsaDone])],
  };
};
export default function App() {
  const [page,setPage]=useState("overview");
  const [mobileMoreOpen,setMobileMoreOpen]=useState(false);
  const [weeks,setWeeks]=useState<Week[]>(()=>load("devlearn-weeks",initialWeeks));
  const [notes,setNotes]=useState<Note[]>(()=>load("devlearn-notes",starterNotes));
  const [projects,setProjects]=useState<Project[]>(()=>load("devlearn-projects",starterProjects));
  const [activeWeek,setActiveWeek]=useState(1);
  const [search,setSearch]=useState("");
  const [modal,setModal]=useState<"note"|"project"|null>(null);
  const [noteTitle,setNoteTitle]=useState(""); const [noteBody,setNoteBody]=useState(""); const [noteCategory,setNoteCategory]=useState("AI Engineering");
  const [projectName,setProjectName]=useState(""); const [projectDescription,setProjectDescription]=useState(""); const [projectStack,setProjectStack]=useState("");
  const [goal,setGoal]=useState(()=>load("devlearn-goal","5 hours"));
  const [review,setReview]=useState(()=>load("devlearn-review",{wins:"",blockers:"",next:""}));
  const [toast,setToast]=useState("");
  const [dsaDone,setDsaDone]=useState<string[]>(()=>load("devlearn-dsa-done",[]));
  const [session,setSession]=useState<Session|null>(null);
  const [authLoading,setAuthLoading]=useState(true);
  const [syncStatus,setSyncStatus]=useState<"local"|"syncing"|"synced"|"offline"|"error">("local");
  const [syncMessage,setSyncMessage]=useState("");
  const cloudReadyRef=useRef(false);
  const syncBusyRef=useRef(false);
  const syncTimerRef=useRef<number|undefined>(undefined);
  const applyProgress=(data:ProgressSnapshot)=>{
    setWeeks(data.weeks);setNotes(data.notes);setProjects(data.projects);setGoal(data.goal);setReview(data.review);setDsaDone(data.dsaDone);
    localStorage.setItem("devlearn-weeks",JSON.stringify(data.weeks));
    localStorage.setItem("devlearn-notes",JSON.stringify(data.notes));
    localStorage.setItem("devlearn-projects",JSON.stringify(data.projects));
    localStorage.setItem("devlearn-goal",JSON.stringify(data.goal));
    localStorage.setItem("devlearn-review",JSON.stringify(data.review));
    localStorage.setItem("devlearn-dsa-done",JSON.stringify(data.dsaDone));
  };
  useEffect(()=>{
    let active=true;
    supabase.auth.getSession().then(({data})=>{if(active){setSession(data.session);setAuthLoading(false);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setAuthLoading(false);});
    return ()=>{active=false;subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    const userId=session?.user.id;
    if(!userId){cloudReadyRef.current=false;setSyncStatus("local");setSyncMessage("");return;}
    let cancelled=false;cloudReadyRef.current=false;setSyncStatus("syncing");setSyncMessage("Loading cloud progress…");
    (async()=>{
      const local=readProgress();
      const {data,error}=await supabase.from("user_progress").select("data").eq("user_id",userId).maybeSingle();
      if(cancelled)return;
      if(error){setSyncStatus("error");setSyncMessage(error.message);return;}
      const remote=data?.data as ProgressSnapshot|undefined;
      const merged=remote?mergeProgress(local,remote):local;
      applyProgress(merged);
      const {error:saveError}=await supabase.from("user_progress").upsert({user_id:userId,data:merged,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      if(cancelled)return;
      if(saveError){setSyncStatus("error");setSyncMessage(saveError.message);return;}
      cloudReadyRef.current=true;setSyncStatus(navigator.onLine?"synced":"offline");
      setSyncMessage(remote?"Cloud and this device were safely merged.":"This device's progress was backed up to your cloud account.");
    })().catch((e)=>{if(!cancelled){setSyncStatus("error");setSyncMessage(e instanceof Error?e.message:"Cloud sync failed.");}});
    return ()=>{cancelled=true;};
  },[session?.user.id]);
  useEffect(()=>{
    const userId=session?.user.id;
    if(!userId||!cloudReadyRef.current)return;
    window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current=window.setTimeout(async()=>{
      if(syncBusyRef.current)return;
      syncBusyRef.current=true;setSyncStatus("syncing");
      const snapshot:ProgressSnapshot={weeks,notes,projects,goal,review,dsaDone};
      const {error}=await supabase.from("user_progress").upsert({user_id:userId,data:snapshot,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      syncBusyRef.current=false;
      if(error){setSyncStatus(navigator.onLine?"error":"offline");setSyncMessage(error.message);}
      else{setSyncStatus(navigator.onLine?"synced":"offline");setSyncMessage("All changes saved to your account.");}
    },900);
    return ()=>window.clearTimeout(syncTimerRef.current);
  },[weeks,notes,projects,goal,review,dsaDone,session?.user.id]);
  useEffect(()=>{
    const refresh=async()=>{
      const userId=session?.user.id;
      if(!userId||!cloudReadyRef.current||syncBusyRef.current||!navigator.onLine)return;
      syncBusyRef.current=true;
      const {data,error}=await supabase.from("user_progress").select("data").eq("user_id",userId).maybeSingle();
      if(!error&&data?.data){
        const merged=mergeProgress({weeks,notes,projects,goal,review,dsaDone},data.data as ProgressSnapshot);
        applyProgress(merged);
        await supabase.from("user_progress").upsert({user_id:userId,data:merged,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      }
      syncBusyRef.current=false;
      if(error){setSyncStatus("error");setSyncMessage(error.message);}
    };
    window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
    const online=()=>{setSyncStatus("syncing");refresh();};const offline=()=>setSyncStatus("offline");
    window.addEventListener("online",online);window.addEventListener("offline",offline);
    return ()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("online",online);window.removeEventListener("offline",offline);};
  },[session?.user.id,weeks,notes,projects,goal,review,dsaDone]);
  useEffect(()=>{localStorage.setItem("devlearn-weeks",JSON.stringify(weeks));},[weeks]);
  useEffect(()=>{localStorage.setItem("devlearn-notes",JSON.stringify(notes));},[notes]);
  useEffect(()=>{localStorage.setItem("devlearn-projects",JSON.stringify(projects));},[projects]);
  useEffect(()=>{localStorage.setItem("devlearn-goal",JSON.stringify(goal));},[goal]);
  useEffect(()=>{localStorage.setItem("devlearn-review",JSON.stringify(review));},[review]);
  useEffect(()=>{localStorage.setItem("devlearn-dsa-done",JSON.stringify(dsaDone));},[dsaDone]);
  useEffect(()=>{setProjects(prev=>prev.some(p=>p.id==="p3")?prev:[...prev,starterProjects[2]]);},[]);
  const allTasks=weeks.flatMap(w=>w.tasks); const completed=allTasks.filter(t=>t.done).length; const progress=Math.round(completed/allTasks.length*100);
  const current=weeks.find(w=>w.week===activeWeek)!;
  const filteredNotes=notes.filter(n=>(n.title+" "+n.body+" "+n.category).toLowerCase().includes(search.toLowerCase()));
  const weekProgress=(w:Week)=>Math.round(w.tasks.filter(t=>t.done).length/w.tasks.length*100);
  const toggleTask=(weekNo:number,taskId:string)=>setWeeks(prev=>prev.map(w=>w.week===weekNo?{...w,tasks:w.tasks.map(t=>t.id===taskId?{...t,done:!t.done}:t)}:w));
  const exportData=()=>{const data={weeks,notes,projects,goal,review,dsaDone,exportedAt:new Date().toISOString()};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="devlearn-backup.json";a.click();URL.revokeObjectURL(url);};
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
  const setProjectStatus=(id:string,status:string)=>setProjects(p=>p.map(x=>x.id===id?{...x,status}:x));
  const pageTitle=nav.find(n=>n.id===page)?.label??"Overview";
  const goToPage=(next:string)=>{setPage(next);setMobileMoreOpen(false);};
  const primaryMobileNav=[{id:"overview",label:"Home",icon:Home},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"knowledge",label:"Notes",icon:BookOpen},{id:"projects",label:"Projects",icon:FolderKanban}];
  const secondaryMobileNav=nav.filter(n=>!primaryMobileNav.some(p=>p.id===n.id));
  const nextTasks=weeks.flatMap(w=>w.tasks.filter(t=>!t.done).map(t=>({...t,week:w.week}))).slice(0,4);
  const weekLabel=(n:number)=>n<=4?"Python & foundations":n<=8?"LLM apps & RAG":n<=12?"Agents & capstone":n<=16?"Production AI":n<=20?"Full-stack & cloud":"Portfolio & interviews";
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><BrainCircuit size={21}/></div><div><strong>DevLearn</strong><small>YOUR LEARNING OS</small></div></div>
      <div className="profile"><div className="avatar">G</div><div><b>Gaurav</b><span>Senior AI Engineer track</span></div><ChevronDown size={15}/></div>
      <div className="nav-label">WORKSPACE</div><nav>{nav.map(n=><button key={n.id} className={page===n.id?"nav-item active":"nav-item"} onClick={()=>setPage(n.id)}><n.icon size={17}/><span>{n.label}</span>{n.id==="roadmap"&&<em>24w</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="goal-card"><div className="goal-icon"><Target size={17}/></div><b>Weekly learning goal</b><strong>{goal}</strong><span>Small consistent steps add up.</span></div><a className="github-link" href="https://github.com/gaurav7118/devlearn" target="_blank" rel="noreferrer"><Github size={16}/> GitHub repository <ExternalLink size={13}/></a></div>
    </aside>
    <main className="main"><header className="topbar"><div className="crumb">{page!=="overview"&&<button className="back-to-home" onClick={()=>goToPage("overview")} aria-label="Back to overview"><ChevronLeft size={17}/><span>Back</span></button>}<span className="crumb-context">Workspace <i>/</i> {pageTitle}</span></div><div className="top-actions"><div className="week-pill"><span className="live-dot"/> 6-month learning plan</div><span className={"sync-pill "+syncStatus} title={syncMessage}><Cloud size={14}/>{syncStatus==="local"?"Local only":syncStatus==="syncing"?"Syncing…":syncStatus==="synced"?"Synced":syncStatus==="offline"?"Offline":"Sync issue"}</span>{authLoading?null:session?<button className="auth-action" onClick={signOut} title={session.user.email||"Sign out"}><LogOut size={15}/><span>Sign out</span></button>:<button className="auth-action" onClick={signInWithGoogle}><Cloud size={15}/><span>Sign in to sync</span></button>}<button className="icon-btn" title="Export backup" onClick={exportData}><Download size={17}/></button><div className="avatar small">G</div></div></header>
      <div className="content">
      {page==="overview"&&<><div className="welcome-row"><div><div className="eyebrow">MONDAY MINDSET <span>✦</span></div><h1>Build your next level.</h1><p>Your path from senior full-stack engineer to AI engineering specialist.</p></div><div className="date-chip"><CalendarDays size={16}/> 24-week roadmap</div></div>
        <section className="hero-card"><div className="hero-copy"><div className="hero-tag"><span/> YOUR LEARNING JOURNEY</div><h2>Make AI your<br/><span>engineering edge.</span></h2><p>Turn 7 years of software experience into practical AI engineering depth — one focused week at a time.</p><button className="primary-btn" onClick={()=>setPage("roadmap")}>Continue learning <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orb-core"><BrainCircuit size={42}/></div><div className="float-chip chip-a"><Code2 size={14}/> Code</div><div className="float-chip chip-b"><Activity size={14}/> Build</div><div className="float-chip chip-c"><Lightbulb size={14}/> Learn</div></div></section>
        <div className="stats-grid"><Stat icon={<Gauge/>} label="Overall progress" value={progress+"%"} sub={completed+" of "+allTasks.length+" tasks done"} color="purple"/><Stat icon={<ListChecks/>} label="Tasks completed" value={String(completed)} sub="Across 24 learning weeks" color="blue"/><Stat icon={<FolderKanban/>} label="Active projects" value={String(projects.filter(p=>p.status!=="Completed").length)} sub="Build proof of your skills" color="orange"/><Stat icon={<Trophy/>} label="Learning streak" value="—" sub="Track consistency in reviews" color="green"/></div>
        <div className="section-grid"><section className="panel roadmap-panel"><div className="panel-head"><div><h3>Your roadmap</h3><p>Six months · 24 focused weeks</p></div><button className="text-btn" onClick={()=>setPage("roadmap")}>View all <ArrowUpRight size={14}/></button></div><div className="overall-line"><div className="progress-track"><span style={{width:progress+"%"}}/></div><b>{progress}%</b></div><div className="phase-list">{[1,2,3,4,5,6].map((phase,i)=>{const start=i*4+1;const group=weeks.slice(i*4,i*4+4);const done=group.flatMap(w=>w.tasks).filter(t=>t.done).length;const total=group.flatMap(w=>w.tasks).length;return <button className="phase-row" key={phase} onClick={()=>{setActiveWeek(start);setPage("roadmap")}}><div className="phase-number">{done===total?<Check size={15}/>:String(phase).padStart(2,"0")}</div><div className="phase-info"><b>{weekLabel(start)}</b><span>Weeks {start}–{start+3}</span></div><div className="phase-meter"><div className="progress-track"><span style={{width:(total?done/total*100:0)+"%"}}/></div><small>{done}/{total}</small></div></button>})}</div></section>
        <section className="panel next-panel"><div className="panel-head"><div><h3>Up next</h3><p>Your next unfinished tasks</p></div><span className="tiny-icon"><ArrowUpRight size={15}/></span></div>{nextTasks.length?nextTasks.map(t=><button className="next-task" key={t.id} onClick={()=>{setActiveWeek(t.week);setPage("roadmap")}}><span className="empty-check"/><span><b>{t.title}</b><small>Week {t.week}</small></span><ArrowUpRight size={14}/></button>):<p className="muted">All roadmap tasks complete. Amazing work!</p>}<div className="focus-box"><Lightbulb size={17}/><div><b>Remember</b><span>Five focused hours every week beats a perfect plan you never start.</span></div></div></section></div>
      </>}
      {page==="roadmap"&&<><PageIntro eyebrow="THE LEARNING PATH" title="Your 24-week roadmap" subtitle="A practical progression from Python foundations to production AI systems and senior-level interviews."/><div className="roadmap-layout"><div className="week-list">{weeks.map(w=><button key={w.week} onClick={()=>setActiveWeek(w.week)} className={activeWeek===w.week?"week-card selected":"week-card"}><div className="week-num">W{String(w.week).padStart(2,"0")}</div><div className="week-meta"><b>{w.title}</b><small>{weekLabel(w.week)}</small><div className="progress-track"><span style={{width:weekProgress(w)+"%"}}/></div></div><div className="week-percent">{weekProgress(w)}%</div></button>)}</div><section className="panel week-detail"><div className="detail-top"><div className="eyebrow">WEEK {String(current.week).padStart(2,"0")} / 24</div><span className="status-tag">{weekProgress(current)===100?"Completed":"In progress"}</span></div><h2>{current.title}</h2><p>{current.focus}</p><div className="detail-progress"><div className="progress-track"><span style={{width:weekProgress(current)+"%"}}/></div><b>{weekProgress(current)}%</b></div><h4>Weekly deliverables</h4><div className="task-list">{current.tasks.map(t=><label className={t.done?"task-row done":"task-row"} key={t.id}><input type="checkbox" checked={t.done} onChange={()=>toggleTask(current.week,t.id)}/><span className="custom-check"><Check size={13}/></span><span>{t.title}</span></label>)}</div><div className="week-nav"><button className="secondary-btn" disabled={activeWeek===1} onClick={()=>setActiveWeek(n=>n-1)}>Previous week</button><button className="primary-btn" disabled={activeWeek===24} onClick={()=>setActiveWeek(n=>n+1)}>Next week <ArrowUpRight size={15}/></button></div>
          {(() => { const detail=weeklyDetails.find(x=>x.week===current.week); if(!detail)return null; return <div style={{display:"grid",gap:16,marginTop:22}}>
            <section className="panel" style={{padding:18}}>
              <h3 style={{marginTop:0}}>Your 5-hour weekly plan</h3>
              <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:12}}><span className="category-tag">Learn · {detail.hours.learn}h</span><span className="category-tag">Build · {detail.hours.build}h</span><span className="category-tag">Review · {detail.hours.review}h</span></div>
              <b>Tools to use</b><p>{detail.tools.join(" · ")}</p>
              <b>Hands-on coding assignment</b><p>{detail.assignment}</p>
              <b>Definition of done</b><ul>{detail.acceptance.map((x,i)=><li key={i}>{x}</li>)}</ul>
              <b>Expected deliverable</b><p>{detail.deliverable}</p>
            </section>
            <section className="panel" style={{padding:18}}>
              <h3 style={{marginTop:0}}>Videos, playlists and documentation</h3>
              <div style={{display:"grid",gap:10}}>{detail.resources.map((r,i)=><a key={i} href={r.url} target="_blank" rel="noreferrer" className="resource-card" style={{padding:12}}><div className="resource-content"><span className="category-tag">{r.kind}</span><h3>{r.title}</h3><p>{r.note}</p></div><ExternalLink size={15}/></a>)}</div>
            </section>
            <section className="panel" style={{padding:18}}>
              <h3 style={{marginTop:0}}>Interview practice for this week</h3>
              {detail.interview.map((q,i)=><details className="question-card" key={i}><summary><span className="q-number">{String(i+1).padStart(2,"0")}</span><span><b>{q}</b><small>Try answering in 2–3 minutes, then connect it to your implementation.</small></span><ChevronDown size={17}/></summary><div className="answer-hint"><p>Use a concrete example, explain trade-offs, failure modes and how you would test the behavior.</p></div></details>)}
            </section>
          </div>; })()}</section></div></>}
      {page==="knowledge"&&<><PageIntro eyebrow="YOUR SECOND BRAIN" title="Knowledge base" subtitle="Capture concepts, patterns, decisions and lessons as you learn." action={<button className="primary-btn" onClick={()=>setModal("note")}><Plus size={16}/> Add note</button>}/><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search notes, concepts or categories..."/></div><div className="note-grid">{filteredNotes.map(n=><article className="note-card" key={n.id}><div className="note-top"><span className="category-tag">{n.category}</span><button className="icon-btn subtle" onClick={()=>setNotes(p=>p.filter(x=>x.id!==n.id))} title="Delete note"><Trash2 size={15}/></button></div><h3>{n.title}</h3><p>{n.body}</p><small>{n.date}</small></article>)}{filteredNotes.length===0&&<div className="empty-state">No notes found. Add your first learning note.</div>}</div></>}
      {page==="projects"&&<><PageIntro eyebrow="LEARN BY SHIPPING" title="Build your portfolio" subtitle="Turn concepts into demonstrable engineering work." action={<button className="primary-btn" onClick={()=>setModal("project")}><Plus size={16}/> Add project</button>}/><div className="project-grid">{projects.map(p=><article className="project-card" key={p.id}><div className="project-icon"><Code2 size={21}/></div><div className="project-heading"><h3>{p.name}</h3><button className="icon-btn subtle" onClick={()=>setProjects(xs=>xs.filter(x=>x.id!==p.id))}><Trash2 size={15}/></button></div><p>{p.description}</p><div className="stack-line">{p.stack}</div><div className="project-footer"><select value={p.status} onChange={e=>setProjectStatus(p.id,e.target.value)}><option>Planned</option><option>In progress</option><option>Completed</option></select><span className="project-status-dot"/></div></article>)}</div><section className="panel" style={{padding:20,marginTop:22}}><h3>Flagship repository architecture</h3><p>Use this as the target monorepo structure for the Enterprise AI Knowledge Assistant.</p><pre style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7,background:"var(--surface-2, #111827)",padding:14,borderRadius:10}}>{flagshipArchitecture.map(x=>"├── "+x).join("\n")}</pre><p><b>Required engineering artefacts:</b> architecture diagram, ADRs, API contracts, database schema, evaluation dataset, security tests, performance report, CI/CD and deployment runbook.</p></section></>}
      {page==="resources"&&<><PageIntro eyebrow="CURATED LEARNING" title="Resources & references" subtitle="A focused library of official docs and high-signal learning material."/><div className="resource-grid">{resourceLibrary.map((r,i)=><a className="resource-card" href={r.url} target="_blank" rel="noreferrer" key={i}><div className="resource-icon"><BookOpen size={19}/></div><div className="resource-content"><span className="category-tag">{r.kind}</span><h3>{r.title}</h3><p>{r.note}</p></div><ExternalLink size={15}/></a>)}</div><div className="info-banner"><CircleHelp size={18}/><span>Start with official documentation and build something small after each topic. Add your own links as you discover useful material.</span></div></>}
      {page==="interview"&&<><PageIntro eyebrow="CAREER READINESS" title="Interview preparation" subtitle="Practice explaining concepts, architecture choices and trade-offs with clarity."/><div className="interview-banner"><div className="interview-icon"><BrainCircuit size={25}/></div><div><h3>Think like a senior AI engineer.</h3><p>Don't just memorize definitions. Explain decisions, failure modes, trade-offs and how you would measure success.</p></div></div><div className="question-list">{interviewQuestions.map((q,i)=><details className="question-card" key={i}><summary><span className="q-number">{String(i+1).padStart(2,"0")}</span><span><b>{q.category}</b><small>{q.question}</small></span><ChevronDown size={17}/></summary><div className="answer-hint"><b>What a strong answer should cover</b><p>{q.strongAnswer}</p></div></details>)}</div>
        <section className="panel" style={{padding:20,marginTop:22}}>
          <div className="panel-head"><div><h3>DSA practice — 70 problems</h3><p>One or two problems per week; revise patterns before interviews.</p></div><b>{dsaDone.length}/{dsaProblems.length}</b></div>
          <div className="progress-track"><span style={{width:(dsaDone.length/dsaProblems.length*100)+"%"}}/></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",gap:8,marginTop:16}}>
            {dsaProblems.map((p,i)=><label key={p} className="task-row" style={{display:"flex",alignItems:"center",gap:9}}><input type="checkbox" checked={dsaDone.includes(p)} onChange={e=>setDsaDone(old=>e.target.checked?[...old,p]:old.filter(x=>x!==p))}/><span>{String(i+1).padStart(2,"0")}. {p}</span></label>)}
          </div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}><a className="secondary-btn" href="https://neetcode.io/roadmap" target="_blank" rel="noreferrer">NeetCode roadmap <ExternalLink size={14}/></a><a className="secondary-btn" href="https://leetcode.com/" target="_blank" rel="noreferrer">LeetCode <ExternalLink size={14}/></a></div>
        </section></>}
      {page==="review"&&<><PageIntro eyebrow="REFLECT & IMPROVE" title="Weekly review" subtitle="A five-minute review turns activity into deliberate progress."/><div className="review-layout"><section className="panel review-form"><div className="review-field"><label>What did you accomplish this week?</label><textarea value={review.wins} onChange={e=>setReview({...review,wins:e.target.value})} placeholder="Topics learned, tasks completed, things shipped..."/></div><div className="review-field"><label>What blocked or slowed you down?</label><textarea value={review.blockers} onChange={e=>setReview({...review,blockers:e.target.value})} placeholder="Confusing concepts, time constraints, technical blockers..."/></div><div className="review-field"><label>What is your one priority for next week?</label><textarea value={review.next} onChange={e=>setReview({...review,next:e.target.value})} placeholder="Be specific and realistic..."/></div><button className="primary-btn" onClick={()=>notify("Weekly review saved automatically")}>Save weekly review <Check size={15}/></button></section><aside className="panel review-side"><div className="review-icon"><CalendarDays size={20}/></div><h3>Your weekly commitment</h3><p>Protect five hours for deliberate learning. Split it into manageable sessions.</p><div className="goal-setting"><label>Weekly time goal</label><select value={goal} onChange={e=>setGoal(e.target.value)}>{["3 hours","4 hours","5 hours","6 hours","7 hours","8 hours"].map(x=><option key={x}>{x}</option>)}</select></div><div className="time-split"><span>Suggested split</span><b>2h learn · 2h build · 1h review</b></div></aside></div></>}
      {page==="settings"&&<><PageIntro eyebrow="PREFERENCES & DATA" title="Settings" subtitle="Manage your account, cloud sync and local backup."/><div className="settings-grid"><section className="panel settings-card"><div className="settings-symbol"><Target size={20}/></div><h3>Learning profile</h3><p>Senior Software Engineer → AI Engineering</p><div className="setting-row"><span>Experience</span><b>7 years</b></div><div className="setting-row"><span>Current stack</span><b>React · Node · TypeScript</b></div><div className="setting-row"><span>Python level</span><b>Basic</b></div><div className="setting-row"><span>Target</span><b>Product-based companies</b></div></section><section className="panel settings-card"><div className="settings-symbol"><Cloud size={20}/></div><h3>Cloud sync</h3><p>{session ? "Signed in as "+(session.user.email||"your Google account") : "Sign in with Google to sync progress across your laptop and iPhone."}</p>{session?<><div className={"sync-detail "+syncStatus}>{syncStatus==="synced"?"Your progress is backed up in the cloud.":syncStatus==="syncing"?"Sync in progress…":syncStatus==="offline"?"Offline — changes remain saved on this device.":syncStatus==="error"?"Sync needs attention.":"Using local storage."}</div><button className="secondary-btn" onClick={signOut}><LogOut size={15}/> Sign out</button></>:<button className="primary-btn" onClick={signInWithGoogle}><Cloud size={16}/> Sign in with Google</button>}<div className="setting-note">{syncMessage||"Your browser keeps a local copy. Cloud sync adds a private backup tied to your account."}</div></section><section className="panel settings-card"><div className="settings-symbol"><Download size={20}/></div><h3>Data & backup</h3><p>Export all your progress, notes, projects and review as a JSON file.</p><button className="primary-btn" onClick={exportData}><Download size={16}/> Export backup</button><div className="setting-note">Keep an occasional JSON backup as an extra safety net.</div></section></div></>}
      </div><footer className="footer"><span>DEVLEARN <i>·</i> BUILT FOR CONSISTENT GROWTH</span><span>React · TypeScript · Local-first</span></footer>
    </main>
    <nav className="mobile-bottom-nav" aria-label="Main navigation">
      {primaryMobileNav.map(item=><button key={item.id} className={page===item.id?"mobile-nav-item active":"mobile-nav-item"} onClick={()=>goToPage(item.id)} aria-current={page===item.id?"page":undefined}><item.icon/><span>{item.label}</span></button>)}
      <button className={mobileMoreOpen?"mobile-nav-item active":"mobile-nav-item"} onClick={()=>setMobileMoreOpen(v=>!v)} aria-expanded={mobileMoreOpen}><Menu/><span>More</span></button>
    </nav>
    {mobileMoreOpen&&<><button className="mobile-more-backdrop" aria-label="Close navigation menu" onClick={()=>setMobileMoreOpen(false)}/><section className="mobile-more-sheet"><div className="mobile-more-heading"><b>More sections</b><button className="icon-btn" onClick={()=>setMobileMoreOpen(false)} aria-label="Close"><X size={16}/></button></div>{secondaryMobileNav.map(item=><button key={item.id} className="mobile-more-link" onClick={()=>goToPage(item.id)}><item.icon size={18}/><span>{item.label}</span>{page===item.id&&<Check size={15}/>}</button>)}</section></>}
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
    {modal&&<div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{modal==="note"?"Add knowledge note":"Add a project"}</h3><button className="icon-btn" onClick={()=>setModal(null)}><X size={17}/></button></div>{modal==="note"?<><label>Title</label><input value={noteTitle} onChange={e=>setNoteTitle(e.target.value)} placeholder="e.g. Vector search trade-offs"/><label>Category</label><select value={noteCategory} onChange={e=>setNoteCategory(e.target.value)}><option>AI Engineering</option><option>Python</option><option>Engineering</option><option>AI Safety</option><option>System Design</option><option>Interview Prep</option></select><label>Your notes</label><textarea value={noteBody} onChange={e=>setNoteBody(e.target.value)} placeholder="Capture the concept, example, trade-offs and questions..."/><button className="primary-btn full-btn" onClick={addNote}>Save note</button></>:<><label>Project name</label><input value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="e.g. AI support copilot"/><label>Description</label><textarea value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} placeholder="What problem does it solve?"/><label>Tech stack</label><input value={projectStack} onChange={e=>setProjectStack(e.target.value)} placeholder="React · Node · Python"/><button className="primary-btn full-btn" onClick={addProject}>Add project</button></>}</div></div>}
  </div>;
}
function Stat({icon,label,value,sub,color}:{icon:React.ReactNode;label:string;value:string;sub:string;color:string}){return <div className="stat-card"><div className={"stat-icon "+color}>{icon}</div><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>}
function PageIntro({eyebrow,title,subtitle,action}:{eyebrow:string;title:string;subtitle:string;action?:React.ReactNode}){return <div className="page-intro"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>}
