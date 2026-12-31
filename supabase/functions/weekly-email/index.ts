// DevLearner weekly-email Edge Function.
//
// Deploy: Supabase dashboard -> Edge Functions -> Deploy new function
// -> name "weekly-email" -> paste this file -> turn OFF "Verify JWT"
// for this function. Rationale: the two callers carry no user JWT —
// the pg_cron job authenticates with the x-cron-secret header and
// unsubscribe links authenticate with an HMAC token. Both are checked
// below before anything else happens; with JWT verification on, both
// would be rejected before reaching this code.
//
// Secrets (Edge Functions -> Secrets; never in the repo or chat):
//   RESEND_API_KEY            Resend key (sending access is enough)
//   WEEKLY_EMAIL_CRON_SECRET  long random string; same value goes in
//                             the cron SQL header (dashboard only)
//   WEEKLY_EMAIL_TOKEN_SECRET long random string for unsubscribe HMACs;
//                             rotating it invalidates old links
//   WEEKLY_EMAIL_ENABLED      kill switch; only "true" sends. Leave
//                             unset/false until the test send passes.
//   WEEKLY_EMAIL_TEST_ONLY    optional comma-separated allowlist;
//                             when set, only those emails are mailed.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase.
//
// Behaviour:
//   POST /weekly-email            cron run (x-cron-secret required)
//   GET  /weekly-email?action=unsubscribe&uid=..&token=..
//        browser click: 303-redirects to devlearner.co.in/unsubscribed
//        (Supabase serves Edge Function HTML on supabase.co as
//        text/plain, so returning markup shows raw source — found in
//        the 2026-12-28 live test)
//   POST same URL                 one-click unsubscribe (RFC 8058):
//        200 text/plain, no redirect — mail clients only check status
// Sending is opt-in only, to the signed-in account email only, at
// most once per user per ISO week (email_send_log unique key is
// claimed before sending, so retries/re-runs cannot double-send; a
// failed send stays "failed" for that week — delete its log row in
// the dashboard if a manual retry is ever wanted). No open/click
// tracking. Logs carry counts only, never emails or content.
//
// The pure helpers below mirror src/lib/weeklyEmail.ts (tested
// there); this file is self-contained for paste-deploy, so keep the
// two in sync when changing copy or gating.

import { createClient } from "jsr:@supabase/supabase-js@2";

const FROM = "DevLearner <support@devlearner.co.in>";
const SITE_LINK =
  "https://devlearner.co.in/mypath?utm_source=email&utm_medium=weekly_nudge";
/** Hard cap per run; far above current scale, bounds any accident. */
const MAX_PER_RUN = 500;

