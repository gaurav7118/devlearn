import { useEffect, useRef, useState } from "react";
import { ChevronDown, ExternalLink, Undo2, X } from "lucide-react";
import { prerequisiteBadgeText, prerequisiteNoteText } from "../lib/pathProgress";
import { goToPrerequisiteLabel, knowPrerequisiteLabel } from "../lib/clarityLabels";
import type { Skill, SkillResource } from "../types";
import { resourceMetaDeclutter, type ResourceMetaOptions } from "../lib/resourceLabels";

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
  const titles = missing.map((skill) => skill.title);
  const fullNames = titles.join(", ");
  return (
    <div className="prereq-note" role="note">
      <span title={fullNames}>{prerequisiteNoteText(titles)}</span>
      <span className="prereq-note-actions">
        <button
          type="button"
          className="mypath-link"
          title={fullNames}
          aria-label={`Go to prerequisite: ${fullNames}`}
          onClick={onDoFirst}
        >
          {goToPrerequisiteLabel(titles)}
        </button>
        <button
          type="button"
          className="mypath-link"
          title={fullNames}
          aria-label={`Mark prerequisite as already known: ${fullNames}`}
          onClick={onKnowToo}
        >
          {knowPrerequisiteLabel(titles)}
        </button>
      </span>
    </div>
  );
}

/**
 * Quiet prerequisite indicator for a collapsed skill row, so the
 * dependency is visible before the checkbox is ever tapped. Renders
 * nothing once the prerequisites are done or known.
 */
export function PrerequisiteBadge({ missing }: { missing: Skill[] }) {
  const text = prerequisiteBadgeText(missing.map((skill) => skill.title));
  if (!text) return null;
  return <span className="prereq-badge">{text}</span>;
}

export type ToastAction = { label: string; onClick: () => void };

type Toast<T> = { message: string; previous: T; action?: ToastAction; warning?: boolean };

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

  const show = (
    message: string,
    previous: T,
    options?: { action?: ToastAction; warning?: boolean },
  ) => {
    clearTimer();
    setToast({ message, previous, action: options?.action, warning: options?.warning });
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
  /** Extra toast action (e.g. "Go to <prerequisite>"): marking stands, toast closes. */
  const runAction = () => {
    const action = toast?.action;
    dismiss();
    action?.onClick();
  };
  return { toast, show, undo, dismiss, runAction };
}

export function UndoToast({
  message,
  onUndo,
  onDismiss,
  action,
  onAction,
  warning = false,
}: {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  action?: ToastAction;
  onAction?: () => void;
  warning?: boolean;
}) {
  return (
    <div
      className={warning ? "undo-toast warning" : "undo-toast"}
      role="status"
      aria-live="polite"
    >
      <span>{message}</span>
      {action && onAction && (
        <button type="button" className="undo-toast-action" onClick={onAction}>
          {action.label}
        </button>
      )}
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

/**
 * External resource link whose icon can never orphan on its own
 * line: the last word + icon are one nowrap unit (declutter
 * 1 Jan 2027; long freeCodeCamp titles wrapped the icon alone).
 */
export function ResourceLink({
  title,
  url,
  onClick,
}: {
  title: string;
  url: string;
  onClick?: () => void;
}) {
  const cut = title.lastIndexOf(" ");
  const head = cut > 0 ? title.slice(0, cut + 1) : "";
  const tail = cut > 0 ? title.slice(cut + 1) : title;
  return (
    <a className="resource-link" href={url} target="_blank" rel="noreferrer" onClick={onClick}>
      {head}
      <span className="resource-link-tail">
        {tail} <ExternalLink size={12} aria-hidden="true" />
      </span>
    </a>
  );
}

/**
 * Resource meta, decluttered (1 Jan 2027): one decision line —
 * Recommended · Video · source · ~hours · free — plus a Details
 * toggle holding level/year/language/checked/speed chips and the
 * why. Chips collapsed by default; nothing deleted.
 */
export function ResourceMeta({
  resource,
  options,
}: {
  resource: SkillResource;
  options?: ResourceMetaOptions;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { summary, detailChips, why, whyFull } = resourceMetaDeclutter(resource, options);
  return (
    <span className="resource-meta">
      <span className="resource-meta-line">
        <span className="resource-meta-summary">{summary}</span>
        <button
          type="button"
          className="resource-details-toggle"
          aria-expanded={detailsOpen}
          aria-label={`${detailsOpen ? "Hide" : "Show"} details for ${resource.title}`}
          onClick={() => setDetailsOpen((current) => !current)}
        >
          Details
          <ChevronDown size={12} className={detailsOpen ? "rotated" : ""} aria-hidden="true" />
        </button>
      </span>
      {detailsOpen && (
        <span className="resource-details">
          <span className="resource-chips">
            {detailChips.map((chip) => (
              <span className="resource-chip" key={chip}>{chip}</span>
            ))}
          </span>
          <span className="resource-why" title={whyFull}>Why: {why}</span>
        </span>
      )}
    </span>
  );
}
