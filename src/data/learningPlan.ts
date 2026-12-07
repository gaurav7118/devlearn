export type LearningResource = { title: string; kind: "Video" | "Playlist" | "Docs" | "Course"; url: string; note: string };
export type WeekDetail = { week:number; hours:{learn:number;build:number;review:number}; tools:string[]; resources:LearningResource[]; assignment:string; acceptance:string[]; deliverable:string; interview:string[] };

export const learningPhases = [
  {
    "phase": 1,
    "name": "Backend engineering depth",
    "weeks": "1-4"
  },
  {
    "phase": 2,
    "name": "System design and architecture",
    "weeks": "5-8"
  },
  {
    "phase": 3,
    "name": "AI engineering fundamentals",
    "weeks": "9-12"
  },
  {
    "phase": 4,
    "name": "Advanced AI engineering and agents",
    "weeks": "13-16"
  },
  {
    "phase": 5,
    "name": "Production-grade engineering",
    "weeks": "17-20"
  },
  {
    "phase": 6,
    "name": "Senior Engineer capstone",
    "weeks": "21-24"
  }
] as const;
export const weeklyDetails: WeekDetail[] = [
  {
    "week": 1,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Node.js + TypeScript",
      "React",
      "Vitest"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Select videos on Node.js, event loop, HTTP, databases and backend performance."
      },
      {
        "title": "Node.js Learn",
        "kind": "Docs",
        "url": "https://nodejs.org/en/learn",
        "note": "Use the official runtime guide alongside the videos."
      }
    ],
    "assignment": "Review the Node.js event loop and non-blocking I/O model. Build a TypeScript task API with concurrent endpoints. Measure throughput and identify event-loop blocking.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "High-performance REST API with benchmark report",
    "interview": [
      "Explain node.js runtime and event loop and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 2,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Node.js",
      "HTTP",
      "Postman",
      "Vitest"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Select videos on Node.js, event loop, HTTP, databases and backend performance."
      },
      {
        "title": "Node.js Learn",
        "kind": "Docs",
        "url": "https://nodejs.org/en/learn",
        "note": "Use the official runtime guide alongside the videos."
      }
    ],
    "assignment": "Trace a request from DNS lookup through TLS and HTTP. Add request timeouts, bounded retries and idempotency keys. Test transient failures and duplicate requests.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "High-performance REST API with benchmark report",
    "interview": [
      "Explain http, networking and resilient apis and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 3,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "PostgreSQL",
      "SQL",
      "pgAdmin"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Select videos on Node.js, event loop, HTTP, databases and backend performance."
      },
      {
        "title": "Node.js Learn",
        "kind": "Docs",
        "url": "https://nodejs.org/en/learn",
        "note": "Use the official runtime guide alongside the videos."
      }
    ],
    "assignment": "Model users, projects and tasks in PostgreSQL. Add indexes and compare EXPLAIN ANALYZE plans. Demonstrate transaction boundaries and isolation.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "High-performance REST API with benchmark report",
    "interview": [
      "Explain postgresql and data modelling and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 4,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Redis",
      "Node.js",
      "k6"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Select videos on Node.js, event loop, HTTP, databases and backend performance."
      },
      {
        "title": "Node.js Learn",
        "kind": "Docs",
        "url": "https://nodejs.org/en/learn",
        "note": "Use the official runtime guide alongside the videos."
      }
    ],
    "assignment": "Add Redis caching with a documented TTL and invalidation strategy. Add per-user rate limiting. Benchmark p50/p95 latency before and after optimisation.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "High-performance REST API with benchmark report",
    "interview": [
      "Explain redis and backend performance and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 5,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Excalidraw",
      "System design notes"
    ],
    "resources": [
      {
        "title": "Gaurav Sen — System Design playlist",
        "kind": "Playlist",
        "url": "https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX",
        "note": "Concepts and case-study walkthroughs."
      },
      {
        "title": "Alex Xu / ByteByteGo playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Visual architecture patterns and design walkthroughs."
      }
    ],
    "assignment": "Draw a scalable architecture for the task API. Identify stateful components and scaling bottlenecks. Estimate capacity for a 10x traffic increase.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Notification platform with retry and dead-letter handling",
    "interview": [
      "Explain scalability and load balancing and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 6,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "BullMQ",
      "Redis",
      "Node.js"
    ],
    "resources": [
      {
        "title": "Gaurav Sen — System Design playlist",
        "kind": "Playlist",
        "url": "https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX",
        "note": "Concepts and case-study walkthroughs."
      },
      {
        "title": "Alex Xu / ByteByteGo playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Visual architecture patterns and design walkthroughs."
      }
    ],
    "assignment": "Build a notification service using BullMQ and Redis. Add retry/backoff, dead-letter handling and worker concurrency. Make processing idempotent.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Notification platform with retry and dead-letter handling",
    "interview": [
      "Explain queues and event-driven systems and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 7,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "PostgreSQL",
      "Excalidraw"
    ],
    "resources": [
      {
        "title": "Gaurav Sen — System Design playlist",
        "kind": "Playlist",
        "url": "https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX",
        "note": "Concepts and case-study walkthroughs."
      },
      {
        "title": "Alex Xu / ByteByteGo playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Visual architecture patterns and design walkthroughs."
      }
    ],
    "assignment": "Draw a replicated database topology. Explain read-after-write and eventual consistency trade-offs. Document failover and hot-partition risks.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Notification platform with retry and dead-letter handling",
    "interview": [
      "Explain replication, sharding and consistency and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 8,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Excalidraw",
      "ByteByteGo"
    ],
    "resources": [
      {
        "title": "Gaurav Sen — System Design playlist",
        "kind": "Playlist",
        "url": "https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX",
        "note": "Concepts and case-study walkthroughs."
      },
      {
        "title": "Alex Xu / ByteByteGo playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Visual architecture patterns and design walkthroughs."
      }
    ],
    "assignment": "Design a URL shortener end to end. Design a WhatsApp-style messaging service at a high level. Write a system-design packet with APIs, data model and trade-offs.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Notification platform with retry and dead-letter handling",
    "interview": [
      "Explain system design case studies and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 9,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Andrej Karpathy Zero to Hero",
      "OpenAI docs"
    ],
    "resources": [
      {
        "title": "Andrej Karpathy — Intro to Large Language Models",
        "kind": "Video",
        "url": "https://www.youtube.com/watch?v=zjkBMFhNj_g",
        "note": "Build a mental model of tokens, training and inference."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical LLM, RAG and full-stack implementation."
      },
      {
        "title": "OpenAI API documentation",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/",
        "note": "Verify current API and SDK patterns."
      }
    ],
    "assignment": "Watch Karpathy's Intro to Large Language Models. Explain tokenisation, context windows and next-token prediction. Write a one-page transformer and inference explainer.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Document intelligence RAG prototype with citations",
    "interview": [
      "Explain llm fundamentals and model behaviour and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 10,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Node.js",
      "TypeScript",
      "OpenAI API",
      "Zod"
    ],
    "resources": [
      {
        "title": "Andrej Karpathy — Intro to Large Language Models",
        "kind": "Video",
        "url": "https://www.youtube.com/watch?v=zjkBMFhNj_g",
        "note": "Build a mental model of tokens, training and inference."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical LLM, RAG and full-stack implementation."
      },
      {
        "title": "OpenAI API documentation",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/",
        "note": "Verify current API and SDK patterns."
      }
    ],
    "assignment": "Call an LLM API from a Node.js TypeScript service. Validate structured outputs with Zod. Add streaming, timeouts, retries and token/cost logging.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Document intelligence RAG prototype with citations",
    "interview": [
      "Explain llm apis and structured outputs and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 11,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "PostgreSQL",
      "pgvector",
      "Embeddings API"
    ],
    "resources": [
      {
        "title": "Andrej Karpathy — Intro to Large Language Models",
        "kind": "Video",
        "url": "https://www.youtube.com/watch?v=zjkBMFhNj_g",
        "note": "Build a mental model of tokens, training and inference."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical LLM, RAG and full-stack implementation."
      },
      {
        "title": "OpenAI API documentation",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/",
        "note": "Verify current API and SDK patterns."
      }
    ],
    "assignment": "Generate embeddings for a small document set. Store and query vectors using PostgreSQL and pgvector. Compare similarity results and record query latency.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Document intelligence RAG prototype with citations",
    "interview": [
      "Explain embeddings and vector search and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 12,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "React",
      "Node.js",
      "PostgreSQL",
      "pgvector"
    ],
    "resources": [
      {
        "title": "Andrej Karpathy — Intro to Large Language Models",
        "kind": "Video",
        "url": "https://www.youtube.com/watch?v=zjkBMFhNj_g",
        "note": "Build a mental model of tokens, training and inference."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical LLM, RAG and full-stack implementation."
      },
      {
        "title": "OpenAI API documentation",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/",
        "note": "Verify current API and SDK patterns."
      }
    ],
    "assignment": "Build document upload and text extraction. Implement chunking, embeddings and top-k retrieval. Return grounded answers with source/page citations and insufficient-context handling.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Document intelligence RAG prototype with citations",
    "interview": [
      "Explain rag foundations and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 13,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "OpenAI API",
      "Zod",
      "Node.js"
    ],
    "resources": [
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical tool-calling and agent projects."
      },
      {
        "title": "OpenAI function calling guide",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/guides/function-calling/",
        "note": "Model-proposed tools and server-side execution."
      },
      {
        "title": "Promptfoo",
        "kind": "Docs",
        "url": "https://www.promptfoo.dev/docs/",
        "note": "Quality, safety and regression tests."
      }
    ],
    "assignment": "Expose three read-only application tools to an LLM. Validate tool arguments with Zod and authorise on the server. Log tool execution without leaking secrets.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "AI productivity agent with permissions and evaluation suite",
    "interview": [
      "Explain tool calling and safe execution and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 14,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "LangGraph optional",
      "Node.js",
      "TypeScript"
    ],
    "resources": [
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical tool-calling and agent projects."
      },
      {
        "title": "OpenAI function calling guide",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/guides/function-calling/",
        "note": "Model-proposed tools and server-side execution."
      },
      {
        "title": "Promptfoo",
        "kind": "Docs",
        "url": "https://www.promptfoo.dev/docs/",
        "note": "Quality, safety and regression tests."
      }
    ],
    "assignment": "Build a planner/search/summariser workflow. Persist state and resume from a checkpoint. Add max-step, timeout and human-approval controls.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "AI productivity agent with permissions and evaluation suite",
    "interview": [
      "Explain agent workflows, state and memory and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 15,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "OpenAI API",
      "Zod",
      "Promptfoo"
    ],
    "resources": [
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical tool-calling and agent projects."
      },
      {
        "title": "OpenAI function calling guide",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/guides/function-calling/",
        "note": "Model-proposed tools and server-side execution."
      },
      {
        "title": "Promptfoo",
        "kind": "Docs",
        "url": "https://www.promptfoo.dev/docs/",
        "note": "Quality, safety and regression tests."
      }
    ],
    "assignment": "Build an AI productivity agent that can search knowledge and create tasks. Require confirmation before write actions. Test tool failure, malformed output and interrupted execution.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "AI productivity agent with permissions and evaluation suite",
    "interview": [
      "Explain multi-step agents and guardrails and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 16,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Promptfoo",
      "Vitest",
      "OpenTelemetry"
    ],
    "resources": [
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical tool-calling and agent projects."
      },
      {
        "title": "OpenAI function calling guide",
        "kind": "Docs",
        "url": "https://developers.openai.com/api/docs/guides/function-calling/",
        "note": "Model-proposed tools and server-side execution."
      },
      {
        "title": "Promptfoo",
        "kind": "Docs",
        "url": "https://www.promptfoo.dev/docs/",
        "note": "Quality, safety and regression tests."
      }
    ],
    "assignment": "Create 20–30 representative evaluation cases. Measure retrieval relevance, groundedness, latency and cost. Add adversarial tests and a repeatable evaluation report.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "AI productivity agent with permissions and evaluation suite",
    "interview": [
      "Explain ai evaluation and reliability and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 17,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Docker",
      "Docker Compose"
    ],
    "resources": [
      {
        "title": "Fireship — DevOps and Docker playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@Fireship/playlists",
        "note": "Short introductions to infrastructure and deployment."
      },
      {
        "title": "TechWorld with Nana — DevOps playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@TechWorldwithNana/playlists",
        "note": "Detailed Docker and CI/CD explanations."
      },
      {
        "title": "OpenTelemetry",
        "kind": "Docs",
        "url": "https://opentelemetry.io/docs/",
        "note": "Tracing, metrics and instrumentation."
      }
    ],
    "assignment": "Containerise the Node.js API and worker. Create a Docker Compose development environment. Document environment variables, health checks and startup order.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Containerised, tested and observable production-style services",
    "interview": [
      "Explain docker and containerisation and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 18,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "GitHub Actions",
      "Vitest",
      "Playwright"
    ],
    "resources": [
      {
        "title": "Fireship — DevOps and Docker playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@Fireship/playlists",
        "note": "Short introductions to infrastructure and deployment."
      },
      {
        "title": "TechWorld with Nana — DevOps playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@TechWorldwithNana/playlists",
        "note": "Detailed Docker and CI/CD explanations."
      },
      {
        "title": "OpenTelemetry",
        "kind": "Docs",
        "url": "https://opentelemetry.io/docs/",
        "note": "Tracing, metrics and instrumentation."
      }
    ],
    "assignment": "Add GitHub Actions for lint, tests and production build. Add API integration tests and Playwright happy/failure paths. Make the pipeline fail on regressions.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Containerised, tested and observable production-style services",
    "interview": [
      "Explain ci/cd and automated testing and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 19,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "OpenTelemetry",
      "Node.js"
    ],
    "resources": [
      {
        "title": "Fireship — DevOps and Docker playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@Fireship/playlists",
        "note": "Short introductions to infrastructure and deployment."
      },
      {
        "title": "TechWorld with Nana — DevOps playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@TechWorldwithNana/playlists",
        "note": "Detailed Docker and CI/CD explanations."
      },
      {
        "title": "OpenTelemetry",
        "kind": "Docs",
        "url": "https://opentelemetry.io/docs/",
        "note": "Tracing, metrics and instrumentation."
      }
    ],
    "assignment": "Add structured logs and correlation IDs. Trace a request across API, queue worker and database. Create a small dashboard or trace-based debugging guide.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Containerised, tested and observable production-style services",
    "interview": [
      "Explain observability and production debugging and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 20,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "OWASP LLM Top 10",
      "Promptfoo",
      "Redis"
    ],
    "resources": [
      {
        "title": "Fireship — DevOps and Docker playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@Fireship/playlists",
        "note": "Short introductions to infrastructure and deployment."
      },
      {
        "title": "TechWorld with Nana — DevOps playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@TechWorldwithNana/playlists",
        "note": "Detailed Docker and CI/CD explanations."
      },
      {
        "title": "OpenTelemetry",
        "kind": "Docs",
        "url": "https://opentelemetry.io/docs/",
        "note": "Tracing, metrics and instrumentation."
      }
    ],
    "assignment": "Threat-model the RAG and agent workflows. Enforce least privilege, tenant filters and server-side authorisation. Add token budgets, rate limits, provider timeouts and a cost report.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Containerised, tested and observable production-style services",
    "interview": [
      "Explain security, latency and cost controls and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 21,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "React",
      "Node.js",
      "TypeScript",
      "PostgreSQL"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Backend internals and engineering trade-offs."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical RAG and agent implementation."
      },
      {
        "title": "ByteByteGo — System Design playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Capstone architecture review."
      }
    ],
    "assignment": "Define product requirements, SLOs and acceptance tests. Build React + TypeScript UI and Node.js API foundation. Implement PostgreSQL schema, authentication and team permissions.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Deployed Enterprise AI Knowledge Assistant",
    "interview": [
      "Explain capstone foundation and architecture and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 22,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "BullMQ",
      "pgvector",
      "React",
      "Node.js"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Backend internals and engineering trade-offs."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical RAG and agent implementation."
      },
      {
        "title": "ByteByteGo — System Design playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Capstone architecture review."
      }
    ],
    "assignment": "Implement upload, parsing, chunking and background ingestion. Add pgvector retrieval with tenant/document ACL filters. Build chat answers with source citations and evaluation cases.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Deployed Enterprise AI Knowledge Assistant",
    "interview": [
      "Explain document ingestion and rag capstone and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 23,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "OpenAI API",
      "Promptfoo",
      "OpenTelemetry"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Backend internals and engineering trade-offs."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical RAG and agent implementation."
      },
      {
        "title": "ByteByteGo — System Design playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Capstone architecture review."
      }
    ],
    "assignment": "Add approved knowledge-search and task-management tools. Add evaluation, audit logs, feedback and AI cost monitoring. Test prompt injection, permission boundaries and provider failures.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Deployed Enterprise AI Knowledge Assistant",
    "interview": [
      "Explain agent integration and production controls and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  },
  {
    "week": 24,
    "hours": {
      "learn": 1.5,
      "build": 2,
      "review": 0.5
    },
    "tools": [
      "Docker",
      "GitHub Actions",
      "OpenTelemetry"
    ],
    "resources": [
      {
        "title": "Hussein Nasser — Backend Engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@hnasr/playlists",
        "note": "Backend internals and engineering trade-offs."
      },
      {
        "title": "Harkirat Singh — AI engineering playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@harkirat1/playlists",
        "note": "Practical RAG and agent implementation."
      },
      {
        "title": "ByteByteGo — System Design playlists",
        "kind": "Playlist",
        "url": "https://www.youtube.com/@ByteByteGo/playlists",
        "note": "Capstone architecture review."
      }
    ],
    "assignment": "Deploy the application with CI/CD and environment-managed secrets. Benchmark p50/p95 latency, error rate and estimated cost. Publish README, diagrams, ADRs, demo and a senior-level project walkthrough.",
    "acceptance": [
      "Implement the feature in a small, reviewable increment",
      "Add tests or a reproducible measurement for important behaviour",
      "Record one engineering trade-off and one failure mode",
      "Update learning notes or README with evidence"
    ],
    "deliverable": "Deployed Enterprise AI Knowledge Assistant",
    "interview": [
      "Explain deploy, benchmark and present and its main engineering trade-offs.",
      "How would you debug or scale this part of a production system?"
    ]
  }
];
export const resourceLibrary: LearningResource[] = [
  {
    "title": "Hussein Nasser — Backend, database and networking playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@hnasr/playlists",
    "note": "Primary channel for backend internals, HTTP/TCP, databases, PostgreSQL, caching and performance."
  },
  {
    "title": "Gaurav Sen — System Design playlist",
    "kind": "Playlist",
    "url": "https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX",
    "note": "System design fundamentals, distributed systems and architecture case studies."
  },
  {
    "title": "Arpit Bhayani — Asli Engineering playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@AsliEngineering/playlists",
    "note": "Backend engineering, databases, Redis and distributed systems."
  },
  {
    "title": "Alex Xu / ByteByteGo — System Design playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@ByteByteGo/playlists",
    "note": "Visual system design walkthroughs and architecture patterns."
  },
  {
    "title": "Andrej Karpathy — Intro to Large Language Models",
    "kind": "Video",
    "url": "https://www.youtube.com/watch?v=zjkBMFhNj_g",
    "note": "Start with tokens, training, inference and LLM mental models."
  },
  {
    "title": "Andrej Karpathy — Let's build GPT",
    "kind": "Video",
    "url": "https://www.youtube.com/watch?v=kCc8FmEb1nY",
    "note": "Deeper transformer and language-model implementation."
  },
  {
    "title": "Andrej Karpathy — Neural Networks: Zero to Hero",
    "kind": "Playlist",
    "url": "https://www.youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ",
    "note": "Selected lectures for neural-network and language-model fundamentals."
  },
  {
    "title": "Harkirat Singh — Full-stack and AI engineering playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@harkirat1/playlists",
    "note": "Practical full-stack projects, AI integrations, tool calling and agents."
  },
  {
    "title": "Fireship — Developer tooling and architecture playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@Fireship/playlists",
    "note": "Short introductions to Docker, cloud, infrastructure and developer tools."
  },
  {
    "title": "TechWorld with Nana — DevOps playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@TechWorldwithNana/playlists",
    "note": "Docker, Kubernetes, CI/CD and cloud infrastructure."
  },
  {
    "title": "Akshay Saini — JavaScript playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@akshaymarch7/playlists",
    "note": "Selective refreshers on JavaScript runtime, closures, promises and event loop."
  },
  {
    "title": "Piyush Garg — Backend and full-stack playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@piyushgargdev/playlists",
    "note": "Practical Node.js, backend and full-stack implementation."
  },
  {
    "title": "Krish Naik — AI and machine learning playlists",
    "kind": "Playlist",
    "url": "https://www.youtube.com/@krishnaik06/playlists",
    "note": "Optional supporting material for ML, embeddings and applied AI."
  },
  {
    "title": "Node.js Learn",
    "kind": "Docs",
    "url": "https://nodejs.org/en/learn",
    "note": "Event loop, asynchronous work, diagnostics and backend runtime."
  },
  {
    "title": "PostgreSQL Documentation",
    "kind": "Docs",
    "url": "https://www.postgresql.org/docs/",
    "note": "Schema design, transactions, indexes and query plans."
  },
  {
    "title": "Redis Documentation",
    "kind": "Docs",
    "url": "https://redis.io/docs/latest/",
    "note": "Caching, data structures and rate limiting."
  },
  {
    "title": "BullMQ Documentation",
    "kind": "Docs",
    "url": "https://docs.bullmq.io/",
    "note": "Background jobs and workers in Node.js."
  },
  {
    "title": "OpenAI API documentation",
    "kind": "Docs",
    "url": "https://developers.openai.com/api/docs/",
    "note": "Model APIs, structured outputs, streaming and tools."
  },
  {
    "title": "OpenAI function calling guide",
    "kind": "Docs",
    "url": "https://developers.openai.com/api/docs/guides/function-calling/",
    "note": "Typed tool calling and application-side execution."
  },
  {
    "title": "OpenAI embeddings guide",
    "kind": "Docs",
    "url": "https://developers.openai.com/api/docs/guides/embeddings/",
    "note": "Embedding generation and semantic search."
  },
  {
    "title": "pgvector",
    "kind": "Docs",
    "url": "https://github.com/pgvector/pgvector",
    "note": "Vector similarity search in PostgreSQL."
  },
  {
    "title": "Promptfoo",
    "kind": "Docs",
    "url": "https://www.promptfoo.dev/docs/",
    "note": "Prompt testing, evaluation and red teaming."
  },
  {
    "title": "OpenTelemetry",
    "kind": "Docs",
    "url": "https://opentelemetry.io/docs/",
    "note": "Traces, metrics and instrumentation."
  },
  {
    "title": "Docker Get Started",
    "kind": "Course",
    "url": "https://docs.docker.com/get-started/",
    "note": "Containers and local development."
  },
  {
    "title": "GitHub Actions documentation",
    "kind": "Docs",
    "url": "https://docs.github.com/en/actions",
    "note": "Continuous integration and delivery."
  },
  {
    "title": "Vercel AI SDK",
    "kind": "Docs",
    "url": "https://ai-sdk.dev/docs",
    "note": "TypeScript-first AI application patterns and streaming UI."
  },
  {
    "title": "LangGraph documentation",
    "kind": "Docs",
    "url": "https://docs.langchain.com/oss/python/langgraph/overview",
    "note": "Study stateful agent orchestration after learning raw tool-calling loops."
  },
  {
    "title": "Full Stack Deep Learning",
    "kind": "Course",
    "url": "https://fullstackdeeplearning.com/course/",
    "note": "End-to-end AI product lifecycle and production systems."
  }
];