// Skill id -> title, generated from src/data/skillGraph.ts on
// 2026-12-28. Ids are permanent; regenerate if titles change.
// Unknown ids fall back to generic copy, never a raw id.
const SKILL_TITLES: Record<string, string> = {
  "dev-environment": "Dev environment: editor, terminal, virtual envs",
  "git-github": "Git & GitHub workflow",
  "http-apis-basics": "How the web & HTTP APIs work",
  "json-data-formats": "JSON, CSV, Markdown & data formats",
  "sql-basics": "SQL basics: query, join, aggregate",
  "relational-db-design": "Relational DB design & Postgres in practice",
  "regex-text": "Regex & text processing",
  "linux-cli": "Linux CLI for developers",
  "python-core": "Python core: syntax, functions, OOP basics",
  "python-idiomatic": "Idiomatic Python: comprehensions, generators, typing",
  "python-async": "Async Python & concurrency basics",
  "apis-with-python": "Calling APIs from Python (auth, retries, errors)",
  "fastapi-services": "Building APIs with FastAPI + Pydantic",
  "testing-python": "Testing with pytest & debugging",
  "notebooks-colab": "Notebooks & Colab workflow",
  "typescript-for-ai": "TypeScript essentials for AI features",
  "react-chat-ui": "React chat UI & streaming UX",
  "numpy-pandas": "NumPy & pandas for data work",
  "data-viz-eda": "Exploratory data analysis & visualisation",
  "maths-linear-algebra": "Linear algebra intuition (vectors, matrices)",
  "maths-probability": "Probability & statistics essentials",
  "ml-concepts": "ML concepts: train/test, overfitting, metrics",
  "classical-ml-sklearn": "Classical ML with scikit-learn",
  "neural-networks-intro": "Neural networks & backprop intuition",
  "pytorch-basics": "PyTorch basics: tensors, training loop",
  "transformers-intuition": "Transformers & attention, conceptually",
  "tokenisation": "Tokenisation & context windows",
  "hf-ecosystem": "Hugging Face Hub & Transformers library",
  "llm-landscape": "LLM landscape: models, capabilities, choosing one",
  "llm-apis": "LLM APIs: chat completions, parameters, errors",
  "llm-apis-typescript": "LLM APIs from TypeScript (AI SDK)",
  "prompt-design": "Prompt design fundamentals",
  "structured-outputs": "Structured outputs & tool calling",
  "streaming-ux": "Streaming responses & chat UX patterns",
  "context-engineering": "Context engineering: memory, history, summarisation",
  "multimodal-basics": "Multimodal inputs",
  "open-models-local": "Running open models locally (Ollama/llama.cpp)",
  "llm-app-frameworks": "LangChain/LlamaIndex: when frameworks help",
  "rapid-prototyping": "Rapid prototyping with Gradio/Streamlit",
  "embeddings": "Embeddings: what they are, choosing a model",
  "vector-databases": "Vector databases & similarity search",
  "document-ingestion": "Document ingestion: parsing, chunking strategies",
  "rag-pipeline": "End-to-end RAG pipeline with citations",
  "retrieval-quality": "Retrieval quality: hybrid search, reranking, filters",
  "rag-evaluation": "Evaluating RAG (faithfulness, recall, Ragas)",
  "advanced-rag": "Advanced RAG: query rewriting, HyDE, graph RAG",
  "tool-use-agents": "Agents I: tool use & the agent loop",
  "agent-frameworks": "Agents II: LangGraph stateful workflows",
  "agent-memory-planning": "Agent memory, planning & multi-step tasks",
  "multi-agent": "Multi-agent patterns (and when not to)",
  "mcp-tools": "MCP: connecting agents to tools & data",
  "agent-evaluation": "Evaluating & debugging agents",
  "computer-use-code-agents": "Code & computer-use agents overview",
  "evals-fundamentals": "Evals: golden sets, LLM-as-judge, regression tests",
  "guardrails-safety": "Guardrails, prompt injection & LLM security",
  "cost-latency": "Cost & latency: caching, routing, batching",
  "observability": "Observability: tracing, logging, feedback loops",
  "docker-deployment": "Docker & deploying AI services",
  "cloud-basics": "Cloud basics for AI apps (one provider)",
  "cicd-ai-apps": "CI/CD & testing AI apps in pipelines",
  "fine-tuning-basics": "Fine-tuning: when, data prep, LoRA/PEFT",
  "inference-serving": "Inference serving: vLLM, quantisation, GPUs",
  "ai-system-design": "AI system design: architecture & trade-offs",
  "data-privacy-compliance": "Data privacy & compliance basics (DPDP-aware)",
  "portfolio-projects": "Portfolio: scoping & presenting proof projects",
  "open-source-contrib": "Open-source contribution in AI repos",
  "dsa-interview": "DSA for interviews (pattern-based)",
  "ml-llm-interview": "ML/LLM interview prep: concepts & deep dives",
  "system-design-interview": "System-design interviews (incl. AI systems)",
  "resume-linkedin": "Resume, LinkedIn & GitHub profile for AI roles",
  "job-search-india": "Job search in India: targeting, referrals",
  "genai-at-work-shipping": "Shipping GenAI at work: stakeholders, rollout, metrics",
  "proj-ml-model": "Trained Model",
  "proj-llm-app": "LLM App",
  "proj-rag-docs": "Docs Q&A (RAG)",
  "proj-agent": "Tool-Using Agent",
  "proj-production-ai": "Production AI Service",
  "proj-work-feature": "GenAI Feature at Work",
  "proj-capstone": "Capstone",
  "foundations": "Foundations",
  "python-for-ai": "Python for AI",
  "ml-foundations": "ML foundations",
  "llm-apps": "LLM apps",
  "rag": "RAG",
  "agents": "Agents",
  "production": "Production",
  "career": "Career",
};

