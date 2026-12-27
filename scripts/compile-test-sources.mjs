import { spawnSync } from "node:child_process";

const args = [
  "--module", "commonjs",
  "--moduleResolution", "node",
  "--target", "ES2020",
  "--outDir", "node_modules/.cache/devlearn-tests",
  "--rootDir", "src",
  "--skipLibCheck",
  "--esModuleInterop",
  "src/lib/progressStorage.ts",
  "src/lib/date.ts",
  "src/lib/workspaceActions.ts",
  "src/lib/authActions.ts",
  "src/types.ts",
  "src/data/unifiedCurriculum.ts",
  "src/data/seedData.ts",
  "src/lib/pathEngine.ts",
  "src/lib/learnerPathStorage.ts",
  "src/lib/coreStateSync.ts",
  "src/lib/syncStatus.ts",
  "src/lib/pathPresentation.ts",
  "src/lib/pathProgress.ts",
  "src/lib/navigation.ts",
  "src/lib/viewerState.ts",
  "src/lib/weeklyTarget.ts",
  "src/lib/sidebarPreference.ts",
  "src/lib/analytics.ts",
  "src/lib/localOwner.ts",
  "src/lib/sentryScrub.ts",
  "src/data/skillGraph.ts",
  "src/lib/samplePlan.ts",
  "src/lib/firstSession.ts",
  "src/lib/returnLoop.ts",
];

const result = spawnSync("npx", ["tsc", ...args], { stdio: "inherit", shell: process.platform === "win32" });
process.exit(result.status ?? 1);
