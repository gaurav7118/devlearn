export type ProjectGuide = {
  id: string;
  outcome: string;
  milestones: { title: string; steps: string[]; acceptance: string[] }[];
  stretch: string[];
};

export const projectGuides: ProjectGuide[] = [
  {
    id:"p1",
    outcome:"A production-minded task API that demonstrates backend fundamentals, secure access and measurable performance.",
    milestones:[
      {title:"1. Define the API and data model",steps:["Write user stories and endpoint contracts for tasks and projects","Design PostgreSQL tables, constraints and indexes","Create migrations and seed data"],acceptance:["CRUD endpoints have request/response schemas","Users can only access their own records","Database constraints reject invalid states"]},
      {title:"2. Implement reliability and security",steps:["Add authentication and authorization middleware","Add pagination, filtering and consistent error responses","Add validation, rate limiting and idempotent write behavior"],acceptance:["Unauthorized and cross-user requests are rejected","Validation errors are predictable","Rate limits and pagination are tested"]},
      {title:"3. Optimize and measure",steps:["Add Redis caching for a read-heavy endpoint","Define cache invalidation rules","Benchmark before and after with a repeatable load test"],acceptance:["Cache invalidation does not return stale user data","Report includes p50/p95 latency and throughput","Tests cover cache hit, miss and invalidation"]},
      {title:"4. Ship engineering proof",steps:["Add unit and integration tests","Add Docker and CI checks","Write README, API examples and a short architecture note"],acceptance:["One-command local setup works","CI runs lint, typecheck and tests","Trade-offs and benchmark results are documented"]}
    ],
    stretch:["Add OpenAPI docs and generated client types","Add tracing and structured logs","Test concurrent updates and transaction boundaries"]
  },
  {
    id:"p2",
    outcome:"A durable notification service that demonstrates asynchronous processing and failure recovery.",
    milestones:[
      {title:"1. Model notification delivery",steps:["Define notification, recipient and delivery-attempt schemas","Create enqueue and status APIs","Define idempotency keys and delivery states"],acceptance:["Duplicate requests do not create duplicate deliveries","Delivery states and failure reasons are explicit"]},
      {title:"2. Build background workers",steps:["Create BullMQ queues and worker processes","Add retry with backoff and bounded attempts","Route exhausted jobs to a dead-letter queue"],acceptance:["Worker restart does not lose queued jobs","Retries are safe and observable","Dead-letter jobs can be inspected and replayed safely"]},
      {title:"3. Add operational controls",steps:["Add rate limits and provider adapter interface","Add delivery logs, metrics and correlation IDs","Test provider timeout, throttling and permanent failure"],acceptance:["Provider failures do not block API requests","Operators can trace one notification end to end"]},
      {title:"4. Demonstrate reliability",steps:["Add integration tests for retries and idempotency","Containerize API, Redis and worker","Document recovery and replay procedures"],acceptance:["Failure scenarios are reproducible in tests","README explains local setup and recovery"]}
    ],
    stretch:["Add scheduled notifications","Add provider failover","Add a dashboard for queue depth and delivery rates"]
  },
  {
    id:"p3",
    outcome:"A document assistant that answers from uploaded documents and cites the exact source passages.",
    milestones:[
      {title:"1. Document ingestion",steps:["Build upload API and secure file storage","Extract text and page metadata from PDFs","Chunk text with overlap and preserve document/page identifiers"],acceptance:["Unsupported files and oversized uploads are rejected","Every chunk retains source and page metadata"]},
      {title:"2. Embeddings and retrieval",steps:["Generate embeddings and store them in pgvector","Implement top-k semantic search with tenant/document filters","Add a small labelled query set and inspect retrieved passages"],acceptance:["Retrieval is scoped to the signed-in user's permissions","Relevant source passages are returned with metadata"]},
      {title:"3. Grounded answer generation",steps:["Pass retrieved context to the model with clear source boundaries","Return citations with page references","Abstain when evidence is missing or insufficient"],acceptance:["Claims link to retrieved source passages","Prompt injection in documents cannot override system policy","Insufficient evidence produces a clear abstention"]},
      {title:"4. Evaluate and ship",steps:["Create at least 30 representative questions","Measure retrieval relevance and answer groundedness","Add integration tests, logging and deployment instructions"],acceptance:["Evaluation results and known limitations are documented","Tenant-isolation tests pass"]}
    ],
    stretch:["Add hybrid search and reranking","Add document versioning and deletion propagation","Add streaming chat and source preview"]
  },
  {
    id:"p4",
    outcome:"A bounded AI assistant that can use approved application tools without receiving unrestricted authority.",
    milestones:[
      {title:"1. Define safe tools",steps:["Choose three read-only actions such as search tasks, get task and summarize status","Define strict JSON schemas and runtime validation","Implement authorization inside the API, not in the prompt"],acceptance:["Invalid tool arguments are rejected","Tool execution checks the authenticated user's permissions"]},
      {title:"2. Implement the tool loop",steps:["Send tool definitions to the model","Validate and execute requested tools in application code","Return tool results and continue the conversation"],acceptance:["The model cannot directly execute arbitrary code or SQL","Every tool call has a traceable result"]},
      {title:"3. Bound and protect the workflow",steps:["Add maximum steps, timeout and token/cost limits","Require human approval before any write action","Add prompt-injection and unauthorized-action test cases"],acceptance:["Workflow stops at configured limits","Write actions cannot occur without explicit approval"]},
      {title:"4. Evaluate behavior",steps:["Create normal, ambiguous and adversarial test scenarios","Measure tool selection accuracy and task completion","Record failures and improve schemas/instructions"],acceptance:["Regression suite runs repeatedly","Known failure modes and mitigations are documented"]}
    ],
    stretch:["Persist conversation state","Add human-in-the-loop resume","Expose safe read-only tools through MCP"]
  },
  {
    id:"p5",
    outcome:"A deployed, multi-tenant Enterprise AI Knowledge Assistant combining the earlier projects into one production-style system.",
    milestones:[
      {title:"1. Architecture and foundations",steps:["Define users, roles, documents, teams, SLOs and acceptance tests","Design React UI, Node.js API, Python AI service and ingestion worker boundaries","Create database schema, API contracts, threat model and ADRs"],acceptance:["Architecture diagram and ADRs explain major trade-offs","Tenant and document permissions are explicit"]},
      {title:"2. Knowledge ingestion and RAG",steps:["Upload, parse, chunk and version documents","Queue embedding and indexing jobs with retry/idempotency","Implement permission-aware retrieval, citations and abstention"],acceptance:["Access control is enforced before retrieved content reaches the model","Ingestion is retry-safe and deletions propagate","Citations point to source documents and pages"]},
      {title:"3. Assistant and workflow capabilities",steps:["Build streaming multi-turn chat with conversation history","Add approved tools and human approval for side effects","Add source preview, feedback and audit logging"],acceptance:["Tools are allowlisted, validated and authorized server-side","User-visible responses include evidence and errors are handled clearly"]},
      {title:"4. Production readiness",steps:["Create golden evaluation set and security regression suite","Add logs, metrics, traces, SLOs and cost tracking","Containerize, configure CI/CD and deploy with rollback instructions"],acceptance:["Evaluation, tenant-isolation and prompt-injection tests pass","Latency, quality, error rate and cost are measured","README, demo, architecture and operations runbook are complete"]}
    ],
    stretch:["Add MCP read-only knowledge server","Add hybrid retrieval and reranking","Add model routing based on quality/latency/cost"]
  }
];