export type InterviewQuestion = { category: string; question: string; strongAnswer: string };
export const interviewQuestions: InterviewQuestion[] = [
{category:"LLM fundamentals",question:"Explain the transformer architecture and self-attention.",strongAnswer:"Cover token embeddings, positional information, query/key/value, attention weights, feed-forward layers, residuals and why attention enables context mixing."},
{category:"LLM fundamentals",question:"What are tokens, embeddings and context windows?",strongAnswer:"Distinguish discrete token IDs, dense vector representations and the finite input/output budget; connect tokenization to latency and cost."},
{category:"LLM fundamentals",question:"How do temperature and top-p affect generation?",strongAnswer:"Explain sampling distributions, determinism trade-offs and why lower temperature does not guarantee factuality."},
{category:"LLM fundamentals",question:"Why do LLMs hallucinate?",strongAnswer:"Discuss next-token training, missing/ambiguous context, retrieval errors and confidence calibration; explain grounding and abstention."},
{category:"LLM fundamentals",question:"When would you use RAG versus fine-tuning?",strongAnswer:"RAG for changing/private knowledge and citations; fine-tuning for behavior/style/task adaptation; compare cost, freshness and evaluation."},
{category:"RAG engineering",question:"Design an end-to-end RAG architecture.",strongAnswer:"Cover ingestion, parsing, chunking, embeddings, index, metadata/ACL filters, retrieval, reranking, prompt assembly, citations and evaluation."},
{category:"RAG engineering",question:"How do you choose chunk size and overlap?",strongAnswer:"Start from document structure and query type; run a labelled retrieval benchmark and measure recall, answer quality and latency."},
{category:"RAG engineering",question:"What is hybrid search?",strongAnswer:"Combine lexical/BM25 and dense retrieval; explain rank fusion, exact identifiers and semantic paraphrases."},
{category:"RAG engineering",question:"What does a reranker do?",strongAnswer:"A cross-encoder scores query-document pairs after candidate retrieval; improves ordering at additional latency/cost."},
{category:"RAG engineering",question:"How do you evaluate retrieval quality?",strongAnswer:"Use labelled relevant chunks and metrics such as Recall@k, MRR or nDCG, separately from answer faithfulness."},
{category:"RAG engineering",question:"How do you prevent cross-tenant leakage?",strongAnswer:"Enforce tenant and document ACL filters server-side before retrieval; test adversarially and avoid trusting model-generated filters."},
{category:"Agents and MCP",question:"When is an agent justified over a deterministic workflow?",strongAnswer:"Use agents for uncertain multi-step decisions; use deterministic code for known paths, critical controls and predictable operations."},
{category:"Agents and MCP",question:"Explain the tool-calling execution loop.",strongAnswer:"Model proposes typed call, server validates schema and authorization, executes allowlisted tool, returns result, model continues; bound steps and time."},
{category:"Agents and MCP",question:"What is MCP and what does it standardize?",strongAnswer:"Explain host/client/server roles and standardized discovery/context/tool interfaces; contrast with bespoke integrations."},
{category:"Agents and MCP",question:"How do you implement human-in-the-loop approval?",strongAnswer:"Pause before side effects, show exact action and arguments, authenticate approver, record decision and resume from checkpoint."},
{category:"Agents and MCP",question:"How do you stop an agent performing dangerous actions?",strongAnswer:"Least privilege, allowlists, server-side authorization, schema validation, sandboxing, budgets, audit logs and human approval."},
{category:"Production AI",question:"How do you reduce LLM latency and cost?",strongAnswer:"Measure first; use smaller models, prompt/context reduction, caching, batching, streaming, parallel retrieval and routing with quality gates."},
{category:"Production AI",question:"How do you handle model-provider failures?",strongAnswer:"Timeouts, bounded retries with jitter, circuit breakers, idempotency, fallback policy, graceful degradation and observability."},
{category:"Production AI",question:"How do you evaluate before deployment?",strongAnswer:"Golden datasets, task-specific metrics, human review, adversarial tests, regression thresholds and staged rollout."},
{category:"Production AI",question:"How do you monitor hallucinations in production?",strongAnswer:"Sample traces, groundedness checks, user feedback, citation validation, escalation rates and periodic human audits."},
{category:"Production AI",question:"How would you scale document ingestion?",strongAnswer:"Object storage, queue, idempotent workers, backpressure, retries/DLQ, partitioning, versioning and independent scaling."},
{category:"System design",question:"Design a multi-tenant enterprise RAG platform.",strongAnswer:"Clarify SLOs and tenancy; draw upload/query paths, ACL enforcement, storage, vector index, queues, caches, observability and failure modes."},
{category:"System design",question:"Design AI customer-support automation.",strongAnswer:"Classify intent, retrieve policy, tool boundaries, approval for refunds/account changes, audit trail, fallback to human and evaluation."},
{category:"System design",question:"Design an AI coding assistant that creates pull requests.",strongAnswer:"Repository sandbox, scoped credentials, code indexing, patch generation, tests, policy checks, human review and auditable PR creation."},
{category:"System design",question:"Design reliable background processing.",strongAnswer:"At-least-once delivery, idempotent handlers, visibility timeout, retry/backoff, DLQ, observability and reconciliation."},
{category:"Senior engineering",question:"How do you review AI-generated code?",strongAnswer:"Treat it as untrusted contribution; verify requirements, correctness, security, tests, dependencies, maintainability and runtime behavior."},
{category:"Senior engineering",question:"Monolith or microservices for an AI product?",strongAnswer:"Choose based on team boundaries, independent scaling, deployment complexity and operational cost; avoid premature distribution."},
{category:"Senior engineering",question:"Explain idempotency in distributed systems.",strongAnswer:"Repeated delivery yields one logical effect; use stable keys, uniqueness constraints and transactional state transitions."},
{category:"Senior engineering",question:"How do you lead an LLM production incident?",strongAnswer:"Stabilize/rollback, assess blast radius, inspect traces/provider status, communicate, mitigate, then blameless postmortem and prevention."},
{category:"Senior engineering",question:"Describe a trade-off among quality, latency and cost.",strongAnswer:"Use a concrete benchmark, state constraints and options, quantify impact, explain decision and define how you would revisit it."}
];


