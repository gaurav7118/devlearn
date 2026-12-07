# DevLearn architecture

## Purpose

DevLearn is a static React + TypeScript + Vite learning workspace. Curriculum and reference content are version-controlled; the app does not call an LLM.

## Curriculum source of truth

- `src/data/unifiedCurriculum.ts` is the canonical 24-week prerequisite-ordered curriculum.
- It composes weekly assignments, acceptance criteria, resources and interview prompts from the original AI engineering and senior software engineering source material.
- The same unified sequence drives the roadmap page, dashboard progress, resources and interview preparation. Avoid reintroducing separate roadmap selectors or independent week numbering.
- Each week exposes prerequisites, learning outcomes, a practical assignment, acceptance criteria, deliverables, resources and interview prompts.
- Python is positioned as a supporting AI language; React/TypeScript and Node.js remain the primary product stack.

## Application structure

- `src/App.tsx` owns navigation, rendering, interactions, progress and persistence.
- `src/data/learningPlan.ts` retains senior engineering source material, DSA and flagship architecture references.
- `src/data/originalRoadmap.ts` retains original AI engineering source material and interview prompts.
- `src/data/unifiedCurriculum.ts` merges those source materials into the single learner-facing sequence.
- Mobile navigation keeps Home, Roadmap, Notes and Projects visible; secondary sections remain under More.

## Data persistence and migration

- Browser localStorage is the immediate local copy.
- The current unified completion state uses `devlearn-weeks-unified-v1`.
- When Google authentication is configured and a user signs in, progress is synced to that user's private row in Supabase `public.user_progress`.
- Notes, projects, goal, weekly review and DSA completion retain their existing keys and remain independent of curriculum content.
- Older separate-track progress is not copied by matching week position: those tasks have different meanings, so automatic positional migration could falsely mark unrelated learning outcomes complete.
- JSON export provides a portable backup. Export before major curriculum revisions.

## Security boundaries

- DevLearn is a public static website. Never place model-provider API keys, Google OAuth client secrets or Supabase service-role keys in frontend code.
- Supabase browser access must remain protected by Row Level Security so each authenticated user can access only their own progress row.
- Any future LLM-backed functionality must call a server-side service; do not put provider credentials in this static frontend.

## Deployment

GitHub Actions builds the Vite app and deploys the `dist/` directory to GitHub Pages. The Vite base path is `/devlearn/`.
