import type { Dispatch, SetStateAction } from "react";
import PageIntro from "../components/PageIntro";
import { unifiedInterviewQuestions, dsaProblems } from "../data/unifiedCurriculum";
import { BrainCircuit, ChevronDown, ExternalLink } from "lucide-react";

interface InterviewPageProps {
  dsaDone: string[];
  setDsaDone: Dispatch<SetStateAction<string[]>>;
}

export default function InterviewPage({ dsaDone, setDsaDone }: InterviewPageProps) {
  return <><PageIntro eyebrow="CAREER READINESS" title="Interview preparation" subtitle="Practice explaining programming, backend, AI, architecture and production trade-offs as you progress."/><div className="interview-banner"><div className="interview-icon"><BrainCircuit size={25}/></div><div><h3>Think like a strong software and AI engineer.</h3><p>Don't just memorize definitions. Explain decisions, failure modes, trade-offs and how you would measure success.</p></div></div><div className="question-list">{unifiedInterviewQuestions.map((q,i)=><details className="question-card" key={i}><summary><span className="q-number">{String(i+1).padStart(2,"0")}</span><span><b>{q.category}</b><small>{q.question}</small></span><ChevronDown size={17}/></summary><div className="answer-hint"><b>What a strong answer should cover</b><p>{q.strongAnswer}</p></div></details>)}</div>
        <section className="panel" style={{padding:20,marginTop:22}}>
          <div className="panel-head"><div><h3>DSA practice — {dsaProblems.length} problems</h3><p>One or two problems per week; revise patterns before interviews.</p></div><b>{dsaDone.length}/{dsaProblems.length}</b></div>
          <div className="progress-track"><span style={{width:(dsaDone.length/dsaProblems.length*100)+"%"}}/></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",gap:8,marginTop:16}}>
            {dsaProblems.map((p,i)=><label key={p} className="task-row" style={{display:"flex",alignItems:"center",gap:9}}><input type="checkbox" checked={dsaDone.includes(p)} onChange={e=>setDsaDone(old=>e.target.checked?[...old,p]:old.filter(x=>x!==p))}/><span>{String(i+1).padStart(2,"0")}. {p}</span></label>)}
          </div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}><a className="secondary-btn" href="https://neetcode.io/roadmap" target="_blank" rel="noreferrer">NeetCode roadmap <ExternalLink size={14}/></a><a className="secondary-btn" href="https://leetcode.com/" target="_blank" rel="noreferrer">LeetCode <ExternalLink size={14}/></a></div>
        </section></>;
}