export const dsaProblems = [
"Two Sum","Contains Duplicate","Valid Anagram","Group Anagrams","Top K Frequent Elements","Product of Array Except Self","Longest Consecutive Sequence","Valid Sudoku","Encode and Decode Strings","Longest Substring Without Repeating Characters",
"Longest Repeating Character Replacement","Permutation in String","Minimum Window Substring","Sliding Window Maximum","Valid Parentheses","Min Stack","Evaluate Reverse Polish Notation","Daily Temperatures","Car Fleet","Largest Rectangle in Histogram",
"Binary Search","Search a 2D Matrix","Koko Eating Bananas","Find Minimum in Rotated Sorted Array","Search in Rotated Sorted Array","Time Based Key-Value Store","Median of Two Sorted Arrays","Reverse Linked List","Merge Two Sorted Lists","Reorder List",
"Remove Nth Node From End","Copy List with Random Pointer","Add Two Numbers","Linked List Cycle","Find the Duplicate Number","Invert Binary Tree","Maximum Depth of Binary Tree","Diameter of Binary Tree","Balanced Binary Tree","Same Tree",
"Subtree of Another Tree","Lowest Common Ancestor of BST","Binary Tree Level Order Traversal","Right Side View","Validate BST","Kth Smallest in BST","Construct Tree from Preorder and Inorder","Top K Frequent Words","Implement Trie","Word Search",
"Number of Islands","Clone Graph","Max Area of Island","Pacific Atlantic Water Flow","Course Schedule","Course Schedule II","Redundant Connection","Graph Valid Tree","Word Ladder","Climbing Stairs",
"House Robber","House Robber II","Longest Palindromic Substring","Palindromic Substrings","Coin Change","Maximum Product Subarray","Word Break","Longest Increasing Subsequence","Unique Paths","Jump Game"
];


export const flagshipArchitecture = [
  "apps/web — React + TypeScript user interface, chat and admin dashboard",
  "apps/api — Node.js + TypeScript API, authentication, authorisation and AI orchestration",
  "packages/shared-types — shared request/response contracts and Zod schemas",
  "packages/llm-client — provider adapter, streaming, retries, timeouts and token accounting",
  "packages/prompts — versioned prompt templates and structured output schemas",
  "ai/rag — parsing, chunking, embeddings, retrieval, reranking and citations",
  "ai/agents — bounded workflows, state, tool allowlists and approval policies",
  "ai/evaluation — golden datasets, metrics, regression and red-team runners",
  "workers/ingestion — BullMQ document ingestion, retries and dead-letter processing",
  "storage — PostgreSQL + pgvector, Redis cache and queue backend",
  "tests/unit, tests/integration, tests/e2e, tests/security",
  "evals/datasets and evals/results",
  "infrastructure/docker and infrastructure/deployment",
  "docs/architecture, docs/adr, docs/api and docs/performance",
  "Optional services/python-ai — Python only when a model or data workload benefits from a separate service"
];
