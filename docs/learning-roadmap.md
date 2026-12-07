# DevLearn — six-month Senior Software Engineer roadmap

**Target:** Senior Software Engineer with strong technical depth  
**Direction:** AI Engineering + Full-stack  
**Experience:** 7 years  
**Current stack:** React + Node.js + TypeScript  
**Time:** 3–5 hours per week; four-hour baseline

## Outcomes

Demonstrate the ability to design, build, evaluate, secure, deploy and explain AI-powered software systems. Focus on backend depth, distributed-system trade-offs, reliable AI workflows and production operations—not collecting frameworks.

## Recommended stack

React + TypeScript; Next.js when useful; Node.js + TypeScript (Express or NestJS); PostgreSQL; Redis; pgvector; OpenAI API; BullMQ; Zod; Vitest; Playwright; Docker; GitHub Actions; OpenTelemetry. Learn raw model APIs before adding LangChain/LangGraph. Python is optional for specialised AI/data workloads; TypeScript remains the primary product language.

## Creator shortlist

| Creator | Focus | Priority |
|---|---|---|
| Hussein Nasser | Backend internals, networking, databases and production debugging | Primary |
| Gaurav Sen | System design and distributed systems | Primary |
| Arpit Bhayani | Backend and database engineering | High |
| Alex Xu / ByteByteGo | Visual system-design case studies | High |
| Andrej Karpathy | LLM and neural-network fundamentals | Primary for AI concepts |
| Harkirat Singh | Practical full-stack and AI engineering | Primary for applied AI |
| Fireship | Short technology and infrastructure introductions | Supporting |
| TechWorld with Nana | Docker, CI/CD and DevOps | Supporting |
| Akshay Saini | JavaScript internals refreshers | Selective |
| Piyush Garg | Practical backend and full-stack projects | Supporting |
| Krish Naik | ML/AI support material | Optional |

## Weekly schedule

| Day | Session | Time |
|---|---|---:|
| Monday | Focused technical videos | 45 min |
| Wednesday | Official documentation and notes | 45 min |
| Friday | Hands-on coding | 60 min |
| Saturday | Project implementation | 60 min |
| Sunday | Review and plan next week | 30 min |
| **Total** | | **4 hours** |

If a week is busy, reduce video time before reducing hands-on implementation.

## Phase 1 — Backend engineering depth (Weeks 1–4)

**Primary creator:** Hussein Nasser

1. **Week 1 — Node.js runtime and event loop:** event-loop phases, microtasks, libuv, async I/O, CPU-bound work and concurrency. Build a TypeScript task API and measure throughput.
2. **Week 2 — HTTP, networking and resilient APIs:** DNS, TCP/TLS, HTTP lifecycle, keep-alive, timeouts, retries and idempotency. Add resilience and test duplicate/transient requests.
3. **Week 3 — PostgreSQL and data modelling:** relational modelling, transactions, indexes, EXPLAIN ANALYZE and connection pooling. Benchmark query plans.
4. **Week 4 — Redis and backend performance:** caching, invalidation, rate limiting and pooling. Complete a high-performance REST API and benchmark report.

**Project:** Task-management REST API with authentication, PostgreSQL, Redis, pagination, rate limiting, tests and before/after p50/p95 latency measurements.

## Phase 2 — System design and architecture (Weeks 5–8)

**Primary creators:** Gaurav Sen, Hussein Nasser and Alex Xu / ByteByteGo

5. **Week 5 — Scalability and load balancing:** stateless services, load balancers, horizontal scaling, CDN and capacity boundaries.
6. **Week 6 — Queues and event-driven systems:** workers, pub/sub, delivery guarantees, retries, dead-letter queues and backpressure.
7. **Week 7 — Replication, sharding and consistency:** replicas, partitioning, consistency models, failover and hot partitions.
8. **Week 8 — System design case studies:** URL shortener, messaging, feed, notification and file-storage design.

**Project:** Notification platform with BullMQ workers, Redis, retries/backoff, dead-letter handling, idempotency and delivery status.

## Phase 3 — AI engineering fundamentals (Weeks 9–12)

