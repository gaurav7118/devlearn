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
const { buildSamplePlan, PERSONA_ROUTES } = require(join(cache, "lib/samplePlan.js"));

const esc = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");


// Brand/entity signals: tell Google this site IS "DevLearner" and
// these profiles are the same brand, so brand searches stop being
// autocorrected to lookalike names. One graph on every prerendered
// page; persona pages keep their separate FAQPage script.
const BRAND_SAME_AS = [
  "https://www.youtube.com/@devlearnerin",
  "https://www.instagram.com/devlearnerin/",
  "https://x.com/devlearnerin",
  "https://www.linkedin.com/company/devlearnerin",
  "https://www.facebook.com/devlearnerin",
  "https://dev.to/devlearnerin",
  "https://devlearnerin.hashnode.dev",
  "https://github.com/devlearnerin",
];
const BRAND_DESCRIPTION =
  "Your route, not everyone's roadmap. DevLearner builds a personal, " +
  "week-by-week learning roadmap for developers around their experience, " +
  "stack, goal and weekly time — free resources only, honest timelines.";
const brandJsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://devlearner.co.in/#organization",
      name: "DevLearner",
      url: "https://devlearner.co.in/",
      logo: "https://devlearner.co.in/apple-touch-icon-v2.png",
      description: BRAND_DESCRIPTION,
      sameAs: BRAND_SAME_AS,
    },
    {
      "@type": "WebSite",
      "@id": "https://devlearner.co.in/#website",
      name: "DevLearner",
      url: "https://devlearner.co.in/",
      description: BRAND_DESCRIPTION,
      publisher: { "@id": "https://devlearner.co.in/#organization" },
    },
  ],
}).replace(/</g, "\\u003c");
const brandHead = `<script type="application/ld+json">${brandJsonLd}</script>`;

const shell = readFileSync(join(dist, "index.html"), "utf8");

