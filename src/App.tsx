import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { unifiedWeeks, unifiedWeeklyDetails, unifiedResourceLibrary, unifiedInterviewQuestions, dsaProblems, flagshipArchitecture, unifiedPhaseLabel, curriculumPhases } from "./data/unifiedCurriculum";
import { projectGuides } from "./data/projectGuides";
import { Activity, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Check, ChevronDown, ChevronLeft, CircleHelp, Cloud, Code2, Download, ExternalLink, FileText, FolderKanban, Gauge, Github, GraduationCap, Home, LayoutDashboard, Lightbulb, ListChecks, LogOut, Menu, Plus, Search, Settings, Target, Trash2, Trophy, X } from "lucide-react";

type Task = { id: string; title: string; done: boolean };
type Week = { week: number; title: string; focus: string; prerequisites?: string; tasks: Task[] };
type Note = { id: string; title: string; category: string; body: string; date: string };
type Project = { id: string; name: string; description: string; status: string; stack: string };
type GoalPlan = { startDate: string; targetDate: string };
type DailyQuote = { quote: string; author: string; date: string };
const todayKey = () => new Date().toLocaleDateString("sv-SE");
const addMonths = (date: string, months: number) => { const d = new Date(date+"T12:00:00"); d.setMonth(d.getMonth()+months); return d.toLocaleDateString("sv-SE"); };
const defaultGoalPlan = (): GoalPlan => { const startDate=todayKey(); return {startDate,targetDate:addMonths(startDate,6)}; };
const fallbackQuotes = [{quote:"Great things are done by a series of small things brought together.",author:"Vincent van Gogh"},{quote:"It always seems impossible until it’s done.",author:"Nelson Mandela"},{quote:"The secret of getting ahead is getting started.",author:"Mark Twain"},{quote:"Learning never exhausts the mind.",author:"Leonardo da Vinci"},{quote:"Success is the sum of small efforts, repeated day in and day out.",author:"Robert Collier"},{quote:"The expert in anything was once a beginner.",author:"Helen Hayes"},{quote:"Well done is better than well said.",author:"Benjamin Franklin"}];
const initialWeeks: Week[] = unifiedWeeks;
const starterNotes: Note[] = [
  {id:"n1",title:"RAG — the mental model",category:"AI Engineering",body:"Retrieval-Augmented Generation combines a retrieval step with generation. Retrieve relevant, permission-filtered context first; then ask the model to answer using that context. Track retrieval quality separately from answer quality.",date:"Starter note"},
  {id:"n2",title:"LLM production checklist",category:"Engineering",body:"Timeouts, retries with backoff, rate limits, token budgets, streaming, structured logs, tracing, caching, fallback models, secrets management, PII handling and evaluation should be considered before production.",date:"Starter note"},
  {id:"n3",title:"Prompt injection",category:"AI Safety",body:"Treat retrieved documents and user-provided content as untrusted data, not instructions. Keep tools least-privileged, validate arguments server-side, isolate secrets and require human approval for consequential actions.",date:"Starter note"}
];
const starterProjects: Project[] = [
  {
    "id": "p1",
    "name": "High-performance REST API",
    "description": "Task-management API with authentication, PostgreSQL schema/indexes, Redis caching, pagination, rate limits and a before/after latency report.",
    "status": "Planned",
    "stack": "Node.js · TypeScript · PostgreSQL · Redis · Vitest"
  },
  {
    "id": "p2",
    "name": "Notification platform",
    "description": "Asynchronous email and in-app notifications with BullMQ workers, retries, dead-letter handling, idempotency and delivery tracking.",
    "status": "Planned",
    "stack": "Node.js · TypeScript · Redis · BullMQ · PostgreSQL"
  },
  {
    "id": "p3",
    "name": "Document intelligence RAG",
    "description": "Upload PDFs, parse and chunk content, generate embeddings, retrieve passages and answer with source/page citations.",
    "status": "Planned",
    "stack": "React · Node.js · TypeScript · PostgreSQL · pgvector"
  },
  {
    "id": "p4",
    "name": "AI productivity agent",
    "description": "A bounded assistant that searches knowledge and calls approved task APIs, with permissions, human approval, execution logs and evaluation tests.",
    "status": "Planned",
    "stack": "React · Node.js · TypeScript · OpenAI API · Zod"
  },
  {
    "id": "p5",
    "name": "Enterprise AI Knowledge Assistant — capstone",
    "description": "Team knowledge platform with authentication, permission-aware RAG, safe tools, evaluation, audit logs, observability, cost tracking and deployment.",
    "status": "Planned",
    "stack": "React · TypeScript · Node.js · PostgreSQL/pgvector · Redis · Docker"
  }
];
const nav = [{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"knowledge",label:"Knowledge base",icon:BookOpen},{id:"projects",label:"Projects",icon:FolderKanban},{id:"resources",label:"Resources",icon:FileText},{id:"interview",label:"Interview prep",icon:BrainCircuit},{id:"review",label:"Weekly review",icon:CalendarDays},{id:"settings",label:"Settings",icon:Settings}];
const load = <T,>(key:string, fallback:T):T => { try { const raw=localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };
const loadWeeks = (key = "devlearn-weeks", seed: Week[] = initialWeeks): Week[] => {
  const saved = load<Week[] | null>(key, null);
  if (!saved) return seed;
  return seed.map((week) => {
    const previous = saved.find((item) => item.week === week.week);
    const completed = new Map((previous?.tasks ?? []).map((task) => [task.id, task.done]));
    return { ...week, tasks: week.tasks.map((task) => ({ ...task, done: completed.get(task.id) ?? false })) };
  });
};
const loadProjects = (): Project[] => {
  const saved = load<Project[]>("devlearn-projects", []);
  if (!saved.length) return starterProjects;
  const byId = new Map(saved.map((project) => [project.id, project]));
  const seeded = starterProjects.map((project) => ({ ...project, status: byId.get(project.id)?.status ?? project.status }));
  const custom = saved.filter((project) => !starterProjects.some((seed) => seed.id === project.id));
  return [...seeded, ...custom];
};
type ProgressSnapshot = { weeks: Week[]; notes: Note[]; projects: Project[]; goal: string; goalPlan?: GoalPlan; review: {wins:string;blockers:string;next:string}; dsaDone: string[] };
const readProgress = (): ProgressSnapshot => ({
  weeks: loadWeeks("devlearn-weeks-unified-v1", initialWeeks), notes: load("devlearn-notes", starterNotes),
  projects: loadProjects(), goal: load("devlearn-goal", "4 hours"), goalPlan: load("devlearn-goal-plan", defaultGoalPlan()),
  review: load("devlearn-review", {wins:"",blockers:"",next:""}), dsaDone: load("devlearn-dsa-done", []),
});
const mergeProgress = (local: ProgressSnapshot, cloud: ProgressSnapshot): ProgressSnapshot => {
  const mergedWeeks = initialWeeks.map((week) => {
    const localWeek = local.weeks.find((item) => item.week === week.week);
    const cloudWeek = cloud.weeks.find((item) => item.week === week.week);
    const done = new Set([...(localWeek?.tasks ?? []), ...(cloudWeek?.tasks ?? [])].filter(task => task.done).map(task => task.id));
    return {...week,tasks:week.tasks.map(task=>({...task,done:done.has(task.id)}))};
  });
  const mergeById = <T extends {id:string}>(a:T[], b:T[]) => {
    const map = new Map<string,T>();
    [...a,...b].forEach((item) => map.set(item.id,{...map.get(item.id),...item}));
    return [...map.values()];
  };
  return {weeks:mergedWeeks,notes:mergeById(cloud.notes,local.notes),projects:mergeById(cloud.projects,local.projects),goal:local.goal||cloud.goal||"4 hours",goalPlan:local.goalPlan||cloud.goalPlan||defaultGoalPlan(),review:{wins:local.review.wins||cloud.review.wins||"",blockers:local.review.blockers||cloud.review.blockers||"",next:local.review.next||cloud.review.next||""},dsaDone:[...new Set([...cloud.dsaDone,...local.dsaDone])]};
};
export default function App() {
  const [page,setPage]=useState("overview");
  const [mobileMoreOpen,setMobileMoreOpen]=useState(false);
  const [weeks,setWeeks]=useState<Week[]>(()=>loadWeeks("devlearn-weeks-unified-v1", initialWeeks));
  const [notes,setNotes]=useState<Note[]>(()=>load("devlearn-notes",starterNotes));
  const [projects,setProjects]=useState<Project[]>(()=>loadProjects());
  const [activeWeek,setActiveWeek]=useState(1);
  const [search,setSearch]=useState("");
  const [modal,setModal]=useState<"note"|"project"|null>(null);
  const [noteTitle,setNoteTitle]=useState(""); const [noteBody,setNoteBody]=useState(""); const [noteCategory,setNoteCategory]=useState("AI Engineering");
  const [projectName,setProjectName]=useState(""); const [projectDescription,setProjectDescription]=useState(""); const [projectStack,setProjectStack]=useState("");
  const [goal,setGoal]=useState(()=>load("devlearn-goal","4 hours"));
  const [goalPlan,setGoalPlan]=useState<GoalPlan>(()=>load("devlearn-goal-plan",defaultGoalPlan()));
  const [dailyQuote,setDailyQuote]=useState<DailyQuote>(()=>load("devlearn-daily-quote",null as DailyQuote|null) ?? {...fallbackQuotes[new Date().getDay()],date:todayKey()});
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
    setWeeks(data.weeks); localStorage.setItem("devlearn-weeks-unified-v1",JSON.stringify(data.weeks));setNotes(data.notes);setProjects(data.projects);setGoal(data.goal);setGoalPlan(data.goalPlan||defaultGoalPlan());setReview(data.review);setDsaDone(data.dsaDone);
    localStorage.setItem("devlearn-weeks",JSON.stringify(data.weeks));
    localStorage.setItem("devlearn-notes",JSON.stringify(data.notes));
    localStorage.setItem("devlearn-projects",JSON.stringify(data.projects));
    localStorage.setItem("devlearn-goal",JSON.stringify(data.goal));
    localStorage.setItem("devlearn-goal-plan",JSON.stringify(data.goalPlan||defaultGoalPlan()));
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
      const snapshot:ProgressSnapshot={weeks,notes,projects,goal,goalPlan,review,dsaDone};
      const {error}=await supabase.from("user_progress").upsert({user_id:userId,data:snapshot,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      syncBusyRef.current=false;
      if(error){setSyncStatus(navigator.onLine?"error":"offline");setSyncMessage(error.message);}
      else{setSyncStatus(navigator.onLine?"synced":"offline");setSyncMessage("All changes saved to your account.");}
    },900);
    return ()=>window.clearTimeout(syncTimerRef.current);
  },[weeks,notes,projects,goal,goalPlan,review,dsaDone,session?.user.id]);
  useEffect(()=>{
    const refresh=async()=>{
      const userId=session?.user.id;
      if(!userId||!cloudReadyRef.current||syncBusyRef.current||!navigator.onLine)return;
      syncBusyRef.current=true;
      const {data,error}=await supabase.from("user_progress").select("data").eq("user_id",userId).maybeSingle();
      if(!error&&data?.data){
        const merged=mergeProgress({weeks,notes,projects,goal,goalPlan,review,dsaDone},data.data as ProgressSnapshot);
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
  },[session?.user.id,weeks,notes,projects,goal,goalPlan,review,dsaDone]);
  useEffect(()=>{localStorage.setItem("devlearn-weeks-unified-v1",JSON.stringify(weeks));},[weeks]);
  useEffect(()=>{localStorage.setItem("devlearn-notes",JSON.stringify(notes));},[notes]);
  useEffect(()=>{localStorage.setItem("devlearn-projects",JSON.stringify(projects));},[projects]);
  useEffect(()=>{localStorage.setItem("devlearn-goal",JSON.stringify(goal));},[goal]);
  useEffect(()=>{localStorage.setItem("devlearn-goal-plan",JSON.stringify(goalPlan));},[goalPlan]);
  useEffect(()=>{localStorage.setItem("devlearn-daily-quote",JSON.stringify(dailyQuote));},[dailyQuote]);
  useEffect(()=>{localStorage.setItem("devlearn-review",JSON.stringify(review));},[review]);
  useEffect(()=>{localStorage.setItem("devlearn-dsa-done",JSON.stringify(dsaDone));},[dsaDone]);
  useEffect(()=>{setProjects(prev=>{const ids=new Set(prev.map(p=>p.id));return [...prev,...starterProjects.filter(p=>!ids.has(p.id))];});},[]);
  const allTasks=weeks.flatMap(w=>w.tasks); const completed=allTasks.filter(t=>t.done).length; const progress=Math.round(completed/allTasks.length*100);
  const completedWeeks=weeks.filter(w=>w.tasks.length>0&&w.tasks.every(t=>t.done)).length;
  const elapsedWeeks=Math.max(0,Math.floor((new Date(todayKey()+"T12:00:00").getTime()-new Date(goalPlan.startDate+"T12:00:00").getTime())/(7*86400000)));
  const weeksBehind=Math.max(0,Math.min(24,elapsedWeeks)-completedWeeks);
  const projectedDate=(()=>{const d=new Date(goalPlan.targetDate+"T12:00:00");d.setDate(d.getDate()+weeksBehind*7);return d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});})();
  const formatDate=(value:string)=>new Date(value+"T12:00:00").toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});
  const refreshQuote=async(force=false)=>{const today=todayKey();const cached=load<DailyQuote|null>("devlearn-daily-quote",null);if(!force&&cached?.date===today){setDailyQuote(cached);return;}try{const response=await fetch("https://dummyjson.com/quotes/random");if(!response.ok)throw new Error("Quote service unavailable");const data=await response.json();const next={quote:String(data.quote),author:String(data.author||"Unknown"),date:today};setDailyQuote(next);localStorage.setItem("devlearn-daily-quote",JSON.stringify(next));}catch{const fallback={...fallbackQuotes[new Date().getDay()],date:today};setDailyQuote(fallback);localStorage.setItem("devlearn-daily-quote",JSON.stringify(fallback));}};
  useEffect(()=>{refreshQuote();},[]);
  const current=weeks.find(w=>w.week===activeWeek)!;
  const filteredNotes=notes.filter(n=>(n.title+" "+n.body+" "+n.category).toLowerCase().includes(search.toLowerCase()));
  const weekProgress=(w:Week)=>Math.round(w.tasks.filter(t=>t.done).length/w.tasks.length*100);
  const toggleTask=(weekNo:number,taskId:string)=>setWeeks(prev=>prev.map(w=>w.week===weekNo?{...w,tasks:w.tasks.map(t=>t.id===taskId?{...t,done:!t.done}:t)}:w));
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
  const setProjectStatus=(id:string,status:string)=>setProjects(p=>p.map(x=>x.id===id?{...x,status}:x));
  const pageTitle=nav.find(n=>n.id===page)?.label??"Overview";
  const goToPage=(next:string)=>{setPage(next);setMobileMoreOpen(false);};
  const primaryMobileNav=[{id:"overview",label:"Home",icon:Home},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"projects",label:"Projects",icon:FolderKanban}];
  const secondaryMobileNav=nav.filter(n=>!primaryMobileNav.some(p=>p.id===n.id));
  const nextTasks=weeks.flatMap(w=>w.tasks.filter(t=>!t.done).map(t=>({...t,week:w.week}))).slice(0,4);
  const weekLabel=(n:number)=>unifiedPhaseLabel(n);
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><BrainCircuit size={21}/></div><div><strong>DevLearn</strong><small>YOUR LEARNING OS</small></div></div>
      <div className="profile"><div className="avatar">G</div><div><b>Gaurav</b><span>Software Engineer · AI Engineering path</span></div><ChevronDown size={15}/></div>
      <div className="nav-label">FOCUS</div><nav>{primaryMobileNav.map(n=><button key={n.id} className={page===n.id?"nav-item active":"nav-item"} onClick={()=>setPage(n.id)}><n.icon size={17}/><span>{n.label}</span>{n.id==="roadmap"&&<em>24w</em>}</button>)}</nav><details className="sidebar-more" open={secondaryMobileNav.some(n=>n.id===page)}><summary>More tools</summary><nav>{secondaryMobileNav.map(n=><button key={n.id} className={page===n.id?"nav-item active":"nav-item"} onClick={()=>setPage(n.id)}><n.icon size={17}/><span>{n.label}</span></button>)}</nav></details>
      <div className="sidebar-bottom"><div className="goal-card"><div className="goal-icon"><Target size={17}/></div><b>Weekly learning goal</b><strong>{goal}</strong><span>Small consistent steps add up.</span></div><a className="github-link" href="https://github.com/gaurav7118/devlearn" target="_blank" rel="noreferrer"><Github size={16}/> GitHub repository <ExternalLink size={13}/></a></div>
    </aside>
    <main className="main"><header className="topbar"><div className="crumb">{page!=="overview"&&<button className="back-to-home" onClick={()=>goToPage("overview")} aria-label="Back to overview"><ChevronLeft size={17}/><span>Back</span></button>}<span className="crumb-context">Workspace <i>/</i> {pageTitle}</span></div><div className="top-actions"><div className="week-pill"><span className="live-dot"/> Unified 24-week plan</div><span className={"sync-pill "+syncStatus} title={syncMessage}><Cloud size={14}/>{syncStatus==="local"?"Local only":syncStatus==="syncing"?"Syncing…":syncStatus==="synced"?"Synced":syncStatus==="offline"?"Offline":"Sync issue"}</span>{authLoading?null:session?<button className="auth-action" onClick={signOut} title={session.user.email||"Sign out"}><LogOut size={15}/><span>Sign out</span></button>:<button className="auth-action" onClick={signInWithGoogle}><Cloud size={15}/><span>Sign in to sync</span></button>}<button className="icon-btn" title="Export backup" onClick={exportData}><Download size={17}/></button><div className="avatar small">G</div></div></header>
      <div className="content">
      {page==="overview"&&<><div className="welcome-row"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Build your next level.</h1><p>A structured path from software engineering foundations to production-grade AI systems.</p></div><div className="date-chip"><CalendarDays size={16}/> 24-week learning path</div></div>
        <section className="daily-quote panel"><div className="quote-mark">“</div><div className="quote-content"><span className="eyebrow">A THOUGHT FOR TODAY</span><blockquote>{dailyQuote.quote}</blockquote><small>— {dailyQuote.author}</small></div><button className="quote-refresh" onClick={()=>refreshQuote(true)} title="Get another quote" aria-label="Get another quote"><Activity size={16}/></button></section>
        <section className="hero-card"><div className="hero-copy"><div className="hero-tag"><span/> YOUR LEARNING JOURNEY</div><h2>Make AI your<br/><span>engineering edge.</span></h2><p>Build the foundations in the right order, then apply them to reliable AI-powered products — one focused week at a time.</p><button className="primary-btn" onClick={()=>setPage("roadmap")}>Start this week <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orb-core"><BrainCircuit size={42}/></div><div className="float-chip chip-a"><Code2 size={14}/> Code</div><div className="float-chip chip-b"><Activity size={14}/> Build</div><div className="float-chip chip-c"><Lightbulb size={14}/> Learn</div></div></section>
        <div className="stats-grid"><Stat icon={<Gauge/>} label="Overall progress" value={progress+"%"} sub={completed+" of "+allTasks.length+" tasks done"} color="purple"/><Stat icon={<ListChecks/>} label="Tasks completed" value={String(completed)} sub="Across the unified 24-week curriculum" color="blue"/><Stat icon={<FolderKanban/>} label="Active projects" value={String(projects.filter(p=>p.status!=="Completed").length)} sub="Build proof of your skills" color="orange"/><Stat icon={<CalendarDays/>} label="Weekly target" value={goal} sub="Flexible — no daily streak" color="green"/></div>
        <section className="panel goal-progress-panel"><div className="panel-head"><div><h3><Target size={17}/> Six-month goal tracker</h3><p>Progress at your pace. Missed weeks move the forecast, not your sense of achievement.</p></div><span className={"goal-status "+(weeksBehind===0?"on-track":weeksBehind<=2?"watch":"delayed")}>{weeksBehind===0?"On track":weeksBehind<=2?"A little behind":"Needs a reset"}</span></div><div className="goal-metrics"><div><small>Completed curriculum weeks</small><b>{completedWeeks} / 24</b></div><div><small>Weeks behind original pace</small><b>{weeksBehind}</b></div><div><small>Original target</small><b>{formatDate(goalPlan.targetDate)}</b></div><div><small>Projected finish</small><b>{projectedDate}</b></div></div><div className="progress-track"><span style={{width:(completedWeeks/24*100)+"%"}}/></div><p className="goal-helper">{weeksBehind===0?"Keep going at a sustainable pace. Your original six-month target is still within reach.":`Your forecast has moved by about ${weeksBehind} week${weeksBehind===1?"":"s"}. You can update your target date in Settings whenever life gets busy.`}</p></section>
        <div className="section-grid"><section className="panel roadmap-panel"><div className="panel-head"><div><h3>Your roadmap</h3><p>Six months · 24 focused weeks</p></div><button className="text-btn" onClick={()=>setPage("roadmap")}>View all <ArrowUpRight size={14}/></button></div><div className="overall-line"><div className="progress-track"><span style={{width:progress+"%"}}/></div><b>{progress}%</b></div><div className="phase-list">{curriculumPhases.map((phase)=>{const [start,end]=phase.weeks.split(/[–-]/).map(Number);const group=weeks.filter(w=>w.week>=start&&w.week<=end);const done=group.flatMap(w=>w.tasks).filter(t=>t.done).length;const total=group.flatMap(w=>w.tasks).length;return <button className="phase-row" key={phase.phase} onClick={()=>{setActiveWeek(start);setPage("roadmap")}}><div className="phase-number">{done===total?<Check size={15}/>:String(phase.phase).padStart(2,"0")}</div><div className="phase-info"><b>{phase.name}</b><span>Weeks {start}–{end}</span></div><div className="phase-meter"><div className="progress-track"><span style={{width:(total?done/total*100:0)+"%"}}/></div><small>{done}/{total}</small></div></button>})}</div></section>
        <section className="panel next-panel"><div className="panel-head"><div><h3>Up next</h3><p>Your next unfinished tasks</p></div><span className="tiny-icon"><ArrowUpRight size={15}/></span></div>{nextTasks.length?nextTasks.map(t=><button className="next-task" key={t.id} onClick={()=>{setActiveWeek(t.week);setPage("roadmap")}}><span className="empty-check"/><span><b>{t.title}</b><small>Week {t.week}</small></span><ArrowUpRight size={14}/></button>):<p className="muted">All roadmap tasks complete. Amazing work!</p>}<div className="focus-box"><Lightbulb size={17}/><div><b>Remember</b><span>Three to five focused hours every week beats a perfect plan you never start.</span></div></div></section></div>
      </>}
      {page==="roadmap"&&<><PageIntro eyebrow="THE LEARNING PATH" title="Your unified AI engineering roadmap" subtitle="A single 24-week progression: programming foundations → backend engineering → LLMs → retrieval → agents → production systems."/><div className="panel" style={{padding:16,marginBottom:16}}><div className="panel-head"><div><h3 style={{margin:0}}>One connected curriculum</h3><p>Each week builds on prerequisites from earlier weeks. Complete the foundations before moving to advanced implementation.</p></div><span className="category-tag">24 weeks · flexible weekly pace</span></div><div className="phase-strip" style={{display:"flex",gap:8,flexWrap:"wrap"}}>{["Programming · 1–2","Backend · 3–6","LLM integration · 7–10","RAG · 11–14","Agents & architecture · 15–18","Evaluation & capstone · 19–24"].map(x=><span className="category-tag" key={x}>{x}</span>)}</div></div><div className="roadmap-layout"><div className="week-list">{weeks.map(w=><button key={w.week} onClick={()=>setActiveWeek(w.week)} className={activeWeek===w.week?"week-card selected":"week-card"}><div className="week-num">W{String(w.week).padStart(2,"0")}</div><div className="week-meta"><b>{w.title}</b><small>{weekLabel(w.week)}</small><div className="progress-track"><span style={{width:weekProgress(w)+"%"}}/></div></div><div className="week-percent">{weekProgress(w)}%</div></button>)}</div><section className="panel week-detail"><div className="detail-top"><div className="eyebrow">WEEK {String(current.week).padStart(2,"0")} / 24</div><span className="status-tag">{weekProgress(current)===100?"Completed":"In progress"}</span></div><h2>{current.title}</h2><p>{current.focus}</p><div className="focus-box" style={{marginTop:12}}><div><b>Prerequisites</b><span>{current.prerequisites ?? "Review the previous week's foundations."}</span></div></div><div className="detail-progress"><div className="progress-track"><span style={{width:weekProgress(current)+"%"}}/></div><b>{weekProgress(current)}%</b></div><h4>Suggested weekly sessions</h4><p className="muted">No fixed weekdays or daily streaks. Spread these across 2–3 sessions when your schedule allows; combine or split them as needed.</p><div className="task-list">{current.tasks.map(t=><label className={t.done?"task-row done":"task-row"} key={t.id}><input type="checkbox" checked={t.done} onChange={()=>toggleTask(current.week,t.id)}/><span className="custom-check"><Check size={13}/></span><span>{t.title}</span></label>)}</div><div className="week-nav"><button className="secondary-btn" disabled={activeWeek===1} onClick={()=>goToWeek(activeWeek-1)}>Previous week</button><button className="primary-btn" disabled={activeWeek===24} onClick={()=>goToWeek(activeWeek+1)}>Next week <ArrowUpRight size={15}/></button></div>{(() => { const detail=unifiedWeeklyDetails.find(x=>x.week===current.week); if(!detail)return null; return <div style={{display:"grid",gap:16,marginTop:22}}><section className="panel" style={{padding:18}}><h3 style={{marginTop:0}}>Your weekly plan · flexible 3–5 hour target</h3><div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:12}}><span className="category-tag">Learn · {detail.hours.learn}h</span><span className="category-tag">Build · {detail.hours.build}h</span><span className="category-tag">Review · {detail.hours.review}h</span></div><b>Tools to use</b><p>{detail.tools.join(" · ")}</p><b>Hands-on coding assignment</b><p style={{whiteSpace:"pre-line"}}>{detail.assignment}</p><b>Definition of done</b><ul>{detail.acceptance.map((x,i)=><li key={i}>{x}</li>)}</ul><b>Expected deliverable</b><p>{detail.deliverable}</p></section><section className="panel" style={{padding:18}}><h3 style={{marginTop:0}}>Videos, playlists and documentation</h3><div style={{display:"grid",gap:10}}>{detail.resources.map((r,i)=><a key={i} href={r.url} target="_blank" rel="noreferrer" className="resource-card" style={{padding:12}}><div className="resource-content"><span className="category-tag">{r.kind}</span><h3>{r.title}</h3><p>{r.note}</p></div><ExternalLink size={15}/></a>)}</div></section><section className="panel" style={{padding:18}}><h3 style={{marginTop:0}}>Interview practice for this week</h3>{detail.interview.map((q,i)=><details className="question-card" key={i}><summary><span className="q-number">{String(i+1).padStart(2,"0")}</span><span><b>{q}</b><small>Try answering in 2–3 minutes, then connect it to your implementation.</small></span><ChevronDown size={17}/></summary><div className="answer-hint"><p>Use a concrete example, explain trade-offs, failure modes and how you would test the behavior.</p></div></details>)}</section></div>; })()}</section></div></>}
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
