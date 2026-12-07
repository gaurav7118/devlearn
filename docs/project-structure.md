# Flagship project: Enterprise AI Knowledge Assistant

Use this target layout for the portfolio capstone. It deliberately keeps the product UI/API in TypeScript and isolates Python AI workloads.

```text
enterprise-ai-platform/
├── apps/
│   ├── web/                    # React + TypeScript
│   └── api/                    # Node.js + TypeScript, auth and orchestration
├── services/
│   ├── ai-service/             # Python + FastAPI, retrieval and model adapters
│   └── ingestion-worker/       # async parsing, chunking and embedding
├── packages/
│   ├── shared-types/
│   ├── llm-client/
│   ├── retrieval/
│   └── prompts/
├── ai/
│   ├── rag/
│   ├── agents/
│   ├── embeddings/
│   ├── chunking/
│   └── evaluation/
├── mcp/
│   └── knowledge-server/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   ├── evaluation/
│   └── security/
├── evals/
│   ├── datasets/
│   ├── prompts/
│   └── results/
├── infrastructure/
│   ├── docker/
│   ├── database/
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

## Required engineering evidence

- Architecture and sequence diagrams
- API contract and database schema
- ADRs for vector store, hybrid retrieval, service boundaries and agent framework
- Evaluation dataset with retrieval and answer-quality metrics
- Tenant isolation and prompt-injection tests
- Load/performance report with p50/p95 latency and estimated cost
- CI pipeline, deployment runbook and incident postmortem

## Acceptance bar

A recruiter or interviewer should be able to clone the project, follow the README, run the demo, inspect the architecture, see tests/evaluation results and understand the trade-offs without a live explanation.
