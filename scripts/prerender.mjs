/**
 * Build-time prerender (Batch 4b): emit real static HTML for the
 * landing, privacy, terms and sample-route pages into dist/, so
 * crawlers and link previews see content without running JS.
 *
 * GitHub Pages serves dist/privacy/index.html at /privacy (and the SPA
 * fallback in public/404.html still covers every other deep link).
 * The static markup sits inside #root; React replaces it on load, so
 * signed-in/personalised UI is unaffected. Sample numbers come from
 * the real engine via buildSamplePlan — never hand-written.
 *
 * Runs as part of `npm run build` after `vite build`.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const cache = join(root, "node_modules/.cache/devlearn-prerender");

// Compile the pure data/engine modules the static pages need.
const compile = spawnSync(
  "npx",
  [
    "tsc", "--module", "commonjs", "--moduleResolution", "node",
    "--target", "ES2020", "--outDir", cache, "--rootDir", "src",
    "--skipLibCheck", "--esModuleInterop",
    "src/data/legalContent.ts", "src/data/skillGraph.ts", "src/lib/samplePlan.ts",
  ],
  { cwd: root, stdio: "inherit", shell: process.platform === "win32" },
);
if (compile.status !== 0) {
  console.error("prerender: TypeScript compile failed");
  process.exit(compile.status ?? 1);
}

const require = createRequire(import.meta.url);
const { PRIVACY_SECTIONS, TERMS_SECTIONS } = require(join(cache, "data/legalContent.js"));
const { SKILL_GRAPH } = require(join(cache, "data/skillGraph.js"));
const { buildSamplePlan, SAMPLE_PERSONA_LABEL } = require(join(cache, "lib/samplePlan.js"));

const esc = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const shell = readFileSync(join(dist, "index.html"), "utf8");

const page = ({ path, title, description, body }) => {
  const url = `https://devlearner.co.in${path}`;
  let html = shell
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(description)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(description)}$2`);
  const staticBody =
    `<main class="prerender" style="max-width:760px;margin:0 auto;padding:32px 20px;font-family:system-ui,sans-serif;line-height:1.6">` +
    body +
    `<p><a href="/">DevLearner home</a> · <a href="/sample-route">Example route</a> · ` +
    `<a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a></p></main>`;
  html = html.replace('<div id="root"></div>', `<div id="root">${staticBody}</div>`);
  const outDir = path === "/" ? dist : join(dist, path.slice(1));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "index.html"), html);
  console.log(`prerender: ${path} -> ${join(outDir, "index.html")} (${html.length} bytes)`);
};

const sample = buildSamplePlan(SKILL_GRAPH, "2027-01-04T00:00:00.000Z");
const sampleSummary =
  `<p>${esc(SAMPLE_PERSONA_LABEL)}. This example route is ${sample.path.totalWeeks} weeks, ` +
  `${sample.path.totalHours} hours at 5 hrs/week: ${sample.path.skillIds.length} skills across ` +
  `${sample.phaseTitles.length} phases (${esc(sample.phaseTitles.join(" → "))}), ` +
  `${sample.path.projectIds.length} proof projects (${esc(sample.projectTitles.join("; "))}), ` +
  `with ${sample.path.skipped.length} skills skipped as already known.</p>`;

page({
  path: "/",
  title: "DevLearner · Your route, not everyone's roadmap",
  description:
    "DevLearner builds a personal, week-by-week learning roadmap for developers — around your experience, stack, goal and weekly time. Free resources only, honest timelines, skip what you already know.",
  body:
    `<h1>Your route, not everyone's roadmap.</h1>` +
    `<p>Tell DevLearner where you are starting from and where you want to reach. ` +
    `It builds a week-by-week route around your experience, stack and weekly time — ` +
    `free resources only, honest time estimates, no “job-ready in 30 days”.</p>` +
    `<h2>How it works</h2><ol>` +
    `<li>Answer 6 questions — goal, experience, stack, skill comfort, weekly time and depth.</li>` +
    `<li>Get your personal route — skills you know are skipped; honest dates, no overwhelm.</li>` +
    `<li>Learn with free resources — video-first, level-aware, quality-checked.</li>` +
    `<li>Prove it with projects — build, check the definition of done, ship evidence.</li></ol>` +
    `<h2>Example route</h2>${sampleSummary}` +
    `<p><a href="/mypath">Start — 6 questions</a>. No account needed; your plan is saved on this device.</p>`,
});

const legalBody = (title, sections) =>
  `<h1>${esc(title)}</h1>` +
  sections
    .map(
      (section) =>
        `<h2>${esc(section.heading)}</h2>` +
        section.body.map((paragraph) => `<p>${esc(paragraph)}</p>`).join(""),
    )
    .join("");

page({
  path: "/privacy",
  title: "Privacy Policy · DevLearner",
  description: "How DevLearner handles your data: local-first by default, optional sign-in sync, no payments, self-service account deletion.",
  body: legalBody("Privacy Policy", PRIVACY_SECTIONS),
});

page({
  path: "/terms",
  title: "Terms of Service · DevLearner",
  description: "DevLearner terms: a free personal roadmap tool linking to third-party free resources. No job guarantees, honest time estimates.",
  body: legalBody("Terms of Service", TERMS_SECTIONS),
});

const firstWeeks = sample.firstWeeks
  .map(
    (week) =>
      `<li><b>Week ${week.displayWeek}</b> (${week.hours}h planned)<ul>` +
      week.items
        .map((item) => `<li>${item.kind === "project" ? "Project: " : ""}${esc(item.title)}${item.partLabel ? ` (${esc(item.partLabel)})` : ""} · ${item.hours}h</li>`)
        .join("") +
      `</ul></li>`,
  )
  .join("");
const skillTitles = sample.path.skillIds
  .map((id) => SKILL_GRAPH.skills.find((skill) => skill.id === id)?.title ?? id)
  .map((title) => `<li>${esc(title)}</li>`)
  .join("");

page({
  path: "/sample-route",
  title: "Example AI Engineer route · DevLearner",
  description:
    "A real DevLearner example route: backend developer switching to AI at 5 hrs/week — weeks, hours, skips and proof projects from the same engine that builds yours.",
  body:
    `<h1>Example route: backend developer switching to AI</h1>${sampleSummary}` +
    (sample.whyLines.length
      ? `<h2>Why this route fits</h2><ul>${sample.whyLines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`
      : "") +
    `<h2>First weeks</h2><ol>${firstWeeks}</ol>` +
    `<h2>Skills on this route</h2><ul>${skillTitles}</ul>` +
    (sample.skippedTitles.length
      ? `<h2>Skipped as already known</h2><ul>${sample.skippedTitles.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`
      : "") +
    `<p>Your answers change the skips, weeks and dates. <a href="/mypath">Build my route — 6 questions</a>.</p>`,
});
