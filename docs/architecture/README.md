# DevLearn architecture

## Purpose

DevLearn is a static React learning workspace. It does not call an LLM or require a server. It organizes a personal curriculum and stores progress locally in the browser.

## Application flow

- `src/App.tsx` owns navigation, view composition and user interaction.
- `src/data/learningPlan.ts` is the single structured content source for weekly details, learning resources, interview prompts, DSA problems and the flagship project architecture.
- `localStorage` stores editable state: weekly task completion, notes, projects, time goal, weekly review and DSA completion.
- JSON export provides a portable backup.
- GitHub Actions builds the Vite application and deploys `dist/` to GitHub Pages.

## Content boundaries

Keep curriculum content in `src/data/learningPlan.ts`. Keep rendering and interaction in components. Avoid adding long arrays of learning content directly inside JSX.

## Data persistence

Keys currently used:
- `devlearn-weeks`
- `devlearn-notes`
- `devlearn-projects`
- `devlearn-goal`
- `devlearn-review`
- `devlearn-dsa-done`

This is browser-local storage, not cloud sync. Export backups before clearing browser data or changing devices.

## Future production extension

If DevLearn itself later needs accounts and cross-device sync, introduce an authenticated API and database migration. Do not put provider API keys in this static frontend. Any LLM-backed features should call a server-side service.
