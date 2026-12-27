# DevLearner project structure

```text
src/
  data/skillGraph.ts        curated skill graph (skills, projects, goals, resources)
  data/legacyWeeks.ts       legacy 24-week seed (saved-progress merge only)
  lib/pathEngine.ts         deterministic route generation + re-planning
  lib/pathProgress.ts       progress, Today focus, streak, dynamic timeline
  lib/pathPresentation.ts   resource ordering, week grouping, personalisation copy
  lib/learnerPathStorage.ts onboarding answers, profile/path, completions (local)
  lib/progressStorage.ts    legacy progress/notes/projects storage + backups
  lib/supabase.ts           lazy Supabase client (optional sync)
  lib/analytics.ts          Plausible funnel events (no personal data)
  pages/MyPathPage.tsx      onboarding, reveal, Roadmap view
  components/               dashboard, navigation, workspace shell, modals
scripts/                    test compiler, resource freshness checker
tests/                      node:test suites (engine, graph, storage, UI logic)
supabase/migrations/        SQL for learner_core_state (run in Supabase)
.github/workflows/          CI + GitHub Pages deploy
```

Hosting: GitHub Pages at devlearner.co.in (production), AWS Amplify
staging/PR previews. Backend: Supabase auth + Postgres with RLS for
optional sync; the app is fully usable local-only without an account.
