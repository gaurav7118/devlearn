import { useMemo, useState } from "react";
import PageIntro from "../components/PageIntro";
import type { Note } from "../types";
import { Plus, Search, Trash2 } from "lucide-react";

interface KnowledgePageProps {
  notes: Note[];
  filteredNotes: Note[];
  search: string;
  setSearch: (value: string) => void;
  onDeleteNote: (id: string) => void;
  onRestoreNote: (note: Note) => void;
  onAddNote: () => void;
}

export default function KnowledgePage({ notes, filteredNotes, search, setSearch, onDeleteNote, onRestoreNote, onAddNote }: KnowledgePageProps) {
  const [category, setCategory] = useState("All");
  const [deleted, setDeleted] = useState<Note | null>(null);
  // Categories derive from the notes themselves, so the filter row
  // stays put after adding a note (audit: filters vanished).
  const categories = useMemo(
    () => ["All", ...[...new Set(notes.map((note) => note.category))].sort()],
    [notes],
  );
  const visible = category === "All"
    ? filteredNotes
    : filteredNotes.filter((note) => note.category === category);
  const remove = (note: Note) => {
    onDeleteNote(note.id);
    setDeleted(note);
  };
  return <>
    <PageIntro eyebrow="YOUR SECOND BRAIN" title="Knowledge base" subtitle="Capture concepts, patterns, decisions and lessons as you learn." action={notes.length ? <button className="primary-btn" onClick={onAddNote}><Plus size={16}/> Add note</button> : undefined}/>
    {notes.length > 0 && <div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search notes, concepts or categories..." aria-label="Search notes"/></div>}
    {categories.length > 1 && (
      <div className="mypath-chips knowledge-filters" role="group" aria-label="Filter notes by category">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className={category === item ? "mypath-chip selected" : "mypath-chip"}
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
    )}
    <div className="note-grid">
      {visible.map(n=><article className="note-card" key={n.id}><div className="note-top"><span className="category-tag">{n.category}</span><button className="icon-btn subtle" onClick={()=>remove(n)} title="Delete note" aria-label={`Delete note ${n.title}`}><Trash2 size={15}/></button></div><h3>{n.title}</h3><p>{n.body}</p><small>{n.date}</small></article>)}
      {visible.length===0&&<div className="empty-state"><p>{notes.length ? "No notes match your search." : "No notes yet. Capture the first concept you want to remember."}</p>{notes.length===0&&<button className="primary-btn" onClick={onAddNote}><Plus size={16}/> Add note</button>}</div>}
    </div>
    {deleted && (
      <div className="undo-toast" role="status" aria-live="polite">
        <span>Deleted “{deleted.title}”</span>
        <button
          type="button"
          className="undo-toast-action"
          onClick={() => { onRestoreNote(deleted); setDeleted(null); }}
        >
          Undo
        </button>
        <button type="button" className="undo-toast-close" aria-label="Dismiss" onClick={() => setDeleted(null)}>×</button>
      </div>
    )}
  </>;
}
