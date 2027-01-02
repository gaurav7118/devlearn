import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const {
  resolveSentryEnvironment,
  shouldSendSentryEvents,
  SENTRY_IGNORE_ERRORS,
  SENTRY_DENY_URLS,
} = require("../node_modules/.cache/devlearn-tests/lib/sentryConfig.js");
const { scrubUrlsInText, scrubSentryEvent } =
  require("../node_modules/.cache/devlearn-tests/lib/sentryScrub.js");

test("sentry environment: only the real domain is production", () => {
  assert.equal(resolveSentryEnvironment("devlearner.co.in"), "production");
  assert.equal(resolveSentryEnvironment("www.devlearner.co.in"), "production");
  assert.equal(resolveSentryEnvironment("DEVLEARNER.CO.IN"), "production");
});

test("sentry environment: Amplify and other public hosts are staging", () => {
  assert.equal(
    resolveSentryEnvironment("preview-osvh--devlearn-3sgomn.amplify.app"),
    "staging",
  );
  assert.equal(
    resolveSentryEnvironment("devlearn-3sgomn.amplify.app"),
    "staging",
  );
  // Redirect/legacy hosts must never fire production alerts.
  assert.equal(resolveSentryEnvironment("devlearn.live"), "staging");
  assert.equal(resolveSentryEnvironment("gaurav7118.github.io"), "staging");
});

test("sentry environment: localhost is development and sends nothing", () => {
  for (const host of ["localhost", "127.0.0.1", "::1", "[::1]", ""]) {
    assert.equal(resolveSentryEnvironment(host), "development", host);
  }
  assert.equal(shouldSendSentryEvents("development"), false);
  assert.equal(shouldSendSentryEvents("staging"), true);
  assert.equal(shouldSendSentryEvents("production"), true);
});

test("sentry noise filters stay narrow: real bugs still report", () => {
  const ignored = (message) =>
    SENTRY_IGNORE_ERRORS.some((pattern) => pattern.test(message));
  assert.equal(
    ignored("ResizeObserver loop completed with undelivered notifications"),
    true,
  );
  assert.equal(ignored("Script error."), true);
  // Never filter these: they can be real DevLearner bugs.
  assert.equal(ignored("TypeError: Cannot read properties of undefined"), false);
  assert.equal(
    ignored("Failed to fetch dynamically imported module: https://devlearner.co.in/assets/MyPathPage-x.js"),
    false,
  );
  assert.equal(ignored("Failed to fetch"), false);
});

test("sentry denyUrls cover extensions and Plausible, not our bundles", () => {
  const denied = (url) => SENTRY_DENY_URLS.some((pattern) => pattern.test(url));
  assert.equal(denied("chrome-extension://abc/content.js"), true);
  assert.equal(denied("moz-extension://abc/content.js"), true);
  assert.equal(denied("https://plausible.io/js/pa-xyz.js"), true);
  assert.equal(denied("https://devlearner.co.in/assets/index-abc.js"), false);
});

test("sentry scrub cuts URL query/fragment inside free text", () => {
  assert.equal(
    scrubUrlsInText("Failed https://devlearner.co.in/mypath?code=secret#frag retry"),
    "Failed https://devlearner.co.in/mypath retry",
  );
  assert.equal(scrubUrlsInText("plain message, no url"), "plain message, no url");
});

test("sentry scrub drops cookies/data and scrubs message fields", () => {
  const event = scrubSentryEvent({
    request: {
      url: "https://devlearner.co.in/?code=secret",
      cookies: "session=secret",
      data: { note: "private" },
    },
    breadcrumbs: [
      { message: "GET https://devlearner.co.in/?token=secret", data: {} },
    ],
    exception: {
      values: [{ value: "boom at https://devlearner.co.in/#access_token=secret" }],
    },
    message: { formatted: "see https://devlearner.co.in/?code=secret" },
  });
  assert.equal(event.request.url, "https://devlearner.co.in/");
  assert.equal(event.request.cookies, undefined);
  assert.equal(event.request.data, undefined);
  assert.equal(event.breadcrumbs[0].message, "GET https://devlearner.co.in/");
  assert.equal(event.exception.values[0].value, "boom at https://devlearner.co.in/");
  assert.equal(event.message.formatted, "see https://devlearner.co.in/");
});

test("sentry init is hostname-environment, error-only, no PII/tracing", () => {
  const instrument = readFileSync(
    new URL("../src/instrument.ts", import.meta.url),
    "utf8",
  );
  assert.match(instrument, /resolveSentryEnvironment\(window\.location\.hostname\)/);
  assert.doesNotMatch(instrument, /environment:\s*import\.meta\.env\.MODE/);
  // SDK v11: sendDefaultPii is gone; dataCollection gates PII and
  // its defaults collect, so every category must be off explicitly.
  assert.doesNotMatch(instrument, /sendDefaultPii:/);
  for (const field of [
    "userInfo: false",
    "cookies: false",
    "httpHeaders: false",
    "httpBodies: []",
    "urlQueryParams: false",
    "databaseQueryData: false",
    "stackFrameVariables: false",
  ]) {
    assert.ok(instrument.includes(field), field);
  }
  // Defining tracesSampleRate (even 0) enables span recording in
  // this SDK; omitting it is what disables tracing.
  assert.doesNotMatch(instrument, /tracesSampleRate:/);
  assert.match(instrument, /ignoreErrors:\s*SENTRY_IGNORE_ERRORS/);
  assert.match(instrument, /denyUrls:\s*SENTRY_DENY_URLS/);
  // No replay/tracing integrations may sneak in.
  assert.doesNotMatch(instrument, /replayIntegration|browserTracingIntegration/);
});
