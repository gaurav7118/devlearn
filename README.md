# DevLearn — Unified Software + AI Engineering Learning Workspace

> **Live app:** [https://devlearn.live](https://devlearn.live) · [Open the GitHub repository](https://github.com/gaurav7118/devlearn)

A mobile-first, dark learning tracker with one prerequisite-ordered 24-week curriculum. The path combines programming foundations, backend engineering, LLM application development, retrieval, agents, system design, production operations and a senior-level capstone.

## The 24-week learning path

1. **Weeks 1–2 — Programming foundations:** Python fundamentals, async programming and API basics. Python is a practical supporting language for AI tooling; TypeScript remains the primary product language.
2. **Weeks 3–6 — Backend engineering:** TypeScript/Node.js runtime, HTTP/networking, PostgreSQL, Redis, caching and performance.
3. **Weeks 7–10 — LLM foundations and integration:** transformer concepts, model APIs, streaming, structured outputs, prompt engineering and safe tool calling.
4. **Weeks 11–14 — Retrieval and knowledge systems:** embeddings, pgvector, RAG, hybrid retrieval, reranking and durable ingestion workers.
5. **Weeks 15–18 — Agents, architecture and product engineering:** bounded workflows, system design, distributed systems, React AI UX and security.
6. **Weeks 19–24 — Evaluation, operations and capstone:** quality evaluation, model selection, Docker, CI/CD, observability, capacity planning, capstone implementation and deployment.

Every week includes prerequisites, learning outcomes, a practical assignment, acceptance criteria, expected deliverables, curated resources and interview prompts. Complete the prerequisite concepts before moving ahead; revisit earlier weeks when the acceptance criteria are not met.

## Weekly time budget

Target **4–5 hours per week**. A practical baseline is 45–60 minutes of focused learning, 2–3 hours building, and 30–45 minutes reviewing, testing and writing notes. Increase time for capstone weeks rather than rushing foundational topics.

## Recommended stack

- **Primary product stack:** React + TypeScript; Node.js + TypeScript (Express or NestJS).
- **AI and supporting language:** Python for scripts, notebooks, model/AI ecosystem exploration and selected services.
- **Data:** PostgreSQL, Redis and pgvector.
- **AI application:** OpenAI API, structured outputs, embeddings, retrieval and tool calling.
- **Reliability:** BullMQ, Zod/Pydantic, Vitest, Playwright, Docker, GitHub Actions and OpenTelemetry.

Learn raw model API flows and the underlying concepts before adopting orchestration frameworks such as LangChain or LangGraph.

## Portfolio projects

1. Python habit tracker and async API exercises.
2. High-performance TypeScript REST API with PostgreSQL, Redis, tests and latency measurements.
3. LLM gateway and prompt-evaluation experiment.
4. Semantic search and RAG document assistant with citations.
5. Safe AI productivity workflow with approved tools and human confirmation.
6. **Enterprise AI Knowledge Assistant capstone:** multi-tenant access, document ingestion, permission-aware RAG, safe tools, evaluation, audit logs, observability, cost controls and deployment.

## Existing app features

- Unified 24-week roadmap with prerequisite guidance, per-week tasks and detailed study material.
- Overall progress, task completion and next-step dashboard.
- Combined resource library, interview preparation and DSA tracker.
- Notes, projects, weekly review and JSON export.
- Local browser persistence; optional Google sign-in and private Supabase cloud sync.
- User notes, projects, DSA completion and weekly review remain separate from curriculum content.

## Progress and backups

The unified curriculum uses the local storage key `devlearn-weeks-unified-v1`. Previous separate-track completion flags are not blindly copied into the new curriculum because week numbers and task meanings changed; this avoids marking a new learning outcome complete based on an unrelated old task. Export a JSON backup before major curriculum changes. Cloud sync stores the current unified snapshot in the user's private Supabase row.

Never commit provider secrets or a Supabase service-role key to this public repository. Supabase Row Level Security must restrict each user to their own progress row.

## Run locally

Requires Node.js 24.22.1. With nvm, run `nvm install && nvm use` from the repository root.

```bash
npm ci
npm run dev
npm run build
npm run preview
```

## Repository structure

```text
src/
  data/unifiedCurriculum.ts # canonical prerequisite-ordered curriculum and combined references
  data/learningPlan.ts      # senior engineering source material, DSA and architecture
  data/originalRoadmap.ts   # original AI engineering source material and interview bank
  App.tsx                   # navigation, progress, local persistence and optional cloud sync
  lib/supabase.ts           # Supabase client
  styles.css                # dark, responsive visual system
docs/
  learning-roadmap.md       # readable unified curriculum
  architecture/README.md    # application data flow and persistence
  project-structure.md      # flagship capstone structure
.github/workflows/deploy.yml
```

GitHub Actions builds the Vite app and deploys `dist/` to GitHub Pages. The production site is served from the custom domain [https://devlearn.live](https://devlearn.live), so Vite uses the root base path (`/`). The repository's GitHub Pages project URL is also available at `https://gaurav7118.github.io/devlearn/`.


Hands-on project guides are defined in `src/data/projectGuides.ts` and include milestones, implementation steps, acceptance criteria and optional stretch goals for each starter project.


## Production hardening

- The deployment workflow runs the automated test suite, dependency audit and TypeScript/Vite production build before publishing to GitHub Pages.
- Cloud sync merges local and cloud progress and carries deletion tombstones for notes and projects so deleted items are not reintroduced by a later merge.
- The Supabase `user_progress` table must keep RLS enabled. SELECT, INSERT and UPDATE policies must restrict every operation to `auth.uid() = user_id`.
- Never commit a Supabase service-role key or secret key. The browser uses only the publishable key.
- Export a JSON backup before major app changes and periodically keep a copy outside the device.

### Remaining operational checks

- Enable Supabase Auth leaked-password protection in **Authentication → Settings → Password Security**.
- Keep the committed `package-lock.json` current whenever dependencies change; CI and deployment now use `npm ci`.
- Test Google sign-in, cross-device restore, offline launch, and backup export on real iOS Safari and desktop browsers before treating a release as fully verified.
- Confirm GitHub Pages and Supabase project backups/retention settings match the desired recovery point.
