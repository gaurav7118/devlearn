import type { Dispatch, SetStateAction } from "react";
import PageIntro from "../components/PageIntro";
import { projectGuides } from "../data/projectGuides";
import { flagshipArchitecture } from "../data/unifiedCurriculum";
import type { Project } from "../types";
import { Code2, Plus, Trash2 } from "lucide-react";

interface ProjectsPageProps {
  projects: Project[];
  setProjects: Dispatch<SetStateAction<Project[]>>;
  setProjectStatus: (id: string, status: string) => void;
  onAddProject: () => void;
}

export default function ProjectsPage({ projects, setProjects, setProjectStatus, onAddProject }: ProjectsPageProps) {
  return <><PageIntro eyebrow="LEARN BY SHIPPING" title="Build your portfolio" subtitle="Turn concepts into demonstrable engineering work." action={<button className="primary-btn" onClick={onAddProject}><Plus size={16}/> Add project</button>}/><div className="project-grid">{projects.map(p=>{const guide=projectGuides.find(g=>g.id===p.id);return <article className="project-card" key={p.id} data-status={p.status.toLowerCase().replace(/\s+/g,"-")}><div className="project-icon"><Code2 size={21}/></div><div className="project-heading"><h3>{p.name}</h3><button className="icon-btn subtle" onClick={()=>setProjects(xs=>xs.filter(x=>x.id!==p.id))} aria-label={"Remove "+p.name}><Trash2 size={15}/></button></div><p>{p.description}</p><div className="stack-line">{p.stack}</div><div className="project-footer"><select className="project-status-select" value={p.status} onChange={e=>setProjectStatus(p.id,e.target.value)} aria-label={"Status for "+p.name}><option>Planned</option><option>In progress</option><option>Completed</option></select><span className="project-status-dot"/></div>{guide&&<details className="project-guide"><summary>View build plan and acceptance criteria</summary><p>{guide.outcome}</p>{guide.milestones.map((m,i)=><section key={i}><b>{m.title}</b><ol>{m.steps.map((step,j)=><li key={j}>{step}</li>)}</ol><b>Done when</b><ul>{m.acceptance.map((item,j)=><li key={j}>{item}</li>)}</ul></section>)}<b>Optional stretch goals</b><ul>{guide.stretch.map((item,i)=><li key={i}>{item}</li>)}</ul></details>}</article>})}</div><section className="panel" style={{padding:20,marginTop:22}}><h3>Flagship repository architecture</h3><p>Use this as the target monorepo structure for the Enterprise AI Knowledge Assistant.</p><pre style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7,background:"var(--surface-2, #111827)",padding:14,borderRadius:10}}>{flagshipArchitecture.map(x=>"├── "+x).join("\n")}</pre><p><b>Required engineering artefacts:</b> architecture diagram, ADRs, API contracts, database schema, evaluation dataset, security tests, performance report, CI/CD and deployment runbook.</p></section></>;
}
