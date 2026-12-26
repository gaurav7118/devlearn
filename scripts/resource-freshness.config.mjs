/**
 * Shared resource-freshness policy.
 *
 * Single source of truth used by BOTH the graph test
 * (tests/skillGraph.test.mjs) and the monthly checker
 * (scripts/check-resource-freshness.mjs) so the two can never drift.
 *
 * Volatility = how fast a topic's materials go stale:
 * - volatile: LLM APIs, agents, frameworks, tools, cloud, job market.
 *   A stale video here teaches dead APIs/UIs. Flag videos older than
 *   currentYear - 2.
 * - medium: libraries/tools whose APIs change materially every few
 *   years (pandas, FastAPI, PyTorch, React...). Flag videos older than
 *   currentYear - 3.
 * - evergreen (everything else): Git, HTTP, SQL, maths, regex, CS
 *   fundamentals. Older is fine if still accurate/best; no age flag,
 *   only dead-link checks.
 */
export const VOLATILE_SKILLS = new Set([
  "hf-ecosystem", "llm-landscape", "llm-apis", "llm-apis-typescript",
  "prompt-design", "structured-outputs", "streaming-ux",
  "context-engineering", "multimodal-basics", "open-models-local",
  "llm-app-frameworks", "rapid-prototyping", "embeddings",
  "vector-databases", "document-ingestion", "retrieval-quality",
  "rag-evaluation", "advanced-rag", "tool-use-agents",
  "agent-frameworks", "agent-memory-planning", "multi-agent",
  "mcp-tools", "agent-evaluation", "computer-use-code-agents",
  "evals-fundamentals", "guardrails-safety", "cost-latency",
  "observability", "cloud-basics", "fine-tuning-basics",
  "inference-serving", "ai-system-design", "portfolio-projects",
  "ml-llm-interview", "system-design-interview", "job-search-india",
  "genai-at-work-shipping",
]);

export const MEDIUM_SKILLS = new Set([
  "dev-environment", "python-idiomatic", "python-async",
  "apis-with-python", "fastapi-services", "testing-python",
  "notebooks-colab", "typescript-for-ai", "react-chat-ui",
  "numpy-pandas", "data-viz-eda", "classical-ml-sklearn",
  "pytorch-basics", "rag-pipeline", "docker-deployment",
  "cicd-ai-apps", "data-privacy-compliance", "open-source-contrib",
  "resume-linkedin",
]);

/** Max video age in years before flagging, by volatility. null = no age flag. */
export const MAX_VIDEO_AGE_YEARS = { volatile: 2, medium: 3, evergreen: null };

export const volatilityOf = (skillId) =>
  VOLATILE_SKILLS.has(skillId) ? "volatile"
    : MEDIUM_SKILLS.has(skillId) ? "medium"
      : "evergreen";
