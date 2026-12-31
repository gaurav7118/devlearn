import { useState } from "react";
import { Clock3, ExternalLink, LifeBuoy, X } from "lucide-react";
import type { Skill, SkillResource } from "../types";
import { trackStuckUsed } from "../lib/analytics";
import { markResourceOpened } from "../lib/learnerPathStorage";
import { deriveStuckOptions } from "../lib/microCheck";
import { ResourceMeta } from "./SkillActionBits";

/**
 * "I'm stuck" smaller step (Week 2) for one Today focus skill: a
 * 15-minute slice, a basics-refresher alternative when the skill
 * carries one, or a tiny-build variant — all derived from existing
 * route data, each with an honest time label. Dismissing returns to
 * the plan exactly as it was; nothing is rescheduled or marked.
 */
export default function StuckStep({
  skill,
  resource,
}: {
  skill: Skill;
  resource?: SkillResource;
}) {
  const [open, setOpen] = useState(false);
  const options = deriveStuckOptions({ skill, resource });

  const toggle = () => {
    if (!open) trackStuckUsed();
    setOpen((current) => !current);
  };

  return (
    <div className="stuck-step">
      <button
        type="button"
        className="stuck-toggle"
        aria-label="I'm stuck — smaller step"
        aria-expanded={open}
        aria-controls={`stuck-${skill.id}`}
        onClick={toggle}
      >
        <LifeBuoy size={13} /> I&rsquo;m stuck
      </button>
      {open && (
        <div id={`stuck-${skill.id}`} className="stuck-body" role="note" aria-label={`Smaller steps for ${skill.title}`}>
          <p className="stuck-intro">
            Stuck is normal — it usually means the step is too big, not that
            you are behind. Pick one smaller step; your plan stays exactly
            as it is either way.
          </p>
          <ul className="stuck-options">
            {options.map((option) => (
              <li key={option.kind}>
                <b>
                  {option.title}{" "}
                  <span className="stuck-minutes">
                    <Clock3 size={12} /> ~{option.minutes} min
                  </span>
                </b>
                <p>{option.detail}</p>
                {option.resource && option.kind !== "slice" && (
                  <>
                    <a
                      className="resource-link"
                      href={option.resource.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => markResourceOpened(skill.id)}
                    >
                      {option.resource.title} <ExternalLink size={12} />
                    </a>
                    <ResourceMeta resource={option.resource} options={{ includeHours: true }} />
                  </>
                )}
              </li>
            ))}
          </ul>
          <button type="button" className="mypath-secondary stuck-dismiss" onClick={() => setOpen(false)}>
            <X size={14} /> Back to my plan
          </button>
        </div>
      )}
    </div>
  );
}
