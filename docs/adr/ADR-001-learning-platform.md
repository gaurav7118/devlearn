# ADR-001: Keep DevLearn local-first and separate learning content from UI

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

DevLearn is a personal learning tracker deployed as a static GitHub Pages application. The curriculum is content-heavy and needs to remain maintainable without scattering large arrays across React rendering code. The user wants to track progress without operating a backend.

## Decision

- Keep the app as React + TypeScript + Vite.
- Store structured curriculum and reference data in `src/data/learningPlan.ts`.
- Keep interaction state in the React application.
- Persist personal progress in browser localStorage and provide JSON export.
- Keep all secrets out of the browser; the tracker itself does not call model APIs.

## Consequences

### Positive
- No backend hosting or database cost.
- Curriculum is reviewable and version-controlled.
- Content and UI responsibilities are separated.
- GitHub Pages deployment remains simple.

### Trade-offs
- Progress is isolated to one browser/device.
- Clearing browser storage can remove progress unless backed up.
- Multi-user access, cloud sync and server-side analytics require a future backend.

## Revisit when

Cross-device sync, authentication, shared cohorts or server-side AI features become requirements.
