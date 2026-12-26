import { useEffect, useRef, useState } from "react";
import { Undo2, X } from "lucide-react";
import { prerequisiteNoteText } from "../lib/pathProgress";
import type { Skill } from "../types";

/**
 * Upfront prerequisite heads-up, shown in the expanded skill before any
 * action — never a post-click confirmation panel and never a block.
 * Tapping the checkbox still just marks the skill done; these two quiet
 * links are there for learners who want to reorder or claim the
 * prerequisites as known.
 */
export function PrerequisiteNote({
  missing,
  onDoFirst,
  onKnowToo,
}: {
  missing: Skill[];
  onDoFirst: () => void;
  onKnowToo: () => void;
}) {
  if (missing.length === 0) return null;
  return (
    <p className="prereq-note" role="note">
      <span>{prerequisiteNoteText(missing.map((skill) => skill.title))}</span>{" "}
      <button type="button" className="mypath-link" onClick={onDoFirst}>
        Do {missing.length === 1 ? "that" : "those"} first
      </button>{" "}
      ·{" "}
      <button type="button" className="mypath-link" onClick={onKnowToo}>
        I know {missing.length === 1 ? "that" : "those"} too
      </button>
    </p>
  );
}

type Toast<T> = { message: string; previous: T };

/**
 * Undo toast state: actions apply immediately (checkbox = done), and
 * Undo restores the exact previous snapshot. Auto-dismisses; a new
 * action replaces the toast (and its snapshot) so Undo always reverts
 * the most recent change.
 */
export function useUndoToast<T>(restore: (previous: T) => void, timeoutMs = 6000) {
  const [toast, setToast] = useState<Toast<T> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clearTimer, []);

  const show = (message: string, previous: T) => {
    clearTimer();
    setToast({ message, previous });
    timer.current = setTimeout(() => setToast(null), timeoutMs);
  };
  const undo = () => {
    if (!toast) return;
    clearTimer();
    restoreRef.current(toast.previous);
    setToast(null);
  };
  const dismiss = () => {
    clearTimer();
    setToast(null);
  };
  return { toast, show, undo, dismiss };
}

export function UndoToast({
  message,
  onUndo,
  onDismiss,
}: {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="undo-toast" role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="undo-toast-action" onClick={onUndo}>
        <Undo2 size={13} /> Undo
      </button>
      <button
        type="button"
        className="undo-toast-close"
        aria-label="Dismiss"
        onClick={onDismiss}
      >
        <X size={13} />
      </button>
    </div>
  );
}
