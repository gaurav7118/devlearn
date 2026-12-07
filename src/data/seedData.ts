import type { DailyQuote, Note, Project } from "../types";

export const starterNotes: Note[] = [
  {id:"n1",title:"RAG — the mental model",category:"AI Engineering",body:"Retrieval-Augmented Generation combines a retrieval step with generation. Retrieve relevant, permission-filtered context first; then ask the model to answer using that context. Track retrieval quality separately from answer quality.",date:"Starter note"},
  {id:"n2",title:"LLM production checklist",category:"Engineering",body:"Timeouts, retries with backoff, rate limits, token budgets, streaming, structured logs, tracing, caching, fallback models, secrets management, PII handling and evaluation should be considered before production.",date:"Starter note"},
  {id:"n3",title:"Prompt injection",category:"AI Safety",body:"Treat retrieved documents and user-provided content as untrusted data, not instructions. Keep tools least-privileged, validate arguments server-side, isolate secrets and require human approval for consequential actions.",date:"Starter note"}
];

export const starterProjects: Project[] = [
  {
    "id": "p1",
    "name": "High-performance REST API",
    "description": "Task-management API with authentication, PostgreSQL schema/indexes, Redis caching, pagination, rate limits and a before/after latency report.",
    "status": "Planned",
    "stack": "Node.js · TypeScript · PostgreSQL · Redis · Vitest"
  },
  {
    "id": "p2",
    "name": "Notification platform",
    "description": "Asynchronous email and in-app notifications with BullMQ workers, retries, dead-letter handling, idempotency and delivery tracking.",
    "status": "Planned",
    "stack": "Node.js · TypeScript · Redis · BullMQ · PostgreSQL"
  },
  {
    "id": "p3",
    "name": "Document intelligence RAG",
    "description": "Upload PDFs, parse and chunk content, generate embeddings, retrieve passages and answer with source/page citations.",
    "status": "Planned",
    "stack": "React · Node.js · TypeScript · PostgreSQL · pgvector"
  },
  {
    "id": "p4",
    "name": "AI productivity agent",
    "description": "A bounded assistant that searches knowledge and calls approved task APIs, with permissions, human approval, execution logs and evaluation tests.",
    "status": "Planned",
    "stack": "React · Node.js · TypeScript · OpenAI API · Zod"
  },
  {
    "id": "p5",
    "name": "Enterprise AI Knowledge Assistant — capstone",
    "description": "Team knowledge platform with authentication, permission-aware RAG, safe tools, evaluation, audit logs, observability, cost tracking and deployment.",
    "status": "Planned",
    "stack": "React · TypeScript · Node.js · PostgreSQL/pgvector · Redis · Docker"
  }
];

export const fallbackQuotes: Array<Omit<DailyQuote, "date">> = [{quote:"Great things are done by a series of small things brought together.",author:"Vincent van Gogh"},{quote:"It always seems impossible until it’s done.",author:"Nelson Mandela"},{quote:"The secret of getting ahead is getting started.",author:"Mark Twain"},{quote:"Learning never exhausts the mind.",author:"Leonardo da Vinci"},{quote:"Success is the sum of small efforts, repeated day in and day out.",author:"Robert Collier"},{quote:"The expert in anything was once a beginner.",author:"Helen Hayes"},{quote:"Well done is better than well said.",author:"Benjamin Franklin"}];
