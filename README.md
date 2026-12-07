# DevLearn — Senior Software Engineer learning workspace

A mobile-first, dark learning tracker for a software engineer with 7 years of experience, a React + Node.js + TypeScript background, and a goal of becoming a stronger Senior Software Engineer focused on AI Engineering + Full-stack development.

## Six-month roadmap

1. **Weeks 1–4 — Backend engineering depth:** Node.js runtime/event loop, HTTP and networking, PostgreSQL, Redis, API performance and a high-performance REST API.
2. **Weeks 5–8 — System design and architecture:** scaling, load balancing, queues, replication, consistency and system-design case studies. Build a notification platform.
3. **Weeks 9–12 — AI engineering fundamentals:** LLM fundamentals, model APIs, structured outputs, embeddings, pgvector and RAG. Build a document-intelligence prototype.
4. **Weeks 13–16 — Advanced AI engineering and agents:** tool calling, safe execution, stateful workflows, multi-step agents, guardrails and evaluations. Build an AI productivity agent.
5. **Weeks 17–20 — Production-grade engineering:** Docker, CI/CD, testing, observability, security, latency and AI cost controls.
6. **Weeks 21–24 — Senior Engineer capstone:** build, evaluate, secure, deploy and present an Enterprise AI Knowledge Assistant.

## Weekly time budget

Target **3–5 hours per week**, with a four-hour baseline: Monday 45m videos; Wednesday 45m documentation/notes; Friday 60m coding; Saturday 60m project work; Sunday 30m review.

## Recommended stack

React + TypeScript; Node.js + TypeScript (Express or NestJS); PostgreSQL; Redis; pgvector; OpenAI API; BullMQ; Zod; Vitest; Playwright; Docker; GitHub Actions; OpenTelemetry. Learn raw model API flows before adding frameworks such as LangChain or LangGraph. Python is optional for specialised AI/data workloads; TypeScript remains the primary product language.

## Creator shortlist

Hussein Nasser (backend internals); Gaurav Sen (system design); Arpit Bhayani (backend/database engineering); Alex Xu / ByteByteGo (visual system design); Andrej Karpathy (LLM fundamentals); Harkirat Singh (applied AI/full-stack); Fireship (technology and infrastructure introductions); TechWorld with Nana (Docker/CI/CD); Akshay Saini (selective JavaScript refreshers); Piyush Garg (backend/full-stack); Krish Naik (optional ML support). The in-app Resources section contains channel/playlist links and official documentation.

## Portfolio projects

1. High-performance REST API — PostgreSQL, indexes, Redis caching, rate limits and benchmark report.
2. Notification platform — BullMQ workers, retries, dead-letter handling, idempotency and delivery tracking.
3. Document intelligence RAG — document ingestion, embeddings, pgvector, citations and insufficient-context handling.
4. AI productivity agent — approved tools, human confirmation, execution logs and evaluation.
5. Enterprise AI Knowledge Assistant — final capstone combining authentication, permission-aware RAG, tools, evaluation, audit logs, observability, cost controls and deployment.

## Existing app features

- Home, Roadmap, Notes and Projects in the mobile bottom navigation; secondary sections remain under More.
- 24-week roadmap with task completion and per-week learning detail.
- Resource library, interview preparation and 70-problem DSA tracker.
- Notes, projects, weekly review and JSON export.
- Local browser persistence; optional Google sign-in and private Supabase cloud sync.
- Existing task completion and project status are retained when roadmap content is updated. Custom projects and notes are preserved.

## Run locally

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Repository structure

```text
src/
  data/learningPlan.ts       # six-phase roadmap, resources, interview bank, DSA and architecture
  App.tsx                    # navigation, progress, local persistence and optional cloud sync
  lib/supabase.ts             # Supabase client
  styles.css                  # dark, responsive visual system
docs/
  learning-roadmap.md         # readable roadmap reference
  architecture/README.md      # application data flow and persistence
  project-structure.md        # flagship capstone structure
.github/workflows/deploy.yml  # GitHub Pages deployment
```

Progress is stored in browser localStorage. If Google sign-in is configured and enabled, the app also syncs to the user's private Supabase row. Export a JSON backup periodically. Never commit provider secrets or a Supabase service-role key to this public repository.

GitHub Actions builds the Vite app and deploys `dist/` to GitHub Pages. The Vite base path is configured for `/devlearn/`.