const page = ({ path, title, description, body, noindex = false, extraHead = "" }) => {
  // GitHub Pages redirects /page to /page/, and Google indexes the
  // slash version — canonical/OG must name that exact URL.
  const url = path === "/" ? "https://devlearner.co.in/" : `https://devlearner.co.in${path}/`;
  let html = shell
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(description)}$2`)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${esc(description)}$2`)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
    .replace(/(<meta name="twitter:title" content=")[^"]*(")/, `$1${esc(title)}$2`)
    .replace(/(<meta name="twitter:description" content=")[^"]*(")/, `$1${esc(description)}$2`);
  html = html.replace(/<\/head>/, `${brandHead}${extraHead}</head>`);
  if (noindex) {
    html = html.replace(/<\/head>/, `<meta name="robots" content="noindex, nofollow" /></head>`);
  }
  const staticBody =
    `<main class="prerender" style="max-width:760px;margin:0 auto;padding:32px 20px;font-family:system-ui,sans-serif;line-height:1.6">` +
    body +
    `<p><a href="/">DevLearner home</a> · ` +
    PERSONA_ROUTES.map((route) => `<a href="${route.path}/">${esc(route.linkLabel)}</a>`).join(" · ") +
    ` · <a href="/privacy/">Privacy Policy</a> · <a href="/terms/">Terms of Service</a></p></main>`;
  html = html.replace('<div id="root"></div>', `<div id="root">${staticBody}</div>`);
  const outDir = path === "/" ? dist : join(dist, path.slice(1));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "index.html"), html);
  console.log(`prerender: ${path} -> ${join(outDir, "index.html")} (${html.length} bytes)`);
};

const SAMPLE_START = "2027-01-04T00:00:00.000Z";
const sample = buildSamplePlan(SKILL_GRAPH, SAMPLE_START);
const summaryFor = (persona, plan) =>
  `<p>${esc(persona.personaLabel)}. This example route is ${plan.path.totalWeeks} weeks, ` +
  `~${Math.round(plan.path.totalHours)} hours at ${plan.profile.weeklyHours} hrs/week: ${plan.path.skillIds.length} skills across ` +
  `${plan.phaseTitles.length} phases (${esc(plan.phaseTitles.join(" → "))}), ` +
  `${plan.path.projectIds.length} proof projects (${esc(plan.projectTitles.join("; "))}), ` +
  `with ${plan.path.skipped.length} skills skipped as already known.</p>`;
const sampleSummary = summaryFor(PERSONA_ROUTES[0], sample);

page({
  path: "/",
  title: "DevLearner · Your route, not everyone's roadmap",
  description:
    "DevLearner builds a personal, week-by-week learning roadmap for developers — around your experience, stack, goal and weekly time. Free resources only, honest timelines, skip what you already know.",
  body:
    `<h1>Your route, not everyone's roadmap.</h1>` +
    `<p>A route that knows where you're starting from — ready in seconds, re-plans when life happens.</p>` +
    `<p>Tell DevLearner where you are starting from and where you want to reach. ` +
    `It builds a week-by-week route around your experience, stack and weekly time — ` +
    `free resources only, honest time estimates, no “job-ready in 30 days”.</p>` +
    `<h2>How it works</h2><ol>` +
    `<li>Answer 6 questions — goal, experience, stack, skill comfort, weekly time and depth.</li>` +
    `<li>Get your personal route — skills you know are skipped; honest dates, no overwhelm.</li>` +
    `<li>Learn with free resources — video-first, level-aware, quality-checked.</li>` +
    `<li>Prove it with projects — build, check the definition of done, ship evidence.</li></ol>` +
    `<h2>Backend developer to AI Engineer roadmap</h2>${sampleSummary}` +
    `<h2>Example routes by starting point</h2><ul>` +
    PERSONA_ROUTES.map(
      (route) => `<li><a href="${route.path}/">${esc(route.linkLabel)}</a></li>`,
    ).join("") +
    `</ul>` +
    `<p>A route that knows where you're starting from — ready in seconds, re-plans when life happens.</p>` +
    `<p><a href="/mypath">Start — 6 questions</a>. Free · No sign-up needed; your plan is saved on this device.</p>`,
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
  path: "/about",
  title: "About DevLearner · Your route, not everyone's roadmap",
  description:
    "DevLearner builds a personal, week-by-week learning roadmap for developers — around your experience, stack, goal and weekly time. Free resources only, honest timelines, skip what you already know.",
  body:
    `<h1>Your route, not everyone's roadmap.</h1>` +
    `<p>A route that knows where you're starting from — ready in seconds, re-plans when life happens.</p>` +
    `<p>Tell DevLearner where you are starting from and where you want to reach. ` +
    `It builds a week-by-week route around your experience, stack and weekly time — ` +
    `free resources only, honest time estimates, no “job-ready in 30 days”.</p>` +
    `<h2>How it works</h2><ol>` +
    `<li>Answer 6 questions — goal, experience, stack, skill comfort, weekly time and depth.</li>` +
    `<li>Get your personal route — skills you know are skipped; honest dates, no overwhelm.</li>` +
    `<li>Learn with free resources — video-first, level-aware, quality-checked.</li>` +
    `<li>Prove it with projects — build, check the definition of done, ship evidence.</li></ol>` +
    `<p>Free resources only · honest timelines · skip what you already know · forgiving re-plans.</p>` +
    `<p><a href="/mypath">Start — 6 questions</a>. Free · No sign-up needed; your plan is saved on this device.</p>`,
});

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

const personaBody = (persona, plan) => {
  const firstWeeks = plan.firstWeeks
    .map(
      (week) =>
        `<li><b>Week ${week.displayWeek}</b> (${week.hours}h planned)<ul>` +
        week.items
          .map((item) => `<li>${item.kind === "project" ? "Project: " : ""}${esc(item.title)}${item.partLabel ? ` (${esc(item.partLabel)})` : ""} · ${item.hours}h</li>`)
          .join("") +
        `</ul></li>`,
    )
    .join("");
  const skillTitles = plan.path.skillIds
    .map((id) => SKILL_GRAPH.skills.find((skill) => skill.id === id)?.title ?? id)
    .map((title) => `<li>${esc(title)}</li>`)
    .join("");
  const otherRoutes = PERSONA_ROUTES.filter((route) => route.id !== persona.id)
    .map((route) => `<li><a href="${route.path}/">${esc(route.linkLabel)}</a></li>`)
    .join("");
  const seoSections = plan.seoSections
    .map(
      (section) =>
        `<h2>${esc(section.heading)}</h2>` +
        section.paragraphs.map((paragraph) => `<p>${esc(paragraph)}</p>`).join("") +
        (section.bullets.length
          ? `<ul>${section.bullets.map((bullet) => `<li>${esc(bullet)}</li>`).join("")}</ul>`
          : ""),
    )
    .join("");
  const intro = persona.intro.map((paragraph) => `<p>${esc(paragraph)}</p>`).join("");
  const faq =
    `<h2>Common questions</h2>` +
    persona.faqs
      .map((item) => `<h3>${esc(item.question)}</h3><p>${esc(item.answer)}</p>`)
      .join("");
  return (
    `<h1>${esc(persona.heading)}</h1>${summaryFor(persona, plan)}` +
    intro +
    // Mirror the in-app card: primary action + trust claims near
    // the top, not only after phases and FAQs.
    `<p><a href="/mypath">Build my route — 6 questions</a></p>` +
    `<p>Free resources — no course to sell · Skips what you already know · ` +
    `Fits your weekly hours · No sign-up needed.</p>` +
    seoSections +
    (plan.whyLines.length
      ? `<h2>Why this route fits</h2><ul>${plan.whyLines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>`
      : "") +
    `<h2>First weeks</h2><ol>${firstWeeks}</ol>` +
    `<h2>Skills on this route</h2><ul>${skillTitles}</ul>` +
    (plan.skippedTitles.length
      ? `<h2>Skipped as already known</h2><ul>${plan.skippedTitles.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`
      : "") +
    faq +
    `<h2>Other example routes</h2><ul>${otherRoutes}</ul>` +
    `<p>Your answers change the skips, weeks and dates. <a href="/mypath">Build my route — 6 questions</a>. Free · No sign-up needed.</p>`
  );
};

for (const persona of PERSONA_ROUTES) {
  const plan = buildSamplePlan(SKILL_GRAPH, SAMPLE_START, persona);
  // FAQ structured data mirrors the visible questions exactly.
  const faqJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: persona.faqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  }).replace(/</g, "\\u003c");
  page({
    extraHead: `<script type="application/ld+json">${faqJsonLd}</script>`,
    path: persona.path,
    title: persona.title,
    description:
      `${persona.description} Example: ${plan.path.totalWeeks} weeks, ` +
      `~${Math.round(plan.path.totalHours)} hours at ${plan.profile.weeklyHours} hrs/week, ` +
      `${plan.path.skillIds.length} skills, ${plan.path.projectIds.length} proof projects.`,
    body: personaBody(persona, plan),
  });
}

// Weekly-email unsubscribe landing page: the Edge Function redirects
// browsers here (Supabase serves function HTML as text/plain). The
// success copy is prerendered; React swaps in the failure variant when
// ?status=failed is present. noindex and deliberately not in the
// sitemap — it is a post-action confirmation, not content.
page({
  path: "/unsubscribed",
  title: "Unsubscribed · DevLearner",
  description: "You have unsubscribed from the DevLearner weekly nudge email.",
  noindex: true,
  body:
    `<h1>You're unsubscribed</h1>` +
    `<p>No more weekly nudge emails. Your route is still there whenever you want it: ` +
    `<a href="/">devlearner.co.in</a>. You can turn the nudge back on anytime in ` +
    `<a href="/settings">Settings</a>.</p>`,
});
