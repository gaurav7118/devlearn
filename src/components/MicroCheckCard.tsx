import { useMemo, useState } from "react";
import { Check, ChevronDown, ExternalLink, RefreshCw } from "lucide-react";
import type { Skill } from "../types";
import { trackMicroCheckCompleted } from "../lib/analytics";
import { markResourceOpened } from "../lib/learnerPathStorage";
import {
  MICRO_CHECK_RATING_LABELS,
  deriveMicroCheckPrompts,
  loadMicroCheckResults,
  overallMicroCheckRating,
  recordMicroCheckResult,
  revisitSuggestions,
  saveMicroCheckResults,
  type MicroCheckRating,
  type MicroCheckResult,
} from "../lib/microCheck";
import { ResourceMeta } from "./SkillActionBits";
import { microCheckSampleLabel } from "../lib/clarityLabels";

const RATING_OPTIONS: MicroCheckRating[] = ["got-it", "shaky", "revisit"];

/**
 * Per-phase micro-check (Week 2): three explain-it-back prompts derived
 * from the phase's own skills, self-rated got it / shaky / revisit.
 * A mirror, not a gate — it never blocks progress, the route is
 * unchanged whatever the rating, and retaking is always allowed.
 * Results are stored on this device only (see lib/microCheck.ts).
 */
export default function MicroCheckCard({
  phaseId,
  phaseTitle,
  phaseSkills,
  nextPhaseTitle,
  defaultOpen = false,
  compact = false,
}: {
  phaseId: string;
  phaseTitle: string;
  /** This phase's skills on the learner's route, in route order. */
  phaseSkills: Skill[];
  /** Phase after this one on the route, for the got-it pointer. */
  nextPhaseTitle?: string;
  defaultOpen?: boolean;
  /** Phase-list rows: short visible label, full name in aria-label,
      so the toggle fits the compact row instead of its own line. */
  compact?: boolean;
}) {
  const prompts = useMemo(() => deriveMicroCheckPrompts(phaseSkills), [phaseSkills]);
  const [open, setOpen] = useState(defaultOpen);
  const [ratings, setRatings] = useState<(MicroCheckRating | undefined)[]>([]);
  const [result, setResult] = useState<MicroCheckResult | null>(
    () => loadMicroCheckResults()[phaseId] ?? null,
  );
  const [justCompleted, setJustCompleted] = useState(false);

  if (prompts.length === 0) return null;

  const allRated = prompts.every((_, index) => ratings[index]);
  const suggestions =
    result && justCompleted
      ? revisitSuggestions(prompts, ratings, phaseSkills)
      : [];

  const complete = () => {
    if (!allRated) return;
    const promptRatings = prompts.map((prompt, index) => ({
      skillId: prompt.skillId,
      rating: ratings[index] as MicroCheckRating,
    }));
    const next = recordMicroCheckResult(
      loadMicroCheckResults(),
      phaseId,
      promptRatings,
      new Date().toISOString(),
    );
    saveMicroCheckResults(next);
    setResult(next[phaseId]);
    setJustCompleted(true);
    trackMicroCheckCompleted(overallMicroCheckRating(promptRatings.map((item) => item.rating)));
  };

  const retake = () => {
    setRatings([]);
    setJustCompleted(false);
    setOpen(true);
  };

  return (
    <div className="micro-check">
      <button
        type="button"
        className="micro-check-toggle"
        aria-expanded={open}
        aria-controls={`micro-check-${phaseId}`}
        aria-label={
          compact
            ? `Phase check · ${microCheckSampleLabel(prompts.length)} (~5 min)${
                result && !justCompleted
                  ? ` · last time: ${MICRO_CHECK_RATING_LABELS[result.overall]}`
                  : ""
              }`
            : undefined
        }
        onClick={() => setOpen((current) => !current)}
      >
        <span>
          {compact ? "Phase check" : `Phase check · ${microCheckSampleLabel(prompts.length)} (~5 min)`}
          {result && !justCompleted
            ? compact
              ? ` · ${MICRO_CHECK_RATING_LABELS[result.overall]}`
              : ` · last time: ${MICRO_CHECK_RATING_LABELS[result.overall]}`
            : ""}
        </span>
        <ChevronDown size={14} className={open ? "rotated" : ""} />
      </button>
      {open && (
        <div id={`micro-check-${phaseId}`} className="micro-check-body">
          <p className="micro-check-intro">
            <b>{microCheckSampleLabel(prompts.length)}.</b> Say each answer out loud or in your head, then rate yourself honestly.
            This never blocks your route — it just shows where a quick revisit
            would help. Results stay on this device.
          </p>
          <ol className="micro-check-prompts">
            {prompts.map((prompt, index) => (
              <li key={`${prompt.skillId}-${index}`}>
                <p>{prompt.prompt}</p>
                <div
                  className="micro-check-ratings"
                  role="group"
                  aria-label={`Your rating for ${prompt.skillTitle}`}
                >
                  {RATING_OPTIONS.map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      className={
                        ratings[index] === rating
                          ? "mypath-chip selected"
                          : "mypath-chip"
                      }
                      aria-pressed={ratings[index] === rating}
                      onClick={() =>
                        setRatings((current) => {
                          const next = [...current];
                          next[index] = rating;
                          return next;
                        })
                      }
                    >
                      {MICRO_CHECK_RATING_LABELS[rating]}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          {!justCompleted ? (
            <button
              type="button"
              className="mypath-primary micro-check-submit"
              disabled={!allRated}
              onClick={complete}
            >
              <Check size={15} /> See my next step
            </button>
          ) : result?.overall === "got-it" ? (
            <div className="micro-check-outcome" role="status">
              <p>
                <b>Nicely done — {phaseTitle} is yours.</b>{" "}
                {nextPhaseTitle
                  ? `Next up on your route: ${nextPhaseTitle}. Carry on whenever you are ready; nothing here needs redoing.`
                  : "That was the last phase on this route — the whole path is complete."}
              </p>
              <button type="button" className="mypath-secondary" onClick={retake}>
                <RefreshCw size={14} /> Retake check
              </button>
            </div>
          ) : (
            <div className="micro-check-outcome" role="status">
              <p>
                <b>Good to know — that is exactly what this check is for.</b>{" "}
                Your route does not change and nothing is lost. If you want, give
                these a short revisit before moving on:
              </p>
              <ul className="micro-check-revisit">
                {suggestions.map(({ skill, rating, resource }) => (
                  <li key={skill.id}>
                    <b>{skill.title}</b>{" "}
                    <span>({MICRO_CHECK_RATING_LABELS[rating].toLowerCase()})</span>
                    {resource && (
                      <>
                        <a
                          className="resource-link"
                          href={resource.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => markResourceOpened(skill.id)}
                        >
                          {resource.title} <ExternalLink size={12} />
                        </a>
                        <ResourceMeta resource={resource} options={{ includeHours: true }} />
                      </>
                    )}
                  </li>
                ))}
              </ul>
              <p>
                {nextPhaseTitle
                  ? `Or carry on to ${nextPhaseTitle} and revisit later — your call, either way counts as progress.`
                  : "Or finish the route and revisit later — your call, either way counts as progress."}
              </p>
              <button type="button" className="mypath-secondary" onClick={retake}>
                <RefreshCw size={14} /> Retake check
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
