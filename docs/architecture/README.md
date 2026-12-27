# DevLearner architecture

DevLearner is a static React + TypeScript + Vite app: a personal
roadmap engine for developers. No LLM generates paths — a
deterministic engine (`src/lib/pathEngine.ts`) builds routes from a
curated skill graph (`src/data/skillGraph.ts`) and onboarding answers
(experience, stack, goal, timeline, weekly hours, study days, skill
ratings).

- Local-first: profile, path and completions live in localStorage;
  full use without an account, JSON backup export/import.
- Optional sync: Supabase (Google/GitHub/email auth, Postgres + RLS)
  mirrors core state and legacy progress; local plans claim into the
  first sign-in, account switches prompt instead of merging silently.
- Guest bundle stays lean: Supabase and Sentry load lazily, legacy
  curriculum detail data is out of the landing chunk, fonts are
  self-hosted (Fontsource).
- Analytics/errors: Plausible (aggregate + anonymous funnel events),
  Sentry error monitoring with URL/token scrubbing.
- Hosting: GitHub Pages (devlearner.co.in), Amplify staging/previews.
