import { Check } from "lucide-react";
import type { Skill } from "../types";

/**
 * Inline soft guardrail for Done/Known (never a hard block):
 * blind Done clicks and unfinished prerequisites ask once, with
 * "I know those too" and "Do those first" escapes for experienced
 * learners who legitimately know the prerequisites.
 */
export default function SkillActionConfirm({
  skillTitle,
  target,
  incompletePrerequisites,
  onConfirm,
  onConfirmWithPrerequisitesKnown,
  onDoPrerequisitesFirst,
  onCancel,
}: {
  skillTitle: string;
  target: "done" | "known";
  incompletePrerequisites: Skill[];
  onConfirm: () => void;
  onConfirmWithPrerequisitesKnown: () => void;
  onDoPrerequisitesFirst: () => void;
  onCancel: () => void;
}) {
  const hasPrerequisites = incompletePrerequisites.length > 0;
  return (
    <div className="skill-confirm" role="alertdialog" aria-label={`Confirm ${skillTitle}`}>
      <p>
        {hasPrerequisites ? (
          <>
            <b>{skillTitle}</b> builds on{" "}
            {incompletePrerequisites.map((skill) => skill.title).join(", ")}, which{" "}
            {incompletePrerequisites.length === 1 ? "isn't" : "aren't"} done yet.
          </>
        ) : (
          <>
            Mark <b>{skillTitle}</b> done? You can revisit its resources anytime.
          </>
        )}
      </p>
      <div className="skill-confirm-actions">
        <button type="button" className="mypath-primary" onClick={onConfirm}>
          <Check size={14} /> {hasPrerequisites ? "Mark anyway" : "Yes, mark done"}
        </button>
        {hasPrerequisites && (
          <>
            <button
              type="button"
              className="mypath-secondary"
              onClick={onConfirmWithPrerequisitesKnown}
            >
              I know {incompletePrerequisites.length === 1 ? "that" : "those"} too
            </button>
            <button
              type="button"
              className="mypath-secondary"
              onClick={onDoPrerequisitesFirst}
            >
              Do {incompletePrerequisites.length === 1 ? "that" : "those"} first
            </button>
          </>
        )}
        <button type="button" className="mypath-secondary" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {target === "known" && hasPrerequisites && (
        <p className="mypath-hint">
          Skipping is fine if you know it — this is just a heads-up, not a block.
        </p>
      )}
    </div>
  );
}
