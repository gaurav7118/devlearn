import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { weeklyDetails, resourceLibrary, interviewQuestions, dsaProblems, flagshipArchitecture } from "./data/learningPlan";
import { weeklyStudyGuide } from "./data/weeklyStudyGuide";
import { originalWeeklyDetails, originalResourceLibrary, originalWeeks } from "./data/originalRoadmap";
import { Activity, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, Check, ChevronDown, ChevronLeft, CircleHelp, Cloud, Code2, Download, ExternalLink, FileText, FolderKanban, Gauge, Github, GraduationCap, Home, LayoutDashboard, Lightbulb, ListChecks, LogOut, Menu, Plus, Search, Settings, Target, Trash2, Trophy, X } from "lucide-react";

type Task = { id: string; title: string; done: boolean };
type Week = { week: number; title: string; focus: string; tasks: Task[] };
type Note = { id: string; title: string; category: string; body: string; date: string };
type Project = { id: string; name: string; description: string; status: string; stack: string };
const initialWeeks: Week[] = [
  {
    "week": 1,
    "title": "Node.js runtime and event loop",
    "focus": "Event-loop phases, microtasks, libuv, async I/O, CPU-bound work and concurrency.",
    "tasks": [
      {
        "id": "w1a",
        "title": "Review the Node.js event loop and non-blocking I/O model",
        "done": false
      },
      {
        "id": "w1b",
        "title": "Build a TypeScript task API with concurrent endpoints",
        "done": false
      },
      {
        "id": "w1c",
        "title": "Measure throughput and identify event-loop blocking.",
        "done": false
      }
    ]
  },
  {
    "week": 2,
    "title": "HTTP, networking and resilient APIs",
    "focus": "DNS, TCP/TLS, HTTP lifecycle, keep-alive, timeouts, retries and idempotency.",
    "tasks": [
      {
        "id": "w2a",
        "title": "Trace a request from DNS lookup through TLS and HTTP",
        "done": false
      },
      {
        "id": "w2b",
        "title": "Add request timeouts, bounded retries and idempotency keys",
        "done": false
      },
      {
        "id": "w2c",
        "title": "Test transient failures and duplicate requests.",
        "done": false
      }
    ]
  },
  {
    "week": 3,
    "title": "PostgreSQL and data modelling",
    "focus": "Relational modelling, transactions, indexes, EXPLAIN ANALYZE and connection pooling.",
    "tasks": [
      {
        "id": "w3a",
        "title": "Model users, projects and tasks in PostgreSQL",
        "done": false
      },
      {
        "id": "w3b",
        "title": "Add indexes and compare EXPLAIN ANALYZE plans",
        "done": false
      },
      {
        "id": "w3c",
        "title": "Demonstrate transaction boundaries and isolation.",
        "done": false
      }
    ]
  },
  {
    "week": 4,
    "title": "Redis and backend performance",
    "focus": "Caching, cache invalidation, rate limiting and connection pooling.",
    "tasks": [
      {
        "id": "w4a",
        "title": "Add Redis caching with a documented TTL and invalidation strategy",
        "done": false
      },
      {
        "id": "w4b",
        "title": "Add per-user rate limiting",
        "done": false
      },
      {
        "id": "w4c",
        "title": "Benchmark p50/p95 latency before and after optimisation.",
        "done": false
      }
    ]
  },
  {
    "week": 5,
    "title": "Scalability and load balancing",
    "focus": "Stateless services, load balancing, horizontal scaling, CDN usage and capacity boundaries.",
    "tasks": [
      {
        "id": "w5a",
        "title": "Draw a scalable architecture for the task API",
        "done": false
      },
      {
        "id": "w5b",
        "title": "Identify stateful components and scaling bottlenecks",
        "done": false
      },
      {
        "id": "w5c",
        "title": "Estimate capacity for a 10x traffic increase.",
        "done": false
      }
    ]
  },
  {
    "week": 6,
    "title": "Queues and event-driven systems",
    "focus": "Asynchronous work, pub/sub, delivery guarantees, retries, dead-letter queues and backpressure.",
    "tasks": [
      {
        "id": "w6a",
        "title": "Build a notification service using BullMQ and Redis",
        "done": false
      },
      {
        "id": "w6b",
        "title": "Add retry/backoff, dead-letter handling and worker concurrency",
        "done": false
      },
      {
        "id": "w6c",
        "title": "Make processing idempotent.",
        "done": false
      }
    ]
  },
  {
    "week": 7,
    "title": "Replication, sharding and consistency",
    "focus": "Read replicas, partitioning, sharding, consistency models and failure trade-offs.",
    "tasks": [
      {
        "id": "w7a",
        "title": "Draw a replicated database topology",
        "done": false
      },
      {
        "id": "w7b",
        "title": "Explain read-after-write and eventual consistency trade-offs",
        "done": false
      },
      {
        "id": "w7c",
        "title": "Document failover and hot-partition risks.",
        "done": false
      }
    ]
  },
  {
    "week": 8,
    "title": "System design case studies",
    "focus": "Requirements, APIs, data models, scaling, caching and failure analysis for familiar systems.",
    "tasks": [
      {
        "id": "w8a",
        "title": "Design a URL shortener end to end",
        "done": false
      },
      {
        "id": "w8b",
        "title": "Design a WhatsApp-style messaging service at a high level",
        "done": false
      },
      {
        "id": "w8c",
        "title": "Write a system-design packet with APIs, data model and trade-offs.",
        "done": false
      }
    ]
  },
  {
    "week": 9,
    "title": "LLM fundamentals and model behaviour",
    "focus": "Tokens, context windows, transformer architecture, inference and embeddings conceptually.",
    "tasks": [
      {
        "id": "w9a",
        "title": "Watch Karpathy's Intro to Large Language Models",
        "done": false
      },
      {
        "id": "w9b",
        "title": "Explain tokenisation, context windows and next-token prediction",
        "done": false
      },
      {
        "id": "w9c",
        "title": "Write a one-page transformer and inference explainer.",
        "done": false
      }
    ]
  },
  {
    "week": 10,
    "title": "LLM APIs and structured outputs",
    "focus": "Integrate model APIs from TypeScript with streaming, schema validation, prompt versioning and error handling.",
    "tasks": [
      {
        "id": "w10a",
        "title": "Call an LLM API from a Node.js TypeScript service",
        "done": false
      },
      {
        "id": "w10b",
        "title": "Validate structured outputs with Zod",
        "done": false
      },
      {
        "id": "w10c",
        "title": "Add streaming, timeouts, retries and token/cost logging.",
        "done": false
      }
    ]
  },
  {
    "week": 11,
    "title": "Embeddings and vector search",
    "focus": "Vector representations, similarity search, metadata filters and pgvector indexing.",
    "tasks": [
      {
        "id": "w11a",
        "title": "Generate embeddings for a small document set",
        "done": false
      },
      {
        "id": "w11b",
        "title": "Store and query vectors using PostgreSQL and pgvector",
        "done": false
      },
      {
        "id": "w11c",
        "title": "Compare similarity results and record query latency.",
        "done": false
      }
    ]
  },
  {
    "week": 12,
    "title": "RAG foundations",
    "focus": "Ingestion, parsing, chunking, retrieval, grounded generation and source citations.",
    "tasks": [
      {
        "id": "w12a",
        "title": "Build document upload and text extraction",
        "done": false
      },
      {
        "id": "w12b",
        "title": "Implement chunking, embeddings and top-k retrieval",
        "done": false
      },
      {
        "id": "w12c",
        "title": "Return grounded answers with source/page citations and insufficient-context handling.",
        "done": false
      }
    ]
  },
  {
    "week": 13,
    "title": "Tool calling and safe execution",
    "focus": "Function calling as a proposal/execute/result loop with server-side validation and permissions.",
    "tasks": [
      {
        "id": "w13a",
        "title": "Expose three read-only application tools to an LLM",
        "done": false
      },
      {
        "id": "w13b",
        "title": "Validate tool arguments with Zod and authorise on the server",
        "done": false
      },
      {
        "id": "w13c",
        "title": "Log tool execution without leaking secrets.",
        "done": false
      }
    ]
  },
  {
    "week": 14,
    "title": "Agent workflows, state and memory",
    "focus": "Bounded workflows, state machines, checkpoints, memory boundaries and deterministic orchestration.",
    "tasks": [
      {
        "id": "w14a",
        "title": "Build a planner/search/summariser workflow",
        "done": false
      },
      {
        "id": "w14b",
        "title": "Persist state and resume from a checkpoint",
        "done": false
      },
      {
        "id": "w14c",
        "title": "Add max-step, timeout and human-approval controls.",
        "done": false
      }
    ]
  },
  {
    "week": 15,
    "title": "Multi-step agents and guardrails",
    "focus": "Planner/executor workflows while controlling side effects, permissions and failure paths.",
    "tasks": [
      {
        "id": "w15a",
        "title": "Build an AI productivity agent that can search knowledge and create tasks",
        "done": false
      },
      {
        "id": "w15b",
        "title": "Require confirmation before write actions",
        "done": false
      },
      {
        "id": "w15c",
        "title": "Test tool failure, malformed output and interrupted execution.",
        "done": false
      }
    ]
  },
  {
    "week": 16,
    "title": "AI evaluation and reliability",
    "focus": "Retrieval and answer quality, golden datasets, regression tests and prompt-injection tests.",
    "tasks": [
      {
        "id": "w16a",
        "title": "Create 20–30 representative evaluation cases",
        "done": false
      },
      {
        "id": "w16b",
        "title": "Measure retrieval relevance, groundedness, latency and cost",
        "done": false
      },
      {
        "id": "w16c",
        "title": "Add adversarial tests and a repeatable evaluation report.",
        "done": false
      }
    ]
  },
  {
    "week": 17,
    "title": "Docker and containerisation",
    "focus": "Package the React app, Node API, worker and database dependencies for reproducible development.",
    "tasks": [
      {
        "id": "w17a",
        "title": "Containerise the Node.js API and worker",
        "done": false
      },
      {
        "id": "w17b",
        "title": "Create a Docker Compose development environment",
        "done": false
      },
      {
        "id": "w17c",
        "title": "Document environment variables, health checks and startup order.",
        "done": false
      }
    ]
  },
  {
    "week": 18,
    "title": "CI/CD and automated testing",
    "focus": "Reliable pipelines for linting, unit, integration, end-to-end and build checks.",
    "tasks": [
      {
        "id": "w18a",
        "title": "Add GitHub Actions for lint, tests and production build",
        "done": false
      },
      {
        "id": "w18b",
        "title": "Add API integration tests and Playwright happy/failure paths",
        "done": false
      },
      {
        "id": "w18c",
        "title": "Make the pipeline fail on regressions.",
        "done": false
      }
    ]
  },
  {
    "week": 19,
    "title": "Observability and production debugging",
    "focus": "Instrument request paths with structured logs, metrics, traces and correlation IDs.",
    "tasks": [
      {
        "id": "w19a",
        "title": "Add structured logs and correlation IDs",
        "done": false
      },
      {
        "id": "w19b",
        "title": "Trace a request across API, queue worker and database",
        "done": false
      },
      {
        "id": "w19c",
        "title": "Create a small dashboard or trace-based debugging guide.",
        "done": false
      }
    ]
  },
  {
    "week": 20,
    "title": "Security, latency and cost controls",
    "focus": "Authentication, authorisation, secrets, rate limits, AI budgets and graceful degradation.",
    "tasks": [
      {
        "id": "w20a",
        "title": "Threat-model the RAG and agent workflows",
        "done": false
      },
      {
        "id": "w20b",
        "title": "Enforce least privilege, tenant filters and server-side authorisation",
        "done": false
      },
      {
        "id": "w20c",
        "title": "Add token budgets, rate limits, provider timeouts and a cost report.",
        "done": false
      }
    ]
  },
  {
    "week": 21,
    "title": "Capstone foundation and architecture",
    "focus": "Start the Enterprise AI Knowledge Assistant with requirements, schema, API boundaries and auth.",
    "tasks": [
      {
        "id": "w21a",
        "title": "Define product requirements, SLOs and acceptance tests",
        "done": false
      },
      {
        "id": "w21b",
        "title": "Build React + TypeScript UI and Node.js API foundation",
        "done": false
      },
      {
        "id": "w21c",
        "title": "Implement PostgreSQL schema, authentication and team permissions.",
        "done": false
      }
    ]
  },
  {
    "week": 22,
    "title": "Document ingestion and RAG capstone",
    "focus": "Reliable document processing, semantic search, citations and permission-aware retrieval.",
    "tasks": [
      {
        "id": "w22a",
        "title": "Implement upload, parsing, chunking and background ingestion",
        "done": false
      },
      {
        "id": "w22b",
        "title": "Add pgvector retrieval with tenant/document ACL filters",
        "done": false
      },
      {
        "id": "w22c",
        "title": "Build chat answers with source citations and evaluation cases.",
        "done": false
      }
    ]
  },
  {
    "week": 23,
    "title": "Agent integration and production controls",
    "focus": "Connect safe tools and agent workflows; add evaluations, audit logs, monitoring and security tests.",
    "tasks": [
      {
        "id": "w23a",
        "title": "Add approved knowledge-search and task-management tools",
        "done": false
      },
      {
        "id": "w23b",
        "title": "Add evaluation, audit logs, feedback and AI cost monitoring",
        "done": false
      },
      {
        "id": "w23c",
        "title": "Test prompt injection, permission boundaries and provider failures.",
        "done": false
      }
    ]
  },
  {
    "week": 24,
    "title": "Deploy, benchmark and present",
    "focus": "Ship the capstone, measure performance and document architecture decisions and operational trade-offs.",
    "tasks": [
      {
        "id": "w24a",
        "title": "Deploy the application with CI/CD and environment-managed secrets",
        "done": false
      },
      {
        "id": "w24b",
        "title": "Benchmark p50/p95 latency, error rate and estimated cost",
        "done": false
      },
      {
        "id": "w24c",
        "title": "Publish README, diagrams, ADRs, demo and a senior-level project walkthrough.",
        "done": false
      }
    ]
  }
];
const starterNotes: Note[] = [
  {id:"n1",title:"RAG — the mental model",category:"AI Engineering",body:"Retrieval-Augmented Generation combines a retrieval step with generation. Retrieve relevant, permission-filtered context first; then ask the model to answer using that context. Track retrieval quality separately from answer quality.",date:"Starter note"},
  {id:"n2",title:"LLM production checklist",category:"Engineering",body:"Timeouts, retries with backoff, rate limits, token budgets, streaming, structured logs, tracing, caching, fallback models, secrets management, PII handling and evaluation should be considered before production.",date:"Starter note"},
  {id:"n3",title:"Prompt injection",category:"AI Safety",body:"Treat retrieved documents and user-provided content as untrusted data, not instructions. Keep tools least-privileged, validate arguments server-side, isolate secrets and require human approval for consequential actions.",date:"Starter note"}
];
const starterProjects: Project[] = [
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
const nav = [{id:"overview",label:"Overview",icon:LayoutDashboard},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"knowledge",label:"Knowledge base",icon:BookOpen},{id:"projects",label:"Projects",icon:FolderKanban},{id:"resources",label:"Resources",icon:FileText},{id:"interview",label:"Interview prep",icon:BrainCircuit},{id:"review",label:"Weekly review",icon:CalendarDays},{id:"settings",label:"Settings",icon:Settings}];
const load = <T,>(key:string, fallback:T):T => { try { const raw=localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };
const loadWeeks = (key = "devlearn-weeks", seed: Week[] = initialWeeks): Week[] => {
  const saved = load<Week[] | null>(key, null);
  if (!saved) return seed;
  return seed.map((week) => {
    const previous = saved.find((item) => item.week === week.week);
    const completed = new Map((previous?.tasks ?? []).map((task) => [task.id, task.done]));
    return { ...week, tasks: week.tasks.map((task) => ({ ...task, done: completed.get(task.id) ?? false })) };
  });
};
const loadOriginalWeeks = (): Week[] => {
  const saved = load<Week[] | null>("devlearn-weeks-ai", null);
  if (saved) return originalWeeks.map((week) => {
    const previous = saved.find((item) => item.week === week.week);
    const completed = new Map((previous?.tasks ?? []).map((task) => [task.id, task.done]));
    return { ...week, tasks: week.tasks.map((task) => ({ ...task, done: completed.get(task.id) ?? false })) };
  });
  // The previous release retained original AI-track completion by week/task position
  // while the roadmap content was temporarily replaced. Recover those flags into this track.
  const legacy = load<Week[] | null>("devlearn-weeks", null);
  return originalWeeks.map((week) => {
    const previous = legacy?.find((item) => item.week === week.week);
    return { ...week, tasks: week.tasks.map((task, index) => ({ ...task, done: previous?.tasks?.[index]?.done ?? false })) };
  });
};
const loadProjects = (): Project[] => {
  const saved = load<Project[]>("devlearn-projects", []);
  if (!saved.length) return starterProjects;
  const byId = new Map(saved.map((project) => [project.id, project]));
  const seeded = starterProjects.map((project) => ({ ...project, status: byId.get(project.id)?.status ?? project.status }));
  const custom = saved.filter((project) => !starterProjects.some((seed) => seed.id === project.id));
  return [...seeded, ...custom];
};
type ProgressSnapshot = { weeks: Week[]; roadmaps?: { senior: Week[]; ai: Week[] }; notes: Note[]; projects: Project[]; goal: string; review: {wins:string;blockers:string;next:string}; dsaDone: string[] };
const readProgress = (): ProgressSnapshot => ({
  weeks: loadWeeks("devlearn-weeks-senior", initialWeeks), roadmaps: { senior: loadWeeks("devlearn-weeks-senior", initialWeeks), ai: loadOriginalWeeks() }, notes: load("devlearn-notes", starterNotes),
  projects: loadProjects(), goal: load("devlearn-goal", "4 hours"),
  review: load("devlearn-review", {wins:"",blockers:"",next:""}), dsaDone: load("devlearn-dsa-done", []),
});
const mergeProgress = (local: ProgressSnapshot, cloud: ProgressSnapshot): ProgressSnapshot => {
  const weeksById = new Map<number, Week>();
  [...cloud.weeks, ...local.weeks].forEach((week) => {
    const existing = weeksById.get(week.week);
    if (!existing) { weeksById.set(week.week, week); return; }
    const tasks = new Map(existing.tasks.map((task) => [task.id, task]));
    week.tasks.forEach((task) => { const old = tasks.get(task.id); tasks.set(task.id, old ? {...old,...task,done:old.done||task.done} : task); });
    weeksById.set(week.week, {...existing,...week,tasks:[...tasks.values()]});
  });
  const mergeById = <T extends {id:string}>(a:T[], b:T[]) => {
    const map = new Map<string,T>();
    [...a,...b].forEach((item) => map.set(item.id,{...map.get(item.id),...item}));
    return [...map.values()];
  };
  return {
    weeks:[...weeksById.values()].sort((a,b)=>a.week-b.week),
    notes:mergeById(cloud.notes,local.notes), projects:mergeById(cloud.projects,local.projects),
    goal:local.goal||cloud.goal||"4 hours",
    review:{wins:local.review.wins||cloud.review.wins||"",blockers:local.review.blockers||cloud.review.blockers||"",next:local.review.next||cloud.review.next||""},
    dsaDone:[...new Set([...cloud.dsaDone,...local.dsaDone])],
  };
};
export default function App() {
  const [page,setPage]=useState("overview");
  const [activeRoadmap,setActiveRoadmap]=useState<"senior"|"ai">(()=>load("devlearn-active-roadmap","senior"));
  const [mobileMoreOpen,setMobileMoreOpen]=useState(false);
  const [weeks,setWeeks]=useState<Week[]>(()=>loadWeeks("devlearn-weeks-senior", initialWeeks));
  const [notes,setNotes]=useState<Note[]>(()=>load("devlearn-notes",starterNotes));
  const [projects,setProjects]=useState<Project[]>(()=>loadProjects());
  const [activeWeek,setActiveWeek]=useState(1);
  const [search,setSearch]=useState("");
  const [modal,setModal]=useState<"note"|"project"|null>(null);
  const [noteTitle,setNoteTitle]=useState(""); const [noteBody,setNoteBody]=useState(""); const [noteCategory,setNoteCategory]=useState("AI Engineering");
  const [projectName,setProjectName]=useState(""); const [projectDescription,setProjectDescription]=useState(""); const [projectStack,setProjectStack]=useState("");
  const [goal,setGoal]=useState(()=>load("devlearn-goal","4 hours"));
  const [review,setReview]=useState(()=>load("devlearn-review",{wins:"",blockers:"",next:""}));
  const [toast,setToast]=useState("");
  const [dsaDone,setDsaDone]=useState<string[]>(()=>load("devlearn-dsa-done",[]));
  const [session,setSession]=useState<Session|null>(null);
  const [authLoading,setAuthLoading]=useState(true);
  const [syncStatus,setSyncStatus]=useState<"local"|"syncing"|"synced"|"offline"|"error">("local");
  const [syncMessage,setSyncMessage]=useState("");
  const cloudReadyRef=useRef(false);
  const syncBusyRef=useRef(false);
  const syncTimerRef=useRef<number|undefined>(undefined);
  const applyProgress=(data:ProgressSnapshot)=>{
    const tracks=data.roadmaps??{senior:data.weeks,ai:originalWeeks}; setWeeks(tracks[activeRoadmap]); localStorage.setItem("devlearn-weeks-senior",JSON.stringify(tracks.senior)); localStorage.setItem("devlearn-weeks-ai",JSON.stringify(tracks.ai));setNotes(data.notes);setProjects(data.projects);setGoal(data.goal);setReview(data.review);setDsaDone(data.dsaDone);
    localStorage.setItem("devlearn-weeks",JSON.stringify(data.weeks));
    localStorage.setItem("devlearn-notes",JSON.stringify(data.notes));
    localStorage.setItem("devlearn-projects",JSON.stringify(data.projects));
    localStorage.setItem("devlearn-goal",JSON.stringify(data.goal));
    localStorage.setItem("devlearn-review",JSON.stringify(data.review));
    localStorage.setItem("devlearn-dsa-done",JSON.stringify(data.dsaDone));
  };
  useEffect(()=>{
    let active=true;
    supabase.auth.getSession().then(({data})=>{if(active){setSession(data.session);setAuthLoading(false);}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);setAuthLoading(false);});
    return ()=>{active=false;subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    const userId=session?.user.id;
    if(!userId){cloudReadyRef.current=false;setSyncStatus("local");setSyncMessage("");return;}
    let cancelled=false;cloudReadyRef.current=false;setSyncStatus("syncing");setSyncMessage("Loading cloud progress…");
    (async()=>{
      const local=readProgress();
      const {data,error}=await supabase.from("user_progress").select("data").eq("user_id",userId).maybeSingle();
      if(cancelled)return;
      if(error){setSyncStatus("error");setSyncMessage(error.message);return;}
      const remote=data?.data as ProgressSnapshot|undefined;
      const merged=remote?mergeProgress(local,remote):local;
      applyProgress(merged);
      const {error:saveError}=await supabase.from("user_progress").upsert({user_id:userId,data:merged,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      if(cancelled)return;
      if(saveError){setSyncStatus("error");setSyncMessage(saveError.message);return;}
      cloudReadyRef.current=true;setSyncStatus(navigator.onLine?"synced":"offline");
      setSyncMessage(remote?"Cloud and this device were safely merged.":"This device's progress was backed up to your cloud account.");
    })().catch((e)=>{if(!cancelled){setSyncStatus("error");setSyncMessage(e instanceof Error?e.message:"Cloud sync failed.");}});
    return ()=>{cancelled=true;};
  },[session?.user.id]);
  useEffect(()=>{
    const userId=session?.user.id;
    if(!userId||!cloudReadyRef.current)return;
    window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current=window.setTimeout(async()=>{
      if(syncBusyRef.current)return;
      syncBusyRef.current=true;setSyncStatus("syncing");
      const snapshot:ProgressSnapshot={weeks,roadmaps:{senior:load("devlearn-weeks-senior",initialWeeks),ai:load("devlearn-weeks-ai",originalWeeks)},notes,projects,goal,review,dsaDone};
      const {error}=await supabase.from("user_progress").upsert({user_id:userId,data:snapshot,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      syncBusyRef.current=false;
      if(error){setSyncStatus(navigator.onLine?"error":"offline");setSyncMessage(error.message);}
      else{setSyncStatus(navigator.onLine?"synced":"offline");setSyncMessage("All changes saved to your account.");}
    },900);
    return ()=>window.clearTimeout(syncTimerRef.current);
  },[weeks,notes,projects,goal,review,dsaDone,session?.user.id]);
  useEffect(()=>{
    const refresh=async()=>{
      const userId=session?.user.id;
      if(!userId||!cloudReadyRef.current||syncBusyRef.current||!navigator.onLine)return;
      syncBusyRef.current=true;
      const {data,error}=await supabase.from("user_progress").select("data").eq("user_id",userId).maybeSingle();
      if(!error&&data?.data){
        const merged=mergeProgress({weeks,notes,projects,goal,review,dsaDone},data.data as ProgressSnapshot);
        applyProgress(merged);
        await supabase.from("user_progress").upsert({user_id:userId,data:merged,updated_at:new Date().toISOString()},{onConflict:"user_id"});
      }
      syncBusyRef.current=false;
      if(error){setSyncStatus("error");setSyncMessage(error.message);}
    };
    window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);
    const online=()=>{setSyncStatus("syncing");refresh();};const offline=()=>setSyncStatus("offline");
    window.addEventListener("online",online);window.addEventListener("offline",offline);
    return ()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("online",online);window.removeEventListener("offline",offline);};
  },[session?.user.id,weeks,notes,projects,goal,review,dsaDone]);
  useEffect(()=>{localStorage.setItem(activeRoadmap==="senior"?"devlearn-weeks-senior":"devlearn-weeks-ai",JSON.stringify(weeks));},[weeks,activeRoadmap]);
  useEffect(()=>{localStorage.setItem("devlearn-active-roadmap",JSON.stringify(activeRoadmap));},[activeRoadmap]);
  useEffect(()=>{localStorage.setItem("devlearn-notes",JSON.stringify(notes));},[notes]);
  useEffect(()=>{localStorage.setItem("devlearn-projects",JSON.stringify(projects));},[projects]);
  useEffect(()=>{localStorage.setItem("devlearn-goal",JSON.stringify(goal));},[goal]);
  useEffect(()=>{localStorage.setItem("devlearn-review",JSON.stringify(review));},[review]);
  useEffect(()=>{localStorage.setItem("devlearn-dsa-done",JSON.stringify(dsaDone));},[dsaDone]);
  useEffect(()=>{setProjects(prev=>{const ids=new Set(prev.map(p=>p.id));return [...prev,...starterProjects.filter(p=>!ids.has(p.id))];});},[]);
  const allTasks=weeks.flatMap(w=>w.tasks); const completed=allTasks.filter(t=>t.done).length; const progress=Math.round(completed/allTasks.length*100);
  const current=weeks.find(w=>w.week===activeWeek)!;
  const filteredNotes=notes.filter(n=>(n.title+" "+n.body+" "+n.category).toLowerCase().includes(search.toLowerCase()));
  const weekProgress=(w:Week)=>Math.round(w.tasks.filter(t=>t.done).length/w.tasks.length*100);
  const toggleTask=(weekNo:number,taskId:string)=>setWeeks(prev=>prev.map(w=>w.week===weekNo?{...w,tasks:w.tasks.map(t=>t.id===taskId?{...t,done:!t.done}:t)}:w));
  const switchRoadmap=(track:"senior"|"ai")=>{if(track===activeRoadmap)return;setActiveRoadmap(track);setWeeks(track==="senior"?loadWeeks("devlearn-weeks-senior",initialWeeks):loadOriginalWeeks());setActiveWeek(1);};
  const exportData=()=>{const data={activeRoadmap,roadmaps:{senior:load("devlearn-weeks-senior",initialWeeks),ai:load("devlearn-weeks-ai",originalWeeks)},weeks,notes,projects,goal,review,dsaDone,exportedAt:new Date().toISOString()};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="devlearn-backup.json";a.click();URL.revokeObjectURL(url);};
  const notify=(msg:string)=>{setToast(msg);window.setTimeout(()=>setToast(""),2400);};
  const signInWithGoogle=async()=>{
    const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+import.meta.env.BASE_URL}});
    if(error)notify("Google sign-in failed: "+error.message);
  };
  const signOut=async()=>{
    const {error}=await supabase.auth.signOut();
    if(error)notify("Sign-out failed: "+error.message);
    else notify("Signed out. Your local copy is still available.");
  };
  const addNote=()=>{if(!noteTitle.trim())return;setNotes(p=>[{id:crypto.randomUUID(),title:noteTitle.trim(),body:noteBody.trim(),category:noteCategory,date:new Date().toLocaleDateString()},...p]);setNoteTitle("");setNoteBody("");setModal(null);notify("Knowledge note saved");};
  const addProject=()=>{if(!projectName.trim())return;setProjects(p=>[...p,{id:crypto.randomUUID(),name:projectName.trim(),description:projectDescription.trim(),stack:projectStack.trim(),status:"Planned"}]);setProjectName("");setProjectDescription("");setProjectStack("");setModal(null);notify("Project added");};
  const setProjectStatus=(id:string,status:string)=>setProjects(p=>p.map(x=>x.id===id?{...x,status}:x));
  const pageTitle=nav.find(n=>n.id===page)?.label??"Overview";
  const goToPage=(next:string)=>{setPage(next);setMobileMoreOpen(false);};
  const primaryMobileNav=[{id:"overview",label:"Home",icon:Home},{id:"roadmap",label:"Roadmap",icon:GraduationCap},{id:"knowledge",label:"Notes",icon:BookOpen},{id:"projects",label:"Projects",icon:FolderKanban}];
  const secondaryMobileNav=nav.filter(n=>!primaryMobileNav.some(p=>p.id===n.id));
  const nextTasks=weeks.flatMap(w=>w.tasks.filter(t=>!t.done).map(t=>({...t,week:w.week}))).slice(0,4);
  const weekLabel=(n:number)=>n<=4?"Backend engineering depth":n<=8?"System design & architecture":n<=12?"AI engineering fundamentals":n<=16?"Advanced AI & agents":n<=20?"Production engineering":"Senior Engineer capstone";
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><BrainCircuit size={21}/></div><div><strong>DevLearn</strong><small>YOUR LEARNING OS</small></div></div>
      <div className="profile"><div className="avatar">G</div><div><b>Gaurav</b><span>Senior Software Engineer · AI track</span></div><ChevronDown size={15}/></div>
      <div className="nav-label">WORKSPACE</div><nav>{nav.map(n=><button key={n.id} className={page===n.id?"nav-item active":"nav-item"} onClick={()=>setPage(n.id)}><n.icon size={17}/><span>{n.label}</span>{n.id==="roadmap"&&<em>24w</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="goal-card"><div className="goal-icon"><Target size={17}/></div><b>Weekly learning goal</b><strong>{goal}</strong><span>Small consistent steps add up.</span></div><a className="github-link" href="https://github.com/gaurav7118/devlearn" target="_blank" rel="noreferrer"><Github size={16}/> GitHub repository <ExternalLink size={13}/></a></div>
    </aside>
    <main className="main"><header className="topbar"><div className="crumb">{page!=="overview"&&<button className="back-to-home" onClick={()=>goToPage("overview")} aria-label="Back to overview"><ChevronLeft size={17}/><span>Back</span></button>}<span className="crumb-context">Workspace <i>/</i> {pageTitle}</span></div><div className="top-actions"><div className="week-pill"><span className="live-dot"/> 6-month learning plan</div><span className={"sync-pill "+syncStatus} title={syncMessage}><Cloud size={14}/>{syncStatus==="local"?"Local only":syncStatus==="syncing"?"Syncing…":syncStatus==="synced"?"Synced":syncStatus==="offline"?"Offline":"Sync issue"}</span>{authLoading?null:session?<button className="auth-action" onClick={signOut} title={session.user.email||"Sign out"}><LogOut size={15}/><span>Sign out</span></button>:<button className="auth-action" onClick={signInWithGoogle}><Cloud size={15}/><span>Sign in to sync</span></button>}<button className="icon-btn" title="Export backup" onClick={exportData}><Download size={17}/></button><div className="avatar small">G</div></div></header>
      <div className="content">
      {page==="overview"&&<><div className="welcome-row"><div><div className="eyebrow">MONDAY MINDSET <span>✦</span></div><h1>Build your next level.</h1><p>Your path from senior full-stack engineer to AI engineering specialist.</p></div><div className="date-chip"><CalendarDays size={16}/> 24-week roadmap</div></div>
        <section className="hero-card"><div className="hero-copy"><div className="hero-tag"><span/> YOUR LEARNING JOURNEY</div><h2>Make AI your<br/><span>engineering edge.</span></h2><p>Turn 7 years of software experience into practical AI engineering depth — one focused week at a time.</p><button className="primary-btn" onClick={()=>setPage("roadmap")}>Continue learning <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orb-core"><BrainCircuit size={42}/></div><div className="float-chip chip-a"><Code2 size={14}/> Code</div><div className="float-chip chip-b"><Activity size={14}/> Build</div><div className="float-chip chip-c"><Lightbulb size={14}/> Learn</div></div></section>
        <div className="stats-grid"><Stat icon={<Gauge/>} label="Overall progress" value={progress+"%"} sub={completed+" of "+allTasks.length+" tasks done"} color="purple"/><Stat icon={<ListChecks/>} label="Tasks completed" value={String(completed)} sub="Across 24 learning weeks" color="blue"/><Stat icon={<FolderKanban/>} label="Active projects" value={String(projects.filter(p=>p.status!=="Completed").length)} sub="Build proof of your skills" color="orange"/><Stat icon={<Trophy/>} label="Learning streak" value="—" sub="Track consistency in reviews" color="green"/></div>
        <div className="section-grid"><section className="panel roadmap-panel"><div className="panel-head"><div><h3>Your roadmap</h3><p>Six months · 24 focused weeks</p></div><button className="text-btn" onClick={()=>setPage("roadmap")}>View all <ArrowUpRight size={14}/></button></div><div className="overall-line"><div className="progress-track"><span style={{width:progress+"%"}}/></div><b>{progress}%</b></div><div className="phase-list">{[1,2,3,4,5,6].map((phase,i)=>{const start=i*4+1;const group=weeks.slice(i*4,i*4+4);const done=group.flatMap(w=>w.tasks).filter(t=>t.done).length;const total=group.flatMap(w=>w.tasks).length;return <button className="phase-row" key={phase} onClick={()=>{setActiveWeek(start);setPage("roadmap")}}><div className="phase-number">{done===total?<Check size={15}/>:String(phase).padStart(2,"0")}</div><div className="phase-info"><b>{weekLabel(start)}</b><span>Weeks {start}–{start+3}</span></div><div className="phase-meter"><div className="progress-track"><span style={{width:(total?done/total*100:0)+"%"}}/></div><small>{done}/{total}</small></div></button>})}</div></section>
        <section className="panel next-panel"><div className="panel-head"><div><h3>Up next</h3><p>Your next unfinished tasks</p></div><span className="tiny-icon"><ArrowUpRight size={15}/></span></div>{nextTasks.length?nextTasks.map(t=><button className="next-task" key={t.id} onClick={()=>{setActiveWeek(t.week);setPage("roadmap")}}><span className="empty-check"/><span><b>{t.title}</b><small>Week {t.week}</small></span><ArrowUpRight size={14}/></button>):<p className="muted">All roadmap tasks complete. Amazing work!</p>}<div className="focus-box"><Lightbulb size={17}/><div><b>Remember</b><span>Three to five focused hours every week beats a perfect plan you never start.</span></div></div></section></div>
      </>}
      {page==="roadmap"&&<><PageIntro eyebrow="THE LEARNING PATH" title={activeRoadmap==="senior"?"Senior Engineer + AI roadmap":"Original AI Engineering roadmap"} subtitle={activeRoadmap==="senior"?"Backend depth → system design → AI fundamentals → agents → production engineering → senior-level capstone.":"Python foundations → LLMs → prompting → tools → embeddings → RAG → evaluation → production AI systems."}/><div className="panel" style={{padding:14,marginBottom:16}}><div className="panel-head"><div><h3 style={{margin:0}}>Learning tracks</h3><p>Each roadmap has its own completion history and progress.</p></div></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button className={activeRoadmap==="senior"?"primary-btn":"secondary-btn"} onClick={()=>switchRoadmap("senior")}>Senior Software Engineer + AI</button><button className={activeRoadmap==="ai"?"primary-btn":"secondary-btn"} onClick={()=>switchRoadmap("ai")}>Original AI Engineering</button></div></div><div className="roadmap-layout"><div className="week-list">{weeks.map(w=><button key={w.week} onClick={()=>setActiveWeek(w.week)} className={activeWeek===w.week?"week-card selected":"week-card"}><div className="week-num">W{String(w.week).padStart(2,"0")}</div><div className="week-meta"><b>{w.title}</b><small>{weekLabel(w.week)}</small><div className="progress-track"><span style={{width:weekProgress(w)+"%"}}/></div></div><div className="week-percent">{weekProgress(w)}%</div></button>)}</div><section className="panel week-detail"><div className="detail-top"><div className="eyebrow">WEEK {String(current.week).padStart(2,"0")} / 24</div><span className="status-tag">{weekProgress(current)===100?"Completed":"In progress"}</span></div><h2>{current.title}</h2><p>{current.focus}</p><div className="detail-progress"><div className="progress-track"><span style={{width:weekProgress(current)+"%"}}/></div><b>{weekProgress(current)}%</b></div><h4>Weekly deliverables</h4><div className="task-list">{current.tasks.map(t=><label className={t.done?"task-row done":"task-row"} key={t.id}><input type="checkbox" checked={t.done} onChange={()=>toggleTask(current.week,t.id)}/><span className="custom-check"><Check size={13}/></span><span>{t.title}</span></label>)}</div><div className="week-nav"><button className="secondary-btn" disabled={activeWeek===1} onClick={()=>setActiveWeek(n=>n-1)}>Previous week</button><button className="primary-btn" disabled={activeWeek===24} onClick={()=>setActiveWeek(n=>n+1)}>Next week <ArrowUpRight size={15}/></button></div>
          {(() => { const detail=(activeRoadmap==="senior"?weeklyDetails:originalWeeklyDetails).find(x=>x.week===current.week); if(!detail)return null; return <div style={{display:"grid",gap:16,marginTop:22}}>
            <section className="panel" style={{padding:18}}>
              <h3 style={{marginTop:0}}>Your weekly plan · {activeRoadmap==="senior"?"3–5":"5"} hours</h3>
              <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:12}}><span className="category-tag">Learn · {detail.hours.learn}h</span><span className="category-tag">Build · {detail.hours.build}h</span><span className="category-tag">Review · {detail.hours.review}h</span></div>
              <b>Tools to use</b><p>{detail.tools.join(" · ")}</p>
              <b>Hands-on coding assignment</b><p>{detail.assignment}</p>
              <b>Definition of done</b><ul>{detail.acceptance.map((x,i)=><li key={i}>{x}</li>)}</ul>
              <b>Expected deliverable</b><p>{detail.deliverable}</p>
            </section>
            {(() => { const guide=activeRoadmap==="senior"?weeklyStudyGuide.find(x=>x.week===current.week):null; if(!guide)return null; return <section className="panel" style={{padding:18}}>
              <div className="panel-head"><div><span className="eyebrow">CURATED STUDY GUIDE</span><h3 style={{marginTop:5}}>What to study this week</h3><p>{guide.objective}</p></div><span className="category-tag">{guide.estimatedTime}</span></div>
              <b>Recommended order</b><ol style={{paddingLeft:20,lineHeight:1.7,marginTop:8}}>{guide.watchOrder.map((x,i)=><li key={i}>{x}</li>)}</ol>
              <div style={{display:"grid",gap:10,marginTop:12}}>{guide.links.map((link,i)=><a key={i} href={link.url} target="_blank" rel="noreferrer" className="resource-card" style={{padding:12}}><div className="resource-content"><div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}><span className="category-tag">{link.kind}</span><small>{link.duration}</small></div><h3>{link.title}</h3><p>{link.note}</p></div><ExternalLink size={15}/></a>)}</div>
              <div className="focus-box" style={{marginTop:14}}><Check size={17}/><div><b>Evidence to produce</b><span>{guide.proof}</span></div></div>
            </section>; })()}
            <section className="panel" style={{padding:18}}>
              <h3 style={{marginTop:0}}>Videos, playlists and documentation</h3>
              <div style={{display:"grid",gap:10}}>{(activeRoadmap==="senior"?detail.resources:detail.resources).map((r,i)=><a key={i} href={r.url} target="_blank" rel="noreferrer" className="resource-card" style={{padding:12}}><div className="resource-content"><span className="category-tag">{r.kind}</span><h3>{r.title}</h3><p>{r.note}</p></div><ExternalLink size={15}/></a>)}</div>
            </section>
            <section className="panel" style={{padding:18}}>
              <h3 style={{marginTop:0}}>Interview practice for this week</h3>
              {detail.interview.map((q,i)=><details className="question-card" key={i}><summary><span className="q-number">{String(i+1).padStart(2,"0")}</span><span><b>{q}</b><small>Try answering in 2–3 minutes, then connect it to your implementation.</small></span><ChevronDown size={17}/></summary><div className="answer-hint"><p>Use a concrete example, explain trade-offs, failure modes and how you would test the behavior.</p></div></details>)}
            </section>
          </div>; })()}</section></div></>}
      {page==="knowledge"&&<><PageIntro eyebrow="YOUR SECOND BRAIN" title="Knowledge base" subtitle="Capture concepts, patterns, decisions and lessons as you learn." action={<button className="primary-btn" onClick={()=>setModal("note")}><Plus size={16}/> Add note</button>}/><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search notes, concepts or categories..."/></div><div className="note-grid">{filteredNotes.map(n=><article className="note-card" key={n.id}><div className="note-top"><span className="category-tag">{n.category}</span><button className="icon-btn subtle" onClick={()=>setNotes(p=>p.filter(x=>x.id!==n.id))} title="Delete note"><Trash2 size={15}/></button></div><h3>{n.title}</h3><p>{n.body}</p><small>{n.date}</small></article>)}{filteredNotes.length===0&&<div className="empty-state">No notes found. Add your first learning note.</div>}</div></>}
      {page==="projects"&&<><PageIntro eyebrow="LEARN BY SHIPPING" title="Build your portfolio" subtitle="Turn concepts into demonstrable engineering work." action={<button className="primary-btn" onClick={()=>setModal("project")}><Plus size={16}/> Add project</button>}/><div className="project-grid">{projects.map(p=><article className="project-card" key={p.id}><div className="project-icon"><Code2 size={21}/></div><div className="project-heading"><h3>{p.name}</h3><button className="icon-btn subtle" onClick={()=>setProjects(xs=>xs.filter(x=>x.id!==p.id))}><Trash2 size={15}/></button></div><p>{p.description}</p><div className="stack-line">{p.stack}</div><div className="project-footer"><select value={p.status} onChange={e=>setProjectStatus(p.id,e.target.value)}><option>Planned</option><option>In progress</option><option>Completed</option></select><span className="project-status-dot"/></div></article>)}</div><section className="panel" style={{padding:20,marginTop:22}}><h3>Flagship repository architecture</h3><p>Use this as the target monorepo structure for the Enterprise AI Knowledge Assistant.</p><pre style={{whiteSpace:"pre-wrap",fontSize:13,lineHeight:1.7,background:"var(--surface-2, #111827)",padding:14,borderRadius:10}}>{flagshipArchitecture.map(x=>"├── "+x).join("\n")}</pre><p><b>Required engineering artefacts:</b> architecture diagram, ADRs, API contracts, database schema, evaluation dataset, security tests, performance report, CI/CD and deployment runbook.</p></section></>}
      {page==="resources"&&<><PageIntro eyebrow="CURATED LEARNING" title="Resources & references" subtitle="A focused library of official docs and high-signal learning material."/><div className="resource-grid">{resourceLibrary.map((r,i)=><a className="resource-card" href={r.url} target="_blank" rel="noreferrer" key={i}><div className="resource-icon"><BookOpen size={19}/></div><div className="resource-content"><span className="category-tag">{r.kind}</span><h3>{r.title}</h3><p>{r.note}</p></div><ExternalLink size={15}/></a>)}</div><div className="info-banner"><CircleHelp size={18}/><span>Start with official documentation and build something small after each topic. Add your own links as you discover useful material.</span></div></>}
      {page==="interview"&&<><PageIntro eyebrow="CAREER READINESS" title="Interview preparation" subtitle="Practice explaining concepts, architecture choices and trade-offs with clarity."/><div className="interview-banner"><div className="interview-icon"><BrainCircuit size={25}/></div><div><h3>Think like a senior AI engineer.</h3><p>Don't just memorize definitions. Explain decisions, failure modes, trade-offs and how you would measure success.</p></div></div><div className="question-list">{interviewQuestions.map((q,i)=><details className="question-card" key={i}><summary><span className="q-number">{String(i+1).padStart(2,"0")}</span><span><b>{q.category}</b><small>{q.question}</small></span><ChevronDown size={17}/></summary><div className="answer-hint"><b>What a strong answer should cover</b><p>{q.strongAnswer}</p></div></details>)}</div>
        <section className="panel" style={{padding:20,marginTop:22}}>
          <div className="panel-head"><div><h3>DSA practice — 70 problems</h3><p>One or two problems per week; revise patterns before interviews.</p></div><b>{dsaDone.length}/{dsaProblems.length}</b></div>
          <div className="progress-track"><span style={{width:(dsaDone.length/dsaProblems.length*100)+"%"}}/></div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",gap:8,marginTop:16}}>
            {dsaProblems.map((p,i)=><label key={p} className="task-row" style={{display:"flex",alignItems:"center",gap:9}}><input type="checkbox" checked={dsaDone.includes(p)} onChange={e=>setDsaDone(old=>e.target.checked?[...old,p]:old.filter(x=>x!==p))}/><span>{String(i+1).padStart(2,"0")}. {p}</span></label>)}
          </div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:14}}><a className="secondary-btn" href="https://neetcode.io/roadmap" target="_blank" rel="noreferrer">NeetCode roadmap <ExternalLink size={14}/></a><a className="secondary-btn" href="https://leetcode.com/" target="_blank" rel="noreferrer">LeetCode <ExternalLink size={14}/></a></div>
        </section></>}
      {page==="review"&&<><PageIntro eyebrow="REFLECT & IMPROVE" title="Weekly review" subtitle="A five-minute review turns activity into deliberate progress."/><div className="review-layout"><section className="panel review-form"><div className="review-field"><label>What did you accomplish this week?</label><textarea value={review.wins} onChange={e=>setReview({...review,wins:e.target.value})} placeholder="Topics learned, tasks completed, things shipped..."/></div><div className="review-field"><label>What blocked or slowed you down?</label><textarea value={review.blockers} onChange={e=>setReview({...review,blockers:e.target.value})} placeholder="Confusing concepts, time constraints, technical blockers..."/></div><div className="review-field"><label>What is your one priority for next week?</label><textarea value={review.next} onChange={e=>setReview({...review,next:e.target.value})} placeholder="Be specific and realistic..."/></div><button className="primary-btn" onClick={()=>notify("Weekly review saved automatically")}>Save weekly review <Check size={15}/></button></section><aside className="panel review-side"><div className="review-icon"><CalendarDays size={20}/></div><h3>Your weekly commitment</h3><p>Protect 3–5 hours for deliberate learning. The four-hour baseline is split across five short sessions.</p><div className="goal-setting"><label>Weekly time goal</label><select value={goal} onChange={e=>setGoal(e.target.value)}>{["3 hours","4 hours","5 hours","6 hours","7 hours","8 hours"].map(x=><option key={x}>{x}</option>)}</select></div><div className="time-split"><span>Four-hour weekly schedule</span><b>Mon · 45m videos</b><b>Wed · 45m docs and notes</b><b>Fri · 60m coding</b><b>Sat · 60m project work</b><b>Sun · 30m review</b></div></aside></div></>}
      {page==="settings"&&<><PageIntro eyebrow="PREFERENCES & DATA" title="Settings" subtitle="Manage your account, cloud sync and local backup."/><div className="settings-grid"><section className="panel settings-card"><div className="settings-symbol"><Target size={20}/></div><h3>Learning profile</h3><p>Senior Software Engineer → AI Engineering</p><div className="setting-row"><span>Experience</span><b>7 years</b></div><div className="setting-row"><span>Current stack</span><b>React · Node · TypeScript</b></div><div className="setting-row"><span>Python level</span><b>Basic</b></div><div className="setting-row"><span>Target</span><b>Product-based companies</b></div></section><section className="panel settings-card"><div className="settings-symbol"><Cloud size={20}/></div><h3>Cloud sync</h3><p>{session ? "Signed in as "+(session.user.email||"your Google account") : "Sign in with Google to sync progress across your laptop and iPhone."}</p>{session?<><div className={"sync-detail "+syncStatus}>{syncStatus==="synced"?"Your progress is backed up in the cloud.":syncStatus==="syncing"?"Sync in progress…":syncStatus==="offline"?"Offline — changes remain saved on this device.":syncStatus==="error"?"Sync needs attention.":"Using local storage."}</div><button className="secondary-btn" onClick={signOut}><LogOut size={15}/> Sign out</button></>:<button className="primary-btn" onClick={signInWithGoogle}><Cloud size={16}/> Sign in with Google</button>}<div className="setting-note">{syncMessage||"Your browser keeps a local copy. Cloud sync adds a private backup tied to your account."}</div></section><section className="panel settings-card"><div className="settings-symbol"><Download size={20}/></div><h3>Data & backup</h3><p>Export all your progress, notes, projects and review as a JSON file.</p><button className="primary-btn" onClick={exportData}><Download size={16}/> Export backup</button><div className="setting-note">Keep an occasional JSON backup as an extra safety net.</div></section></div></>}
      </div><footer className="footer"><span>DEVLEARN <i>·</i> BUILT FOR CONSISTENT GROWTH</span><span>React · TypeScript · Local-first</span></footer>
    </main>
    <nav className="mobile-bottom-nav" aria-label="Main navigation">
      {primaryMobileNav.map(item=><button key={item.id} className={page===item.id?"mobile-nav-item active":"mobile-nav-item"} onClick={()=>goToPage(item.id)} aria-current={page===item.id?"page":undefined}><item.icon/><span>{item.label}</span></button>)}
      <button className={mobileMoreOpen?"mobile-nav-item active":"mobile-nav-item"} onClick={()=>setMobileMoreOpen(v=>!v)} aria-expanded={mobileMoreOpen}><Menu/><span>More</span></button>
    </nav>
    {mobileMoreOpen&&<><button className="mobile-more-backdrop" aria-label="Close navigation menu" onClick={()=>setMobileMoreOpen(false)}/><section className="mobile-more-sheet"><div className="mobile-more-heading"><b>More sections</b><button className="icon-btn" onClick={()=>setMobileMoreOpen(false)} aria-label="Close"><X size={16}/></button></div>{secondaryMobileNav.map(item=><button key={item.id} className="mobile-more-link" onClick={()=>goToPage(item.id)}><item.icon size={18}/><span>{item.label}</span>{page===item.id&&<Check size={15}/>}</button>)}</section></>}
    {toast&&<div className="toast"><Check size={16}/>{toast}</div>}
    {modal&&<div className="modal-backdrop" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>{modal==="note"?"Add knowledge note":"Add a project"}</h3><button className="icon-btn" onClick={()=>setModal(null)}><X size={17}/></button></div>{modal==="note"?<><label>Title</label><input value={noteTitle} onChange={e=>setNoteTitle(e.target.value)} placeholder="e.g. Vector search trade-offs"/><label>Category</label><select value={noteCategory} onChange={e=>setNoteCategory(e.target.value)}><option>AI Engineering</option><option>Python</option><option>Engineering</option><option>AI Safety</option><option>System Design</option><option>Interview Prep</option></select><label>Your notes</label><textarea value={noteBody} onChange={e=>setNoteBody(e.target.value)} placeholder="Capture the concept, example, trade-offs and questions..."/><button className="primary-btn full-btn" onClick={addNote}>Save note</button></>:<><label>Project name</label><input value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="e.g. AI support copilot"/><label>Description</label><textarea value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} placeholder="What problem does it solve?"/><label>Tech stack</label><input value={projectStack} onChange={e=>setProjectStack(e.target.value)} placeholder="React · Node · Python"/><button className="primary-btn full-btn" onClick={addProject}>Add project</button></>}</div></div>}
  </div>;
}
function Stat({icon,label,value,sub,color}:{icon:React.ReactNode;label:string;value:string;sub:string;color:string}){return <div className="stat-card"><div className={"stat-icon "+color}>{icon}</div><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>}
function PageIntro({eyebrow,title,subtitle,action}:{eyebrow:string;title:string;subtitle:string;action?:React.ReactNode}){return <div className="page-intro"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>}