// --- Pure helpers (mirror src/lib/weeklyEmail.ts) -------------------

const isoWeekKeyIst = (now: Date): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const date = new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const isoYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
};

const timingSafeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const composeWeeklyEmail = (input: {
  focusTitle: string | null;
  weeklyHours: number | null;
  unsubscribeUrl: string;
}): { subject: string; text: string; html: string } => {
  const hoursLine =
    input.weeklyHours && input.weeklyHours > 0
      ? `Your plan is paced at about ${input.weeklyHours} hour${input.weeklyHours === 1 ? "" : "s"} a week — small, steady sessions beat weekend marathons.`
      : "Small, steady sessions beat weekend marathons — even 30 focused minutes counts.";
  const focusLine = input.focusTitle
    ? `This week's focus on your route: ${input.focusTitle}.`
    : "Your route is waiting whenever you are — pick it up with one small session.";
  const subject = input.focusTitle
    ? `Your week on DevLearner: ${input.focusTitle}`
    : "Your week on DevLearner";
  const text = [
    "Hi,",
    "",
    focusLine,
    hoursLine,
    "",
    "Missed last week? No problem and no catching-up debt — your route re-plans around your life. Today only needs today's session.",
    "",
    `Continue your route: ${SITE_LINK}`,
    "",
    "— DevLearner",
    "Your route, not everyone's roadmap.",
    "",
    `You are receiving this because you opted in to the weekly nudge in DevLearner Settings. Unsubscribe: ${input.unsubscribeUrl}`,
  ].join("\n");
  const html = [
    `<p>Hi,</p>`,
    `<p>${escapeHtml(focusLine)}</p>`,
    `<p>${escapeHtml(hoursLine)}</p>`,
    `<p>Missed last week? No problem and no catching-up debt — your route re-plans around your life. Today only needs today's session.</p>`,
    `<p><a href="${SITE_LINK}">Continue your route</a></p>`,
    `<p>— DevLearner<br>Your route, not everyone's roadmap.</p>`,
    `<p style="color:#666;font-size:12px">You are receiving this because you opted in to the weekly nudge in DevLearner Settings. <a href="${escapeHtml(input.unsubscribeUrl)}">Unsubscribe</a></p>`,
  ].join("\n");
  return { subject, text, html };
};

const nextSkillIdFromCoreState = (core: {
  path: unknown;
  skillCompletions: unknown;
}): string | null => {
  const path = core.path as
    | { skillIds?: unknown; completedSkillIds?: unknown }
    | null
    | undefined;
  if (!path || !Array.isArray(path.skillIds)) return null;
  const completed = new Set(
    Array.isArray(path.completedSkillIds)
      ? path.completedSkillIds.filter((id): id is string => typeof id === "string")
      : [],
  );
  const completions =
    core.skillCompletions && typeof core.skillCompletions === "object"
      ? (core.skillCompletions as Record<string, unknown>)
      : {};
  for (const id of path.skillIds) {
    if (typeof id !== "string" || completed.has(id)) continue;
    // Part-wise record (parts present) = skill not finished yet.
    const record = completions[id] as { parts?: unknown } | undefined;
    if (record && !(record.parts && typeof record.parts === "object" && Object.keys(record.parts).length > 0)) continue;
    return id;
  }
  return null;
};

const weeklyHoursFromCoreState = (core: {
  profile: unknown;
  path: unknown;
}): number | null => {
  const profile = core.profile as { weeklyHours?: unknown } | null | undefined;
  const path = core.path as { weeklyHours?: unknown } | null | undefined;
  for (const value of [profile?.weeklyHours, path?.weeklyHours]) {
    if (typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 40) {
      return value;
    }
  }
  return null;
};

