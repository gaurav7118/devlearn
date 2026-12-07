# DevLearn — AI Engineering Learning OS

A local-first, six-month learning workspace for a senior full-stack engineer (7 years; React, Node.js, TypeScript; basic Python) targeting Senior Software Engineer — AI Engineering roles at product companies.

## What is included

- **24-week curriculum:** every week has a five-hour split (2h learn, 2h build, 1h review), tools, curated videos/playlists/docs, a coding assignment, acceptance criteria, a concrete deliverable and interview prompts.
- **Resource library:** official documentation, practical courses, selected YouTube videos and creator playlists.
- **Interview preparation:** 30 categorized questions across LLMs, RAG, agents/MCP, production, system design and senior engineering, each with an answer framework.
- **DSA tracker:** 70 curated problems with persistent completion state.
- **Portfolio tracker:** Enterprise Knowledge Assistant, AI Product Feature and GitHub Engineering Agent.
- **Architecture blueprint:** recommended TypeScript + Python monorepo layout and production artefacts.
- **Knowledge base and weekly review:** personal notes, progress, blockers and next-week priority.
- **Local-first + cloud sync:** progress stays cached in browser localStorage and syncs to a private Supabase row after Google sign-in. Export a JSON backup from the app regularly.
- **Cross-device sync:** sign in with the same Google account on your laptop and iPhone. Changes sync automatically after edits and when the app returns online or to the foreground.

## Tech stack

React 18 + TypeScript + Vite, Supabase JS/Auth/Postgres with Row Level Security, browser localStorage, GitHub Actions and GitHub Pages.

## Run locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Repository layout

```text
src/
  data/
    learningPlan.ts       # 24-week curriculum, resources, interview bank, DSA and architecture
  App.tsx                 # application shell, auth and cloud sync
  lib/supabase.ts         # Supabase client (publishable key only)
  styles.css              # visual system
docs/
  architecture/README.md  # system overview and data flow
  adr/ADR-001-learning-platform.md
  project-structure.md    # flagship AI project monorepo
.github/workflows/deploy.yml
```

## How to use the curriculum

1. Open **Roadmap** and select the current week.
2. Follow the five-hour plan: learn, build, review.
3. Open that week's linked videos, playlists and documentation.
4. Complete the coding assignment; tick the weekly tasks when the acceptance criteria are met.
5. Push the deliverable to GitHub and capture important decisions in an ADR.
6. Use **Interview prep** to work through the 30 questions and weekly prompts.
7. Use the DSA tracker for one or two problems per week.
8. Sign in with Google from the top bar to enable cloud sync across devices.
9. Export a JSON backup periodically as an additional safety net.

## Enable Google sign-in and cloud sync

The Supabase project and `public.user_progress` table are provisioned. Row Level Security restricts each authenticated user to their own row.

1. In Google Cloud Console, create an OAuth Client ID with application type **Web application**.
2. Add this **Authorized JavaScript origin**: `https://gaurav7118.github.io`
3. Add this **Authorized redirect URI**: `https://iwwrftwpwqberwgshhku.supabase.co/auth/v1/callback`
4. In Supabase Dashboard → Authentication → Providers → Google, enable Google and paste the Google Client ID and Client Secret.
5. In Supabase Dashboard → Authentication → URL Configuration, set Site URL to `https://gaurav7118.github.io/devlearn/` and add `https://gaurav7118.github.io/devlearn/**` to Redirect URLs.
6. Save the settings. Open the deployed site and choose **Sign in to sync**. Repeat on each device using the same Google account.

The Supabase URL and publishable key in `src/lib/supabase.ts` are intended for browser use. Never add a `service_role` key or Google Client Secret to the repository. Keep RLS enabled.

The first successful sign-in merges the existing browser data with the cloud copy and uploads the result. The app continues to use local storage while offline; it syncs again when the connection returns or the app is brought back to the foreground.

## Learning strategy

The goal is not to collect framework names. Demonstrate that you can design, implement, evaluate, secure, operate and explain AI-powered product systems. Keep TypeScript as your primary product language and use Python for AI services, retrieval and evaluation.

## Resource link note

Where a stable exact video URL is available, the resource links directly to that video. Where a stable exact URL could not be verified, the entry opens a YouTube search for the named topic rather than pretending to be a verified video. Use current framework documentation for API details.

## Licence

MIT.
