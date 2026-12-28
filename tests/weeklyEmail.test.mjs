import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHmac, createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const {
  resolveEmailPreferenceState,
  emailPreferenceRow,
  isoWeekKeyIst,
  weeklyEmailGate,
  isEmailAllowed,
  timingSafeEqual,
  composeWeeklyEmail,
  nextSkillIdFromCoreState,
  weeklyHoursFromCoreState,
  unsubscribeResultUrl,
  unsubscribeFailedFromSearch,
} = require("../node_modules/.cache/devlearn-tests/lib/weeklyEmail.js");

test("preference state: local opt-in never auto-enrols, confirm required", () => {
  // Signed out always wins, whatever is stored locally.
  assert.equal(
    resolveEmailPreferenceState({ signedIn: false, server: null, localOptIn: true }),
    "signed-out",
  );
  // Pre-launch local opt-in, no server row -> must confirm first.
  assert.equal(
    resolveEmailPreferenceState({ signedIn: true, server: null, localOptIn: true }),
    "needs-confirm",
  );
  // Server row enabled but never confirmed -> still needs confirm.
  assert.equal(
    resolveEmailPreferenceState({
      signedIn: true,
      server: { weeklyNudge: true, confirmedAt: null },
      localOptIn: true,
    }),
    "needs-confirm",
  );
  // Confirmed server opt-in is enabled; explicit off is disabled even
  // if an old local preference says yes.
  assert.equal(
    resolveEmailPreferenceState({
      signedIn: true,
      server: { weeklyNudge: true, confirmedAt: "2026-12-28T00:00:00Z" },
      localOptIn: false,
    }),
    "enabled",
  );
  assert.equal(
    resolveEmailPreferenceState({
      signedIn: true,
      server: { weeklyNudge: false, confirmedAt: null },
      localOptIn: false,
    }),
    "disabled",
  );
  assert.equal(
    resolveEmailPreferenceState({ signedIn: true, server: null, localOptIn: false }),
    "disabled",
  );
});

test("preference row: confirm stamps confirmed_at, disable clears it", () => {
  assert.deepEqual(emailPreferenceRow("user-1", true, "2026-12-28T10:00:00Z"), {
    user_id: "user-1",
    weekly_nudge: true,
    confirmed_at: "2026-12-28T10:00:00Z",
    updated_at: "2026-12-28T10:00:00Z",
  });
  assert.equal(emailPreferenceRow("user-1", false, "2026-12-28T10:00:00Z").confirmed_at, null);
});

test("ISO week key uses the Asia/Kolkata calendar date", () => {
  // Monday 2026-12-28 09:00 IST = 03:30 UTC, ISO week 2026-W53.
  assert.equal(isoWeekKeyIst(new Date("2026-12-28T03:30:00Z")), "2026-W53");
  // Sunday 2027-01-03 23:00 IST is still W53; Monday 2027-01-04 IST
  // (2027-01-03T19:00Z) rolls to 2027-W01 — the IST date decides.
  assert.equal(isoWeekKeyIst(new Date("2027-01-03T17:30:00Z")), "2026-W53");
  assert.equal(isoWeekKeyIst(new Date("2027-01-03T19:00:00Z")), "2027-W01");
  // Same instant all week -> same idempotency key.
  assert.equal(
    isoWeekKeyIst(new Date("2027-01-04T03:30:00Z")),
    isoWeekKeyIst(new Date("2027-01-08T03:30:00Z")),
  );
});

test("gate: kill switch default off, allowlist restricts recipients", () => {
  assert.equal(weeklyEmailGate({}).allowed, false);
  assert.equal(weeklyEmailGate({ enabled: "false" }).allowed, false);
  assert.equal(weeklyEmailGate({ enabled: "TRUE" }).allowed, false);
  const live = weeklyEmailGate({ enabled: "true" });
  assert.equal(live.allowed, true);
  assert.deepEqual(live.testOnly, []);
  assert.equal(isEmailAllowed("anyone@example.com", live.testOnly), true);

  const testRun = weeklyEmailGate({
    enabled: "true",
    testOnly: " Owner@Example.com , second@example.com ",
  });
  assert.deepEqual(testRun.testOnly, ["owner@example.com", "second@example.com"]);
  assert.equal(isEmailAllowed("owner@example.com", testRun.testOnly), true);
  assert.equal(isEmailAllowed("OWNER@example.com", testRun.testOnly), true);
  assert.equal(isEmailAllowed("someone-else@example.com", testRun.testOnly), false);
});

