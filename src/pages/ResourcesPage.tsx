import PageIntro from "../components/PageIntro";
import { unifiedResourceLibrary } from "../data/unifiedCurriculum";
import { ExternalLink } from "lucide-react";

export default function ResourcesPage() {
  return {page==="resources"&&<><PageIntro eyebrow="CURATED LEARNING" title="Resources & references" subtitle="A combined library of official docs and practical resources aligned to the unified curriculum."/><div className="resource-grid">{unifiedResourceLibrary.map((r,i)=><a className="resource-card" href={r.url} target="_blank" rel="noreferrer" key={i}><div className="resource-icon"><BookOpen size={19}/></div><div className="resource-content"><span className="category-tag">{r.kind}</span><h3>{r.title}</h3><p>{r.note}</p></div><ExternalLink size={15}/></a>)}</div><div className="info-banner"><CircleHelp size={18}/><span>Start with official documentation and build something small after each topic. Add your own links as you discover useful material.</span></div></>};
}
