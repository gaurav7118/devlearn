import { Activity, ArrowUpRight, Route, Sparkles, BrainCircuit, CalendarDays, Check, Code2, FolderKanban, Gauge, Lightbulb, ListChecks, Target } from "lucide-react";
import Stat from "./Stat";
import DailyQuoteCard from "./DailyQuoteCard";
import GoalProgressCard from "./GoalProgressCard";
import type { GoalPlan, Project, Week } from "../types";

type Props = {
  dailyQuote: { quote: string; author: string };
  refreshQuote: (force?: boolean) => void;
  progress: number;
  completed: number;
  allTasks: { id: string; title: string; done: boolean }[];
  goal: string;
  projects: Project[];
  completedWeeks: number;
  weeksBehind: number;
  goalPlan: GoalPlan;
  projectedDate: string;
  formatDate: (value: string) => string;
  curriculumPhases: ReadonlyArray<{ phase: number; name: string; weeks: string }>;
  weeks: Week[];
  nextTasks: (Week["tasks"][number] & { week: number })[];
  setActiveWeek: (week: number) => void;
  setPage: (page: string) => void;
  hasCustomPath?: boolean;
};

export default function DashboardPage(props: Props) {
  const { dailyQuote, refreshQuote, progress, completed, allTasks, goal, projects, completedWeeks, weeksBehind, goalPlan, projectedDate, formatDate, curriculumPhases, weeks, nextTasks, setActiveWeek, setPage, hasCustomPath } = props;
  return (
    <>
<div className="welcome-row"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Build your next level.</h1><p>A structured path from software engineering foundations to production-grade AI systems.</p></div><div className="date-chip"><CalendarDays size={16}/> 24-week learning path</div></div>
        <section className="custom-path-banner" aria-label="Custom learning path">
          <div className="custom-path-icon"><Route size={20}/></div>
          <div>
            <b>{hasCustomPath ? "Your custom path is ready" : "Build my custom path"}</b>
            <span>{hasCustomPath ? "See your week-by-week plan, projects and free resources." : "Six quick questions. A plan built around your experience, stack, goal and weekly time — free resources only."}</span>
          </div>
          <button className="custom-path-cta" onClick={()=>setPage("mypath")}>{hasCustomPath ? "View my path" : "Start"} <Sparkles size={14}/></button>
        </section>
        <DailyQuoteCard quote={dailyQuote.quote} author={dailyQuote.author} onRefresh={()=>refreshQuote(true)} />
        <section className="hero-card"><div className="hero-copy"><div className="hero-tag"><span/> YOUR LEARNING JOURNEY</div><h2>Make AI your<br/><span>engineering edge.</span></h2><p>Build the foundations in the right order, then apply them to reliable AI-powered products — one focused week at a time.</p><button className="primary-btn" onClick={()=>setPage(goalPlan.started ? "roadmap" : "settings")}>{goalPlan.started ? "Continue learning" : "Set up learning schedule"} <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orb-core"><BrainCircuit size={42}/></div><div className="float-chip chip-a"><Code2 size={14}/> Code</div><div className="float-chip chip-b"><Activity size={14}/> Build</div><div className="float-chip chip-c"><Lightbulb size={14}/> Learn</div></div></section>
        <div className="stats-grid"><Stat icon={<Gauge/>} label="Overall progress" value={progress+"%"} sub={completed+" of "+allTasks.length+" tasks done"} color="purple"/><Stat icon={<ListChecks/>} label="Tasks completed" value={String(completed)} sub="Across the unified 24-week curriculum" color="blue"/><Stat icon={<FolderKanban/>} label="Active projects" value={String(projects.filter(p=>p.status!=="Completed").length)} sub="Build proof of your skills" color="orange"/><Stat icon={<CalendarDays/>} label="Weekly target" value={goal} sub="Flexible — no daily streak" color="green"/></div>
        <GoalProgressCard completedWeeks={completedWeeks} weeksBehind={weeksBehind} targetDate={goalPlan.targetDate} projectedDate={projectedDate} formatDate={formatDate} />
                <section className="dashboard-snapshot" aria-label="Learning snapshot">
          <div className="snapshot-heading"><div><span className="eyebrow">AT A GLANCE</span><h3>Your engineering snapshot</h3></div><span className="snapshot-live"><span/> Live progress</span></div>
          <div className="snapshot-grid">
            <div className="snapshot-item"><span className="snapshot-icon"><Target size={17}/></span><div><small>Next milestone</small><b>{completedWeeks>=24?"Roadmap completed":completedWeeks+1+" / 24 weeks"}</b><em>{completedWeeks>=24?"Review your capstone":"Keep moving through the curriculum"}</em></div></div>
            <div className="snapshot-item"><span className="snapshot-icon teal"><Code2 size={17}/></span><div><small>Portfolio in progress</small><b>{projects.filter(p=>p.status!=="Completed").length} active projects</b><em>{projects.filter(p=>p.status==="Completed").length} completed and ready to showcase</em></div></div>
            <div className="snapshot-item"><span className="snapshot-icon amber"><ListChecks size={17}/></span><div><small>Remaining work</small><b>{Math.max(0,allTasks.length-completed)} tasks</b><em>{completed} completed across 24 weeks</em></div></div>
          </div>
        </section>
<div className="section-grid"><section className="panel roadmap-panel"><div className="panel-head"><div><h3>Roadmap progress</h3><p>Six phases · 24 focused weeks</p></div><button className="text-btn" onClick={()=>setPage("roadmap")}>View all <ArrowUpRight size={14}/></button></div><div className="overall-line"><div className="progress-track"><span style={{width:progress+"%"}}/></div><b>{progress}%</b></div><div className="phase-list">{curriculumPhases.map((phase)=>{const [start,end]=phase.weeks.split(/[–-]/).map(Number);const group=weeks.filter(w=>w.week>=start&&w.week<=end);const done=group.flatMap(w=>w.tasks).filter(t=>t.done).length;const total=group.flatMap(w=>w.tasks).length;return <button className="phase-row" key={phase.phase} onClick={()=>{setActiveWeek(start);setPage("roadmap")}}><div className="phase-number">{done===total?<Check size={15}/>:String(phase.phase).padStart(2,"0")}</div><div className="phase-info"><b>{phase.name}</b><span>Weeks {start}–{end}</span></div><div className="phase-meter"><div className="progress-track"><span style={{width:(total?done/total*100:0)+"%"}}/></div><small>{done}/{total}</small></div></button>})}</div></section>
        <section className="panel next-panel"><div className="panel-head"><div><h3>Next actions</h3><p>Small steps to keep your momentum</p></div><span className="tiny-icon"><ArrowUpRight size={15}/></span></div>{nextTasks.length?nextTasks.map(t=><button className="next-task" key={t.id} onClick={()=>{setActiveWeek(t.week);setPage("roadmap")}}><span className="empty-check"/><span><b>{t.title}</b><small>Week {t.week}</small></span><ArrowUpRight size={14}/></button>):<p className="muted">All roadmap tasks complete. Amazing work!</p>}<div className="focus-box"><Lightbulb size={17}/><div><b>Remember</b><span>Three to five focused hours every week beats a perfect plan you never start.</span></div></div></section></div>
    </>
  );
}
