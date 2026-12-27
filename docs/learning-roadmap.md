# DevLearner curriculum

The learner-facing curriculum is the curated skill graph in
`src/data/skillGraph.ts` (72 skills, 7 proof projects, goal templates
for AI Engineer, GenAI at work, and AI interview prep). The
deterministic engine in `src/lib/pathEngine.ts` turns onboarding
answers into a personal route; there is no fixed 24-week plan anymore.

The old fixed 24-week curriculum survives only as legacy seed data
(`src/data/legacyWeeks.ts`, `src/data/learningPlan.ts`,
`src/data/originalRoadmap.ts`, composed by
`src/data/unifiedCurriculum.ts`) so existing users' saved progress,
notes and backups keep merging correctly. It is not shown as a
roadmap and new features should not build on it.

Resource rules: free only, level-tagged (basics/core/deep), published
year + last-checked date on videos, freshness checker in
`scripts/check-resource-freshness.mjs`.
