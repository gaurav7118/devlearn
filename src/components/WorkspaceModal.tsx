import type { Dispatch, SetStateAction } from "react";
import { X } from "lucide-react";

type ModalType = "note" | "project" | null;

interface WorkspaceModalProps {
  modal: ModalType;
  setModal: Dispatch<SetStateAction<ModalType>>;
  noteTitle: string;
  setNoteTitle: Dispatch<SetStateAction<string>>;
  noteBody: string;
  setNoteBody: Dispatch<SetStateAction<string>>;
  noteCategory: string;
  setNoteCategory: Dispatch<SetStateAction<string>>;
  projectName: string;
  setProjectName: Dispatch<SetStateAction<string>>;
  projectDescription: string;
  setProjectDescription: Dispatch<SetStateAction<string>>;
  projectStack: string;
  setProjectStack: Dispatch<SetStateAction<string>>;
  onAddNote: () => void;
  onAddProject: () => void;
}

export default function WorkspaceModal({
  modal,
  setModal,
  noteTitle,
  setNoteTitle,
  noteBody,
  setNoteBody,
  noteCategory,
  setNoteCategory,
  projectName,
  setProjectName,
  projectDescription,
  setProjectDescription,
  projectStack,
  setProjectStack,
  onAddNote,
  onAddProject,
}: WorkspaceModalProps) {
  if (!modal) return null;

  return (
    <div className="modal-backdrop" onClick={() => setModal(null)}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <h3>{modal === "note" ? "Add knowledge note" : "Add a project"}</h3>
          <button className="icon-btn" onClick={() => setModal(null)} aria-label="Close dialog">
            <X size={17} />
          </button>
        </div>
        {modal === "note" ? (
          <>
            <label htmlFor="note-title">Title</label>
            <input id="note-title" value={noteTitle} onChange={(event) => setNoteTitle(event.target.value)} placeholder="e.g. Vector search trade-offs" />
            <label htmlFor="note-category">Category</label>
            <select id="note-category" value={noteCategory} onChange={(event) => setNoteCategory(event.target.value)}>
              <option>AI Engineering</option><option>Python</option><option>Engineering</option>
              <option>AI Safety</option><option>System Design</option><option>Interview Prep</option>
            </select>
            <label htmlFor="note-body">Your notes</label>
            <textarea id="note-body" value={noteBody} onChange={(event) => setNoteBody(event.target.value)} placeholder="Capture the concept, example, trade-offs and questions..." />
            <button className="primary-btn full-btn" onClick={onAddNote}>Save note</button>
          </>
        ) : (
          <>
            <label htmlFor="project-name">Project name</label>
            <input id="project-name" value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. AI support copilot" />
            <label htmlFor="project-description">Description</label>
            <textarea id="project-description" value={projectDescription} onChange={(event) => setProjectDescription(event.target.value)} placeholder="What problem does it solve?" />
            <label htmlFor="project-stack">Tech stack</label>
            <input id="project-stack" value={projectStack} onChange={(event) => setProjectStack(event.target.value)} placeholder="React · Node · Python" />
            <button className="primary-btn full-btn" onClick={onAddProject}>Add project</button>
          </>
        )}
      </div>
    </div>
  );
}
