# DevLearn architecture

## Purpose

DevLearn is a static React + TypeScript + Vite learning workspace. The roadmap and reference content are version-controlled in the repository; the app itself does not call an LLM.

## Application structure

- `src/App.tsx` owns navigation, rendering, interaction and progress state.
- `src/data/learningPlan.ts` is the single structured source for the six-phase 24-week curriculum, creator/resource library, interview prompts, DSA list and capstone architecture.
- The mobile navigation keeps Home, Roadmap, Notes and Projects visible; secondary sections remain available under More.
- Curriculum detail is rendered from data rather than hard-coded into page JSX.

## Curriculum phases

1. Weeks 1–4: Backend engineering depth.
2. Weeks 5–8: System design and architecture.
3. Weeks 9–12: AI engineering fundamentals.
4. Weeks 13–16: Advanced AI engineering and agents.
5. Weeks 17–20: Production-grade engineering.
6. Weeks 21–24: Senior Engineer capstone.

The target study commitment is 3–5 hours/week, with a four-hour suggested schedule: 45m video learning, 45m documentation/notes, 60m coding, 60m project work and 30m review.

## Data persistence and migration

- Browser localStorage is the immediate local copy.
- When Google authentication is configured and a user signs in, progress is synced to that user's row in Supabase `public.user_progress`.
- Existing storage keys are retained: `devlearn-weeks`, `devlearn-notes`, `devlearn-projects`, `devlearn-goal`, `devlearn-review` and `devlearn-dsa-done`.
- Roadmap content refreshes from the version-controlled curriculum on load. Completion flags migrate by stable week/task IDs, so content can evolve without clearing completed tasks.
- Starter project descriptions/stacks refresh by stable project IDs while preserving each project's status; user-created projects and notes remain intact.
- JSON export provides a portable backup.

## Security boundaries

- DevLearn is a public static website. Never place model-provider API keys, Google OAuth client secrets or Supabase service-role keys in frontend code.
- Supabase browser access must remain protected by Row Level Security so each authenticated user can access only their own progress row.
- Any future LLM-backed functionality must call a server-side service; do not put provider credentials in this static frontend.

## Deployment

GitHub Actions builds the Vite app and deploys the `dist/` directory to GitHub Pages. The Vite base path is `/devlearn/`.
