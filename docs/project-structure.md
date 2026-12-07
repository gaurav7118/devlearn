# Flagship project: Enterprise AI Knowledge Assistant

Use a TypeScript-first product stack. Keep the React UI and Node.js API in TypeScript; introduce a separate Python service only when a workload benefits from it.

## Target structure

```text
enterprise-ai-platform/
├── apps/
│   ├── web/                    # React + TypeScript UI
│   └── api/                    # Node.js + TypeScript API, auth and orchestration
├── packages/
│   ├── shared-types/           # shared contracts and Zod schemas
│   ├── llm-client/             # provider adapter, streaming, retries and cost tracking
│   └── prompts/                # versioned prompt templates
├── ai/
│   ├── rag/                    # parsing, chunking, retrieval and citations
│   ├── agents/                 # bounded workflows and tool policies
│   └── evaluation/             # datasets, metrics and regression runners
├── workers/
│   └── ingestion/              # BullMQ document ingestion and retry-safe jobs
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   └── security/
├── evals/
│   ├── datasets/
│   └── results/
├── infrastructure/
│   ├── docker/
│   └── deployment/
├── docs/
│   ├── architecture/
│   ├── adr/
│   ├── api/
│   └── performance/
├── docker-compose.yml
├── package.json
└── README.md
```

## Core product capabilities

- Team/user authentication and role-based access.
- PDF/document upload and background ingestion.
- Permission-aware semantic search using PostgreSQL + pgvector.
- RAG answers with source/page citations and insufficient-context behaviour.
- Approved tool calling and bounded agent workflows.
- Conversation history, feedback and admin usage analytics.
- Audit logs, token/cost accounting and operational observability.

## Required engineering evidence

- Architecture and sequence diagrams.
- API contract and database schema.
- ADRs for vector storage, retrieval, service boundaries and agent orchestration.
- Evaluation dataset with retrieval and answer-quality metrics.
- Tenant-isolation, prompt-injection and tool-permission tests.
- Load/performance report with p50/p95 latency, error rate and estimated cost.
- CI pipeline, deployment runbook and incident postmortem.

## Acceptance bar

A reviewer should be able to clone the project, follow the README, run the demo, inspect the architecture, see tests/evaluation results and understand the trade-offs without a live explanation.
