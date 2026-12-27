import PageIntro from "../components/PageIntro";
import type { Note } from "../types";
import { Plus, Search, Trash2 } from "lucide-react";

interface KnowledgePageProps {
  notes: Note[];
  filteredNotes: Note[];
  search: string;
  setSearch: (value: string) => void;
  onDeleteNote: (id: string) => void;
  onAddNote: () => void;
}

export default function KnowledgePage({ notes, filteredNotes, search, setSearch, onDeleteNote, onAddNote }: KnowledgePageProps) {
  return <><PageIntro eyebrow="YOUR SECOND BRAIN" title="Knowledge base" subtitle="Capture concepts, patterns, decisions and lessons as you learn." action={<button className="primary-btn" onClick={onAddNote}><Plus size={16}/> Add note</button>}/><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search notes, concepts or categories..." aria-label="Search notes"/></div><div className="note-grid">{filteredNotes.map(n=><article className="note-card" key={n.id}><div className="note-top"><span className="category-tag">{n.category}</span><button className="icon-btn subtle" onClick={()=>onDeleteNote(n.id)} title="Delete note" aria-label={`Delete note ${n.title}`}><Trash2 size={15}/></button></div><h3>{n.title}</h3><p>{n.body}</p><small>{n.date}</small></article>)}{filteredNotes.length===0&&<div className="empty-state"><p>{notes.length ? "No notes match your search." : "No notes yet. Capture the first concept you want to remember."}</p><button className="primary-btn" onClick={onAddNote}><Plus size={16}/> Add note</button></div>}</div></>;
}
