import { useDialogFocus } from "../hooks/useDialogFocus";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import { X } from "lucide-react";

type ModalType = "note" | null;

interface WorkspaceModalProps {
  modal: ModalType;
  setModal: Dispatch<SetStateAction<ModalType>>;
  noteTitle: string;
  setNoteTitle: Dispatch<SetStateAction<string>>;
  noteBody: string;
  setNoteBody: Dispatch<SetStateAction<string>>;
  noteCategory: string;
  setNoteCategory: Dispatch<SetStateAction<string>>;
  onAddNote: () => void;
}

export default function WorkspaceModal(props: WorkspaceModalProps) {
  const {
    modal, setModal, noteTitle, setNoteTitle, noteBody, setNoteBody, noteCategory, setNoteCategory,
    onAddNote,
  } = props;
  const dialogRef = useDialogFocus<HTMLDivElement>(Boolean(modal), () => setModal(null));

  if (!modal) return null;
  const submit = (event: FormEvent, action: () => void) => { event.preventDefault(); action(); };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
      <div className="modal" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title">
        <div className="modal-head">
          <h3 id="workspace-dialog-title">Add knowledge note</h3>
          <button type="button" className="icon-btn" onClick={() => setModal(null)} aria-label="Close dialog"><X size={17} /></button>
        </div>
          <form onSubmit={(event) => submit(event, onAddNote)}>
            <label htmlFor="note-title">Title</label>
            <input id="note-title" required maxLength={120} value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="e.g. Vector search trade-offs" />
            <label htmlFor="note-category">Category</label>
            <select id="note-category" value={noteCategory} onChange={(event) => setNoteCategory(event.target.value)}>
              <option>AI Engineering</option><option>Python</option><option>Engineering</option><option>AI Safety</option><option>System Design</option><option>Interview Prep</option>
            </select>
            <label htmlFor="note-body">Your notes</label>
            <textarea id="note-body" maxLength={10000} value={noteBody} onChange={(event) => setNoteBody(event.target.value)} placeholder="Capture the concept, example, trade-offs and questions..." />
            <div className="modal-actions"><button type="button" className="secondary-btn" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="primary-btn" disabled={!noteTitle.trim() || !noteBody.trim()}>Save note</button></div>
          </form>
      </div>
    </div>
  );
}