// --- Tokens -----------------------------------------------------------

const toHex = (buffer: ArrayBuffer): string =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Unsubscribe token = HMAC-SHA256(tokenSecret, userId), hex. */
const unsubscribeToken = async (secret: string, userId: string): Promise<string> => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`unsubscribe:${userId}`),
  );
  return toHex(signature);
};

/** Stored comparison value: SHA-256 of the token, never the token. */
const tokenHash = async (token: string): Promise<string> =>
  toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));

// --- Handler ----------------------------------------------------------

type Admin = ReturnType<typeof createClient>;

/** Mirrors unsubscribeResultUrl in src/lib/weeklyEmail.ts (tested there). */
const unsubscribeResultUrl = (ok: boolean): string =>
  ok
    ? "https://devlearner.co.in/unsubscribed"
    : "https://devlearner.co.in/unsubscribed?status=failed";

/**
 * Report an unsubscribe result. Browsers (GET) are redirected to the
 * confirmation page on devlearner.co.in — HTML returned from here
 * would render as raw source. One-click POSTs from mail clients get a
 * plain-text status only, per RFC 8058.
 */
const unsubscribeResult = (ok: boolean, method: string): Response => {
  if (method === "POST") {
    return new Response(
      ok
        ? "You're unsubscribed. No more weekly nudge emails."
        : "That unsubscribe link didn't work. Turn the weekly nudge off in DevLearner Settings, or email support@devlearner.co.in.",
      {
        status: ok ? 200 : 400,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  }
  return new Response(null, {
    status: 303,
    headers: { Location: unsubscribeResultUrl(ok) },
  });
};

const handleUnsubscribe = async (
  admin: Admin,
  url: URL,
  tokenSecret: string,
  method: string,
): Promise<Response> => {
  const uid = url.searchParams.get("uid") ?? "";
  const token = url.searchParams.get("token") ?? "";
  if (!uid || !token) return unsubscribeResult(false, method);
  const expectedToken = await unsubscribeToken(tokenSecret, uid);
  if (!timingSafeEqual(token, expectedToken)) return unsubscribeResult(false, method);
  // Defence in depth: the hash stored at send time must also match.
  const { data: preference } = await admin
    .from("email_preferences")
    .select("unsubscribe_token_hash")
    .eq("user_id", uid)
    .maybeSingle();
  const storedHash = preference?.unsubscribe_token_hash as string | null | undefined;
  if (storedHash && !timingSafeEqual(await tokenHash(token), storedHash)) {
    return unsubscribeResult(false, method);
  }
  const { error } = await admin
    .from("email_preferences")
    .update({ weekly_nudge: false, confirmed_at: null, updated_at: new Date().toISOString() })
    .eq("user_id", uid);
  return unsubscribeResult(!error, method);
};

const handleCronRun = async (admin: Admin, req: Request): Promise<Response> => {
  const cronSecret = Deno.env.get("WEEKLY_EMAIL_CRON_SECRET") ?? "";
  const presented = req.headers.get("x-cron-secret") ?? "";
  if (!cronSecret || !timingSafeEqual(presented, cronSecret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (Deno.env.get("WEEKLY_EMAIL_ENABLED") !== "true") {
    return Response.json({ skipped: "kill switch off" });
  }
  const resendKey = Deno.env.get("RESEND_API_KEY") ?? "";
  const tokenSecret = Deno.env.get("WEEKLY_EMAIL_TOKEN_SECRET") ?? "";
  if (!resendKey || !tokenSecret) {
    return Response.json({ error: "email secrets not configured" }, { status: 500 });
  }
  const testOnly = (Deno.env.get("WEEKLY_EMAIL_TEST_ONLY") ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  const weekKey = isoWeekKeyIst(new Date());
  const { data: preferences, error: prefError } = await admin
    .from("email_preferences")
    .select("user_id")
    .eq("weekly_nudge", true)
    .not("confirmed_at", "is", null)
    .limit(MAX_PER_RUN);
  if (prefError) {
    return Response.json({ error: "could not load preferences" }, { status: 500 });
  }
  const optedIn = (preferences ?? []).map((row) => row.user_id as string);
  if (optedIn.length === 0) return Response.json({ week: weekKey, sent: 0 });

  const { data: coreRows } = await admin
    .from("learner_core_state")
    .select("user_id, profile, path, skill_completions")
    .in("user_id", optedIn);
  const coreByUser = new Map(
    (coreRows ?? []).map((row) => [row.user_id as string, row]),
  );

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  for (const userId of optedIn) {
    try {
      const { data: userData, error: userError } =
        await admin.auth.admin.getUserById(userId);
      const email = userData?.user?.email?.toLowerCase();
      if (userError || !email) {
        skipped += 1;
        continue;
      }
      if (testOnly.length > 0 && !testOnly.includes(email)) {
        skipped += 1;
        continue;
      }
      // Claim this week before sending: unique (user_id, week_key)
      // makes concurrent/repeated runs unable to double-send.
      const { error: claimError } = await admin
        .from("email_send_log")
        .insert({ user_id: userId, week_key: weekKey, status: "sending" });
      if (claimError) {
        skipped += 1; // already claimed/sent this week
        continue;
      }
      const token = await unsubscribeToken(tokenSecret, userId);
      await admin
        .from("email_preferences")
        .update({ unsubscribe_token_hash: await tokenHash(token) })
        .eq("user_id", userId);
      const functionBase = `${Deno.env.get("SUPABASE_URL")}/functions/v1/weekly-email`;
      const unsubscribeUrl =
        `${functionBase}?action=unsubscribe&uid=${encodeURIComponent(userId)}` +
        `&token=${encodeURIComponent(token)}`;
      const core = coreByUser.get(userId);
      const nextSkillId = core
        ? nextSkillIdFromCoreState({
            path: core.path,
            skillCompletions: core.skill_completions,
          })
        : null;
      const content = composeWeeklyEmail({
        focusTitle: nextSkillId ? (SKILL_TITLES[nextSkillId] ?? null) : null,
        weeklyHours: core
          ? weeklyHoursFromCoreState({ profile: core.profile, path: core.path })
          : null,
        unsubscribeUrl,
      });
      const resendResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          to: [email],
          subject: content.subject,
          text: content.text,
          html: content.html,
          headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      });
      const resendBody = (await resendResponse.json().catch(() => ({}))) as {
        id?: string;
      };
      const ok = resendResponse.ok;
      await admin
        .from("email_send_log")
        .update({
          status: ok ? "sent" : "failed",
          resend_id: ok ? (resendBody.id ?? null) : null,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", userId)
        .eq("week_key", weekKey);
      if (ok) sent += 1;
      else failed += 1;
    } catch {
      // Per-user isolation: one bad row/address never stops the run.
      failed += 1;
      await admin
        .from("email_send_log")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("week_key", weekKey)
        .eq("status", "sending")
        .then(() => undefined, () => undefined);
    }
  }
  console.log(
    `weekly-email ${weekKey}: opted-in=${optedIn.length} sent=${sent} skipped=${skipped} failed=${failed}`,
  );
  return Response.json({ week: weekKey, sent, skipped, failed });
};

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  if (url.searchParams.get("action") === "unsubscribe") {
    if (req.method !== "GET" && req.method !== "POST") {
      return new Response("method not allowed", { status: 405 });
    }
    const tokenSecret = Deno.env.get("WEEKLY_EMAIL_TOKEN_SECRET") ?? "";
    if (!tokenSecret) return unsubscribeResult(false, req.method);
    return handleUnsubscribe(admin, url, tokenSecret, req.method);
  }
  if (req.method !== "POST") {
    return Response.json({ error: "method not allowed" }, { status: 405 });
  }
  return handleCronRun(admin, req);
});