test("unsubscribe token: HMAC verifies, tampering fails timing-safe compare", () => {
  // Mirrors the Edge Function: token = HMAC-SHA256(secret, uid),
  // stored value = SHA-256(token). The uid alone is never the token.
  const secret = "test-secret";
  const uid = "11111111-2222-3333-4444-555555555555";
  const token = createHmac("sha256", secret).update(`unsubscribe:${uid}`).digest("hex");
  const storedHash = createHash("sha256").update(token).digest("hex");
  assert.notEqual(token, uid);
  assert.equal(timingSafeEqual(token, token), true);
  assert.equal(
    timingSafeEqual(createHash("sha256").update(token).digest("hex"), storedHash),
    true,
  );
  const tampered = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");
  assert.equal(timingSafeEqual(tampered, token), false);
  assert.equal(timingSafeEqual(token.slice(0, 32), token), false);
  // A token minted for another user does not verify for this one.
  const other = createHmac("sha256", secret).update("unsubscribe:someone-else").digest("hex");
  assert.equal(timingSafeEqual(other, token), false);
});

test("composition: focus, hours, UTM link, unsubscribe, no guilt copy", () => {
  const email = composeWeeklyEmail({
    focusTitle: "Embeddings & vector search",
    weeklyHours: 4,
    unsubscribeUrl: "https://example.supabase.co/functions/v1/weekly-email?action=unsubscribe&uid=u&token=t",
  });
  assert.match(email.subject, /Embeddings & vector search/);
  assert.match(email.text, /This week's focus/);
  assert.match(email.text, /about 4 hours a week/);
  assert.match(email.text, /utm_source=email&utm_medium=weekly_nudge/);
  assert.match(email.text, /Unsubscribe: https:\/\//);
  assert.match(email.html, /Unsubscribe<\/a>/);
  // HTML escapes the ampersand in the skill title.
  assert.match(email.html, /Embeddings &amp; vector search/);
  for (const guilt of [/streak/i, /overdue/i, /you failed/i, /behind schedule/i]) {
    assert.doesNotMatch(email.text, guilt);
  }
});

test("composition: no synced path gets honest restart copy, no invented focus", () => {
  const email = composeWeeklyEmail({
    focusTitle: null,
    weeklyHours: null,
    unsubscribeUrl: "https://example.com/unsubscribe",
  });
  assert.equal(email.subject, "Your week on DevLearner");
  assert.match(email.text, /one small session/);
  assert.doesNotMatch(email.text, /This week's focus/);
});

test("next skill derivation skips done/known/completed, tolerates junk", () => {
  const core = {
    path: {
      skillIds: ["a", "b", "c", "d"],
      completedSkillIds: ["a"],
    },
    skillCompletions: {
      b: { skillId: "b", completedAt: "2026-12-20T00:00:00Z", state: "known" },
      c: { skillId: "c", completedAt: "2026-12-21T00:00:00Z" }, // legacy = done
    },
  };
  assert.equal(nextSkillIdFromCoreState(core), "d");
  assert.equal(
    nextSkillIdFromCoreState({ path: { skillIds: ["a"], completedSkillIds: ["a"] }, skillCompletions: {} }),
    null,
  );
  assert.equal(nextSkillIdFromCoreState({ path: null, skillCompletions: null }), null);
  assert.equal(nextSkillIdFromCoreState({ path: "junk", skillCompletions: 42 }), null);
});

test("weekly hours derivation prefers profile, validates range", () => {
  assert.equal(
    weeklyHoursFromCoreState({ profile: { weeklyHours: 5 }, path: { weeklyHours: 4 } }),
    5,
  );
  assert.equal(
    weeklyHoursFromCoreState({ profile: null, path: { weeklyHours: 4 } }),
    4,
  );
  assert.equal(
    weeklyHoursFromCoreState({ profile: { weeklyHours: 0 }, path: { weeklyHours: 999 } }),
    null,
  );
  assert.equal(weeklyHoursFromCoreState({ profile: "junk", path: null }), null);
});

test("unsubscribe result redirects to devlearner.co.in, never function HTML", () => {
  // Supabase serves Edge Function HTML as text/plain, so the browser
  // must land on a real page; the Edge Function mirrors this builder.
  assert.equal(unsubscribeResultUrl(true), "https://devlearner.co.in/unsubscribed");
  assert.equal(
    unsubscribeResultUrl(false),
    "https://devlearner.co.in/unsubscribed?status=failed",
  );
  assert.equal(unsubscribeFailedFromSearch("?status=failed"), true);
  assert.equal(unsubscribeFailedFromSearch(""), false);
  assert.equal(unsubscribeFailedFromSearch("?status=ok"), false);
  assert.equal(unsubscribeFailedFromSearch("?utm_source=email"), false);
});

test("unsubscribed page is noindex and absent from the sitemap", () => {
  const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
  assert.ok(!sitemap.includes("/unsubscribed"));
  const prerender = readFileSync(
    new URL("../scripts/prerender.mjs", import.meta.url),
    "utf8",
  );
  assert.match(prerender, /path: "\/unsubscribed"[\s\S]*?noindex: true/);
  assert.match(prerender, /name="robots" content="noindex, nofollow"/);
});
