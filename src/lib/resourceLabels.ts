import type { ResourceLevel, SkillResource } from "../types";
import { resourceLevel } from "./pathPresentation";

/**
 * Resource labels (Week 1 PR 2): every resource a learner sees shows
 * its level, source, why it was chosen and — where curation recorded
 * it — when it was last checked. Everything here is derived from the
 * resource's existing metadata (kind, level, language, host, creator
 * in the title); nothing is invented. In particular a missing
 * lastChecked stays missing: most videos carry one, most docs/courses
 * do not yet, and the UI must not pretend otherwise.
 */

const KIND_LABEL: Record<SkillResource["kind"], string> = {
  video: "Video",
  docs: "Docs",
  course: "Course",
  article: "Article",
  exercise: "Exercise",
};

const LEVEL_LABEL: Record<ResourceLevel, string> = {
  basics: "Basics",
  core: "Core",
  deep: "Deep",
};

/** Friendly names for hosts whose domain alone reads as jargon. */
const HOST_LABEL: Record<string, string> = {
  "youtube.com": "YouTube",
  "docs.python.org": "Python docs",
  "developer.mozilla.org": "MDN",
  "docs.github.com": "GitHub Docs",
  "github.com": "GitHub",
  "huggingface.co": "Hugging Face",
  "platform.openai.com": "OpenAI docs",
  "cookbook.openai.com": "OpenAI Cookbook",
  "docs.anthropic.com": "Anthropic docs",
  "docs.langchain.com": "LangChain docs",
  "docs.llamaindex.ai": "LlamaIndex docs",
  "code.visualstudio.com": "VS Code docs",
  "git-scm.com": "Git docs",
  "fastapi.tiangolo.com": "FastAPI docs",
  "ai-sdk.dev": "Vercel AI SDK docs",
  "kaggle.com": "Kaggle",
  "realpython.com": "Real Python",
  "eugeneyan.com": "Eugene Yan",
  "huyenchip.com": "Chip Huyen",
};

/**
 * Creator named in the curated title, e.g. "Git Crash Course
 * (freeCodeCamp)" -> "freeCodeCamp". Returns "" when the title does
 * not name one — the host label is used instead.
 */
export const resourceCreator = (resource: SkillResource): string => {
  const match = /\(([^()]{2,40})\)\s*(?:—.*)?$/.exec(resource.title.trim());
  if (!match) return "";
  const candidate = match[1].trim();
  // Skip parentheticals that are notes, not names ("skip to 12:30",
  // "2027", "Part 1") — a creator name has no digits or colons.
  if (/[\d:]/.test(candidate)) return "";
  return candidate;
};

/** Source name: creator when curated, otherwise the site itself. */
export const resourceSource = (resource: SkillResource): string => {
  const creator = resourceCreator(resource);
  if (creator) return creator;
  try {
    const host = new URL(resource.url).hostname.replace(/^www\./, "");
    return HOST_LABEL[host] ?? host;
  } catch {
    return "External site";
  }
};

/**
 * Why this resource is on the route, derived only from metadata the
 * curation already recorded. Deliberately plain: it explains the
 * pick's role, it does not claim a review that never happened.
 */
