# DevLearn — unified 24-week Software + AI Engineering roadmap

**Outcome:** Build the ability to design, implement, evaluate, secure, operate and explain production-grade AI-powered software.
**Primary stack:** React + TypeScript, Node.js + TypeScript, PostgreSQL, Redis, pgvector and OpenAI API.
**Supporting stack:** Python, FastAPI, NumPy/Jupyter, Pydantic, Docker, BullMQ, Vitest, Playwright, GitHub Actions and OpenTelemetry.
**Commitment:** 4–5 hours per week; adjust the pace rather than skipping prerequisites.

## Learning order and prerequisites

| Weeks | Phase | Why it comes here |
|---|---|---|
| 1–2 | Programming foundations | Establish Python, typed data, testing, async and API concepts before AI tooling |
| 3–6 | Backend engineering | Build runtime, networking, database, caching and performance foundations |
| 7–10 | LLM foundations and integration | Learn model behavior, then APIs, prompts and safe tools |
| 11–14 | Retrieval and knowledge systems | Embeddings and SQL precede RAG, retrieval tuning and durable ingestion |
| 15–18 | Agents, architecture and product engineering | Safe tools and RAG precede agents, system design, UX and security |
| 19–24 | Evaluation, operations and capstone | Evaluate before optimizing, then operationalize and ship the integrated system |

## Weekly curriculum

### Phase 1 — Programming foundations (Weeks 1–2)

1. **Python foundations for AI engineering.** Data structures, functions, modules, exceptions, typed models and tests. Build a CLI habit tracker with JSON persistence, validation, eight tests and a README. *Prerequisite: none.*
2. **Async programming and API foundations.** Coroutines, tasks, cancellation, HTTP clients, FastAPI and request validation. Build a typed async API client with timeouts and bounded retries. *Prerequisite: Week 1 Python basics.*

### Phase 2 — Backend engineering (Weeks 3–6)

3. **TypeScript, Node.js runtime and event loop.** TypeScript refresh, promises, event-loop phases, libuv, non-blocking I/O and CPU-bound work. Build and benchmark a small API. *Prerequisite: Week 2 async/API concepts.*
4. **HTTP, networking and resilient APIs.** DNS, TCP/TLS, HTTP lifecycle, keep-alive, timeouts, retries and idempotency. Test transient failures and duplicate requests. *Prerequisite: Weeks 2–3.*
5. **PostgreSQL and data modelling.** Relational design, constraints, transactions, indexes, EXPLAIN ANALYZE and connection pooling. *Prerequisite: Week 4 API fundamentals and basic SQL.*
6. **Redis, caching and backend performance.** TTL, invalidation, rate limits, pooling and p50/p95 benchmarking. *Prerequisite: Week 5 relational modelling.*

### Phase 3 — LLM foundations and integration (Weeks 7–10)

7. **LLM fundamentals and transformer mental models.** Tokens, context windows, embeddings, attention, transformers, training and inference. Produce a notebook and concise explainer. *Prerequisite: Week 1 Python; vectors are introduced here.*
8. **LLM APIs, streaming and structured outputs.** Typed backend integration, schema validation, streaming, timeouts, retries, secrets and token/cost logging. *Prerequisite: Weeks 2–4.*
9. **Prompt engineering and context design.** Version prompts and compare baseline, few-shot and constrained-output strategies on 30 labelled examples. *Prerequisite: Weeks 7–8.*
10. **Tool calling and secure execution.** Tool schemas, proposal/execute/result loop, allowlists, server-side validation and authorization. Build a read-only assistant. *Prerequisite: Weeks 4 and 8.*

### Phase 4 — Retrieval and knowledge systems (Weeks 11–14)

11. **Embeddings and vector search.** Generate embeddings, store vectors in PostgreSQL/pgvector, use similarity search and metadata filters. *Prerequisite: Weeks 5 and 7–8.*
12. **RAG foundations and grounded answers.** Document parsing, chunking, embeddings, retrieval, citations and insufficient-context behavior. *Prerequisite: Week 11.*
13. **Advanced retrieval: hybrid search and reranking.** Compare keyword, vector and hybrid retrieval; tune chunking and reranking using a 30-question benchmark. *Prerequisite: Week 12.*
14. **Reliable ingestion pipelines and background jobs.** Queue-based ingestion, idempotency, retries, dead-letter handling and failure recovery. *Prerequisite: Weeks 4–6 and 12.*

