# DevLearner

**Your route, not everyone's roadmap.**

A route that knows where you're starting from — ready in seconds, re-plans when life happens.

DevLearner is a personal roadmap engine for developers. Instead of handing everyone the same static roadmap, it builds a route around where you're starting from — your experience, stack, goal, timeline, and weekly time — using free resources only and honest time estimates.

**Live app:** [devlearner.co.in](https://devlearner.co.in)

> Status: actively developed, pre-launch. The v1 wedge is AI engineering (AI Engineer + GenAI at work); the engine is domain-agnostic so more role packs can be added as data, not rewrites.

## What it does

- **6-question onboarding** — goal, experience, current role/stack, skill ratings, timeline + weekly hours + study days, and an explicit job-ready-core vs deep-understanding choice. Questions adapt: students aren't asked about "your stack today", and a React-only developer isn't asked to rate Python/APIs/databases/cloud. Plan first, sign-in only to save/sync.
- **Landing difference demo + sample route** — a 30-second generic-roadmap vs your-route comparison on the landing page (numbers from the real engine's example route, including a missed-week re-plan toggle), an example route to inspect before answering anything, and a short guided first session once your own route is ready. The same promise lives on the [About page](https://devlearner.co.in/about) for returning learners.
- **Prerendered SEO persona pages** — static, sitemap-listed routes including [AI Engineer roadmap for working developers](https://devlearner.co.in/ai-engineer-roadmap-for-working-developers) and [Frontend to AI Engineer roadmap (India)](https://devlearner.co.in/frontend-to-ai-engineer-roadmap-india), plus fresher, frontend→AI, GenAI-at-work, and interview-prep variants.
- **Deterministic path engine** — generates your route from a curated skill graph (72 skills, 7 proof projects) with prerequisites, hour estimates, and goal templates. No LLM in path generation: rules operate on skills, so the same answers always produce the same route, and skips/deferrals are explained. If your timeline doesn't fit, it says so honestly and shows the weekly hours that would.
- **Free resources only** — every skill offers pick-one options (video / docs / notes), never a checklist of everything. Resources are level-tagged (basics / core / deep) and ordered for you: freshers see basics first, experienced developers see core/deep first with basics as a refresher. Playback-speed tips included (e.g. "Watch at 1.5–2x" for a basics refresher, "1x, code along" for freshers). Every resource carries a label line — level, source type and name (e.g. "Video: freeCodeCamp"), published year, language when it isn't English, last-checked date when curation recorded one, why it was chosen, estimated hours, and "free" — derived from curated metadata, never invented. A freshness checker flags dead links and stale resources on fast-moving topics.
- **Phase micro-checks + I'm-stuck smaller step** — each phase offers 3 explain-it-back prompts drawn from its own skills, self-rated Got it / Shaky / Revisit with revisit resources for the shaky ones. Results stay on your device only, retakes are always allowed, and a check never blocks your route. Stuck on today's skill? "I'm stuck — smaller step" offers a 15-minute slice, a basics refresher, or a tiny-build variant; dismissing it returns to the unchanged plan.
- **Today dashboard** — one focused next step sized to your weekly hours, with the recommended resource and expandable alternatives. Thought for Today on top, weekly streak (forgiving — a quiet week doesn't break it early), no daily-streak guilt.
- **Prepare for AI interviews goal** — interview-specific onboarding (target role, company type, rounds, weakest areas, weeks to interview) builds a weighted revision sprint with descriptive per-topic prep briefs: example questions, answer frameworks, traps, and practice checklists. Resources and proof projects live inside the Roadmap per skill — there are no separate Resources/Projects/Interview pages to go stale.
- **Know-this skip** — already know a topic? Skip it: progress and finish date update instantly, it stays labelled "Known" (distinct from "Done"), and resources remain one tap away if you want to revisit.
- **Dynamic timeline + forgiving re-plan** — completing or skipping skills pulls your remaining time and finish date forward live, with an ahead/behind pace indicator. Fall behind and the remaining route re-dates itself around completed work — no overdue guilt.
- **Project briefs + validation** — each proof project has what to build, example ideas, a must-have checklist, stretch goals, and a definition of done. Completing one means ticking the checklist, adding evidence (GitHub/demo link), and self-validating.
- **Shareable proof card** — from your Roadmap or Today view, preview and share a route card built from your real progress (goal, weekly hours, % through, skills/projects shipped, streak when real) via the native share sheet, copy, or a downloaded image. It is rendered entirely on your device, carries no name or email, and nothing is uploaded — sharing is always your explicit tap.
- **Prerequisite awareness** — skills that build on unfinished prerequisites say so upfront ("Builds on Prompt design fundamentals"), with "Do that first" / "I know that too" options. A heads-up, never a hard block.
- **Calendar export + account control** — export your study sessions as a calendar `.ics` file, and delete your account yourself from Settings (export your backup first, then type DELETE to confirm).
- **Weekly email nudge (opt-in)** — signed-in users can confirm a calm Monday email with their next focus skill (Settings → Weekly nudge; one-click unsubscribe, no tracking). Sending runs live from the `weekly-email` Supabase Edge Function via Resend (Mondays 09:00 IST, first scheduled send 4 Jan 2027); setup SQL lives in `supabase/migrations/` and `supabase/weekly-email-cron.sql`.
- **Local-first** — full use without an account; your plan and progress live on your device, with JSON backup export/import (including roadmap profile and progress). Optional sign-in (Google, GitHub, or email magic link via Supabase) syncs progress via Supabase, and Phase 2c core sync mirrors your learner profile, generated path, and skill/project/interview progress across devices — local plans are claimed on first sign-in, and progress from two devices merges instead of overwriting. Core sync is live in production: the migration in `supabase/migrations/` has been run, Row Level Security is owner-only, and Google, GitHub, and email magic-link sign-in are verified on devlearner.co.in.

## How it works

```text
Onboarding answers
      │
      ▼
Learner profile ──► Path engine (deterministic rules)
                          │
              Curated skill graph (skills, prerequisites,
              hours, level-tagged free resources, projects)
                          │
                          ▼
        Personal route: weeks, phases, proof projects,
        skipped/deferred with reasons, honest finish date
```

- **Frontend:** React + TypeScript + Vite, mobile-first, dark/light themes, PWA assets.
- **Backend:** Supabase (Google/GitHub/email auth + Postgres with Row Level Security) for optional sync. The browser uses only the publishable key; never commit a service-role key.
- **Hosting:** production on GitHub Pages at [devlearner.co.in](https://devlearner.co.in) with clean URLs (Pages source must be **GitHub Actions**); AWS Amplify serves staging from the `develop` branch (per-PR previews are currently off). Cloudflare account is set up for future CDN/DNS evaluation; DNS has not moved.
- **Analytics & errors:** Plausible Analytics and Sentry error monitoring are live, with an email alert on high-priority issues and a Sentry uptime monitor on the production URL. Plausible events are anonymous funnel steps only — `onboarding_started`, `onboarding_completed`, `path_saved`, `first_skill_completed`, `signed_in` (provider name only), `returned_week2`, `micro_check_completed` (overall self-rating only), `stuck_used`, and `proof_card_shared` (share method only) — no names, emails, phase/skill names, or roadmap content (see the Privacy Policy for exactly what is collected).
- **Quality gates:** `main` is protected — PR + build check + CodeQL required. PRs into `develop` and `main` also run the Playwright + axe smoke suite (mobile + desktop projects) via `.github/workflows/e2e.yml`. The deploy workflow runs tests, dependency audit, and the production build before publishing.

## Getting started

Prerequisites: Node.js 24 (CI uses 24.22.1) and npm.

```bash
npm ci                  # install dependencies
npm run dev             # local dev server
npm test                # unit suite (engine, graph, storage, validation, freshness)
npm run build           # production build + prerendered landing/legal/sample pages
npm run test:e2e        # Playwright smoke + axe (needs: npm run test:e2e:install once)
npm run preview         # preview the production build
npm run check:freshness # check resource links/age (add -- --offline for metadata only)
```

## Project structure

```text
src/
  data/skillGraph.ts        # curated skill graph: skills, projects, goals, resources
  lib/pathEngine.ts         # deterministic route generation + re-planning
  lib/pathProgress.ts       # progress, Today focus, streak, dynamic timeline
  lib/pathPresentation.ts   # level-aware resource ordering, week grouping, speed tips
  lib/learnerPathStorage.ts # onboarding answers, profile/path, completions (local)
  lib/viewerState.ts        # guest / local / signed-in dashboard modes
  lib/supabase.ts           # Supabase client (optional sync)
  pages/MyPathPage.tsx      # onboarding, route reveal, Roadmap view
  components/               # dashboard (Today card), navigation, workspace shell
scripts/
  check-resource-freshness.mjs   # dead-link / staleness checker for resources
  resource-freshness.config.mjs  # volatility policy shared by checker + tests
tests/                      # node:test suites for engine, graph, storage, UI logic
.github/workflows/          # CI + GitHub Pages deploy + E2E (Playwright/axe)
```

Legacy curriculum data files remain under `src/data/` for preserved user progress, notes, and backups; the single Roadmap UI is driven by the skill graph. Fonts are self-hosted (Fontsource); Supabase and Sentry load lazily so the guest landing stays lean.

## Roadmap

- **Phase 1 — Skill graph + path engine** ✅
- **Phase 2a — Onboarding + generated path view** ✅
- **Phase 2b — Dashboard integration** (Today home, completion, skip, dynamic timeline) ✅
- **Phase 2c — Persistence** (Supabase sync for profile/path/progress, cross-device) ✅
- **Phase 2d — UI/UX hardening** (live phase progress, dynamic weekly target, collapsible sidebar, lazy-loaded pages, mobile polish) ✅
- **Audit hardening (Dec 2026)** — sample plan + guided first session, consistent pacing maths, account-switch safety, funnel analytics, accessibility/performance pass, account deletion, prerendered SEO pages, deep payload validation, Playwright/axe smoke suite ✅ — Batches 1–4b released to production 27 Dec 2026, with the E2E workflow and Sentry release tagging following the same night (PR #57)
- **Phase 3 — Retention & intelligence** (per-phase micro-checks and the I'm-stuck smaller step shipped Dec 2026; placement, recap quizzes, AI mentor, reminders still ahead)
- **Phase 4 — Launch** (public announcement planned; SEO persona routes, sitemap/Search Console, Plausible analytics and Sentry error tracking already live)
- **Phase 5 — Expansion** (more role packs, Android/iOS via Capacitor)

## Contributing & feedback

DevLearner is built in the open but is still pre-launch and moving fast. Feedback: [support@devlearner.co.in](mailto:support@devlearner.co.in). Issues and feedback are welcome — especially resource suggestions (free, current, genuinely good) and onboarding/route-quality reports. Resource additions must pass the freshness rules: fast-moving topics need recent material, and every video carries a published year + last-checked date.

## License

Proprietary — all rights reserved. See [LICENSE](LICENSE).
