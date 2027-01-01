import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// UI consistency (1 Jan 2027): Settings stacks, Home skip row,
// guided resource row — Gaurav's screenshot notes.
test("settings: two column stacks, inline card heads, mobile order kept", () => {
  const page = read("src/pages/SettingsPage.tsx");
  assert.equal((page.match(/settings-column/g) ?? []).length, 2);
  assert.equal((page.match(/settings-card-head/g) ?? []).length, 7);
  for (let i = 1; i <= 7; i++) assert.ok(page.includes(`settings-order-${i}`));
  const left = page.indexOf("Appearance");
  const weekly = page.indexOf("Weekly nudge");
  const data = page.indexOf("Data & backup");
  const profile = page.indexOf("Learning profile");
  assert.ok(left < weekly && weekly < data && data < profile, "left stack first in DOM");
  const css = read("src/styles.css");
  assert.match(css, /\.settings-column\{display:grid;gap:15px;align-content:start/);
  assert.match(css, /\.settings-card-head\{display:flex;align-items:center/);
  assert.match(css, /@media\(max-width:760px\)\{\s*\.settings-column\{display:contents\}/);
});

test("home skip sits in actions row, same label/class as roadmap", () => {
  const today = read("src/components/CustomPathToday.tsx");
  assert.ok(!today.includes("today-skip-skill"), "orphan skip line gone");
  const actions = today.indexOf("today-skill-actions");
  const skip = today.indexOf("skipSkillLabel(item.skill.title)");
  const alternatives = today.indexOf("id={`today-options-");
  assert.ok(actions > -1 && skip > actions && skip < alternatives, "skip inside actions row");
  assert.ok(today.includes('className="today-know"'));
});

test("guided resource is its own tappable row below plain intro", () => {
  const today = read("src/components/CustomPathToday.tsx");
  assert.ok(today.includes("<p>One sitting, one clear finish — not the whole skill.</p>"));
  assert.ok(today.includes('className="guided-resource-row"'));
  const css = read("src/styles.css");
  assert.match(css, /\.guided-resource-row\{display:flex;[^}]*min-height:48px/);
  assert.match(css, /\.today-more-options,\.today-know\{border-radius:6px\}/);
});