### Phase 5 — Agents, architecture and product engineering (Weeks 15–18)

15. **Agent workflows, state and human approval.** Bounded planner/search/summarizer workflows, checkpoints, resumability, step limits and human approval. *Prerequisite: Weeks 10 and 12.*
16. **System design and distributed systems.** Load balancing, scaling, queues, replication, sharding, consistency, capacity and system-design case studies. *Prerequisite: Weeks 3–6 and 14.*
17. **AI product experience and full-stack integration.** React streaming chat, cancellation, retries, conversation history, citations, source preview and feedback. *Prerequisite: Weeks 8, 12 and 15.*
18. **Security, privacy and threat modelling.** Prompt injection, PII, tenant isolation, least privilege, server-side ACLs and tool policies. *Prerequisite: Weeks 10–17.*

### Phase 6 — Evaluation, operations and capstone (Weeks 19–24)

19. **AI evaluation, model selection and quality engineering.** Build golden datasets, measure retrieval relevance and groundedness, compare hosted/local models for quality, latency, throughput and cost, and add regression/adversarial tests. *Prerequisite: Weeks 7–9, 12–13 and 18.*
20. **Docker, CI/CD and automated testing.** Containerize services and add lint, typecheck, unit, integration, E2E and build gates. *Prerequisite: backend and security foundations.*
21. **Observability, reliability and capacity planning.** Logs, metrics, traces, correlation IDs, SLOs, load testing, capacity and cost estimation. *Prerequisite: Weeks 6, 14, 19 and 20.*
22. **Capstone architecture and production design.** Define requirements, SLOs, schema, API contracts, architecture, ADRs and authentication for an Enterprise AI Knowledge Assistant. *Prerequisite: review Weeks 1–21 and address gaps.*
23. **Capstone build, integration and hardening.** Implement permission-aware RAG, ingestion, approved tools, human approval, evaluations, audit logs and monitoring. *Prerequisite: Week 22 architecture and earlier working components.*
24. **Deploy, demonstrate and senior-level review.** Deploy, benchmark, document trade-offs, publish diagrams/ADRs and present a technical walkthrough. *This is the final delivery week.*

> The in-app roadmap is the source of truth for the 24 numbered weekly entries. The final two weeks are reserved for capstone implementation and deployment.

## How to pace each week

There is no daily schedule and no streak requirement. Aim for roughly **3–5 hours total when life allows**, spread across two or three flexible sessions:
- **Session 1 (45–60 min):** learn the concept using the selected video/docs and write a few notes.
- **Session 2 (60–90 min):** implement the main part of the weekly assignment.
- **Session 3 (60–90 min):** finish, test, debug and document what you built.
- **Optional (15–20 min):** review what worked and choose the next small step.

These are suggestions, not calendar commitments. Combine sessions, split them into shorter blocks, or take a week longer when work is busy. Continue where you left off; do not try to catch up by cramming.

## Definition of done

- Working code or a concrete artifact for every week.
- Tests and reproducible measurements for important behavior.
- A short explanation of trade-offs, failure modes and security implications.
- A deployed capstone with architecture, API contracts, schema and ADRs.
- Retrieval/answer evaluation, tenant-isolation and prompt-injection tests.
- p50/p95 latency, error-rate and cost report.
- Setup, deployment and rollback instructions plus a demo.

## Learning rules

1. Learn concepts in the listed order; do not skip a prerequisite because a later framework makes it look easy.
2. Spend more time implementing than watching videos.
3. Learn the raw API and underlying pattern before adopting orchestration frameworks.
4. Python supports AI exploration; TypeScript remains the main product language.
5. If a week is not understood, repeat its exercise or use its acceptance criteria as a revision checklist.
