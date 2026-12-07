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
];

const result = spawnSync("npx", ["tsc", ...args], { stdio: "inherit", shell: process.platform === "win32" });
process.exit(result.status ?? 1);