export const resourceWhyChosen = (resource: SkillResource): string => {
  if (resource.language && resource.language !== "English") {
    return `${resource.language} alternative from an Indian creator`;
  }
  if (resource.shared) return "Shared reference, continued across skills";
  const level = resourceLevel(resource);
  if (level === "deep") return "Deep material: internals and trade-offs";
  if (level === "basics") return "Foundations first, assumes little prior knowledge";
  switch (resource.kind) {
    case "docs":
      return "Reference to verify details while you build";
    case "exercise":
      return "Hands-on practice for this skill";
    case "course":
      return "Structured course covering this skill end to end";
    case "article":
      return "Focused read on this skill";
    default:
      return "Core explanation matched to this skill";
  }
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** "2026-12" -> "checked Dec 2026"; "" when curation recorded none. */
export const resourceCheckedLabel = (resource: SkillResource): string => {
  const match = /^(\d{4})-(\d{2})$/.exec(resource.lastChecked ?? "");
  if (!match) return "";
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `checked ${month} ${match[1]}` : "";
};

export type ResourceMetaOptions = {
  recommended?: boolean;
  /** Context-aware level label (e.g. "Basics refresher"); overrides the plain level. */
  levelLabel?: string;
  speedTip?: string;
  includeHours?: boolean;
};

/**
 * The one meta line every resource surface renders, so Today, Roadmap
 * and alternatives can never drift apart:
 * "Recommended · Core · Video: freeCodeCamp · 2025 · checked Dec 2026
 *  · Why: … · ~1h · free"
 */
export const resourceMetaLine = (
  resource: SkillResource,
  options: ResourceMetaOptions = {},
): string => {
  const segments = [
    options.recommended ? "Recommended" : "",
    options.levelLabel || LEVEL_LABEL[resourceLevel(resource)],
    `${KIND_LABEL[resource.kind]}: ${resourceSource(resource)}`,
    resource.publishedYear ? String(resource.publishedYear) : "",
    resource.language && resource.language !== "English" ? resource.language : "",
    resourceCheckedLabel(resource),
    `Why: ${resourceWhyChosen(resource)}`,
    options.speedTip ?? "",
    options.includeHours && resource.hours ? `~${resource.hours}h` : "",
    "free",
  ];
  return segments.filter(Boolean).join(" · ");
};

/** Short why for chip rendering; full sentence stays in resourceWhyChosen. */
export const resourceWhyShort = (resource: SkillResource): string => {
  if (resource.language && resource.language !== "English") return `${resource.language} alternative`;
  if (resource.shared) return "Shared reference";
  const level = resourceLevel(resource);
  if (level === "deep") return "Deep material";
  if (level === "basics") return "Foundations first";
  switch (resource.kind) {
    case "docs": return "Reference while you build";
    case "exercise": return "Hands-on practice";
    case "course": return "Structured course";
    case "article": return "Focused read";
    default: return "Core explanation";
  }
};

export type ResourceMetaChips = { chips: string[]; why: string; whyFull: string };

/**
 * Scannable chip form of the meta line (density Phase 1, 31 Dec
 * screenshots): same facts as resourceMetaLine — recommended, level,
 * kind/source, year, language, checked, speed tip, hours, free —
 * as short chips plus a short why, instead of one grey wall.
 */
export const resourceMetaChips = (
  resource: SkillResource,
  options: ResourceMetaOptions = {},
): ResourceMetaChips => ({
  chips: [
    options.recommended ? "Recommended" : "",
    options.levelLabel || LEVEL_LABEL[resourceLevel(resource)],
    `${KIND_LABEL[resource.kind]} · ${resourceSource(resource)}`,
    resource.publishedYear ? String(resource.publishedYear) : "",
    resource.language && resource.language !== "English" ? resource.language : "",
    resourceCheckedLabel(resource),
    options.speedTip ?? "",
    options.includeHours && resource.hours ? `~${resource.hours}h` : "",
    "free",
  ].filter(Boolean),
  why: resourceWhyShort(resource),
  whyFull: resourceWhyChosen(resource),
});

export type ResourceMetaDeclutter = {
  summary: string;
  detailChips: string[];
  why: string;
  whyFull: string;
};

/**
 * Declutter form (1 Jan 2027): one decision line up front —
 * Recommended · Video · source · ~hours · free — with level, year,
 * language, checked date, speed tip and the (usually generic) why
 * behind a Details toggle. Same facts, less cognitive load.
 */
export const resourceMetaDeclutter = (
  resource: SkillResource,
  options: ResourceMetaOptions = {},
): ResourceMetaDeclutter => ({
  summary: [
    options.recommended ? "Recommended" : "",
    KIND_LABEL[resource.kind],
    resourceSource(resource),
    resource.hours ? `~${resource.hours}h` : "",
    "free",
  ].filter(Boolean).join(" · "),
  detailChips: [
    options.levelLabel || LEVEL_LABEL[resourceLevel(resource)],
    resource.publishedYear ? String(resource.publishedYear) : "",
    resource.language && resource.language !== "English" ? resource.language : "",
    resourceCheckedLabel(resource),
    options.speedTip ?? "",
  ].filter(Boolean),
  why: resourceWhyShort(resource),
  whyFull: resourceWhyChosen(resource),
});