**Primary creators:** Andrej Karpathy and Harkirat Singh

9. **Week 9 — LLM fundamentals:** tokens, context windows, transformers, training and inference. Watch Karpathy's Intro to LLMs and write a concise explainer.
10. **Week 10 — LLM APIs and structured outputs:** TypeScript API integration, streaming, schema validation, prompt versioning, timeouts and token/cost logging.
11. **Week 11 — Embeddings and vector search:** embeddings, similarity, metadata filters, PostgreSQL and pgvector.
12. **Week 12 — RAG foundations:** document parsing, chunking, retrieval, grounded generation, citations and insufficient-context handling.

**Project:** Document intelligence prototype that accepts PDFs and answers questions with source/page citations.

## Phase 4 — Advanced AI engineering and agents (Weeks 13–16)

**Primary creator:** Harkirat Singh; use official API docs and Promptfoo for implementation and evaluation.

13. **Week 13 — Tool calling and safe execution:** tool schemas, typed arguments, allowlists, server-side authorisation and the proposal/execute/result loop.
14. **Week 14 — Agent workflows, state and memory:** bounded workflows, state machines, checkpoints, resumability and human approval.
15. **Week 15 — Multi-step agents and guardrails:** planner/executor patterns, tool failure, permissions, side-effect controls and execution budgets.
16. **Week 16 — AI evaluation and reliability:** golden datasets, retrieval and answer metrics, regression testing, prompt injection and safety evaluation.

**Project:** AI productivity agent that can search knowledge and call approved task APIs, with confirmation before write actions, audit logs and at least 20–30 evaluation scenarios.

## Phase 5 — Production-grade engineering (Weeks 17–20)

**Creators:** Fireship, TechWorld with Nana and Hussein Nasser

17. **Week 17 — Docker and containerisation:** package API, worker and dependencies; reproducible local development.
18. **Week 18 — CI/CD and automated testing:** GitHub Actions, unit/integration/E2E tests and build gates.
19. **Week 19 — Observability and production debugging:** structured logs, metrics, traces, correlation IDs and request flow across workers.
20. **Week 20 — Security, latency and cost controls:** authentication, authorisation, secrets, rate limits, AI budgets, provider failures and graceful degradation.

**Deliverable:** Containerised, tested, observable services with security review, latency baseline and cost controls.

## Phase 6 — Senior Engineer capstone (Weeks 21–24)

**Creators:** Hussein Nasser, Harkirat Singh, ByteByteGo and TechWorld with Nana

21. **Week 21 — Capstone foundation:** requirements, SLOs, architecture, PostgreSQL schema, React UI, Node API, authentication and team permissions.
22. **Week 22 — Document ingestion and RAG:** background ingestion, pgvector, permission-aware retrieval, citations and evaluation cases.
23. **Week 23 — Agent integration and production controls:** approved tools, evaluation, audit logs, monitoring, cost tracking and security tests.
24. **Week 24 — Deploy, benchmark and present:** CI/CD, deployment, p50/p95 latency, error rate, cost estimate, README, diagrams, ADRs and a technical walkthrough.

**Capstone:** Enterprise AI Knowledge Assistant for engineering documentation, architecture, APIs and internal processes. Include team permissions, document upload, RAG with citations, safe tool calling, evaluation, audit logs, observability and cost monitoring.

## Definition of done

- A deployed full-stack application with reproducible setup.
- Architecture diagram, sequence diagram, API contracts and database schema.
- Tests for unit, integration, E2E, permissions and prompt injection.
- Evaluation dataset and retrieval/answer-quality results.
- p50/p95 latency, error-rate and cost report.
- ADRs explaining important design choices.
- Deployment and rollback notes.
- A concise demo and senior-level technical deep-dive.

## Learning rules

1. Every topic must produce code, a diagram, a benchmark or a technical write-up.
2. Spend roughly 60% of time implementing and 40% learning/research.
3. Learn fundamentals before adopting frameworks.
4. For every system, ask what happens at 10x traffic, on database/provider failure, with incorrect AI output and under a security attack.
