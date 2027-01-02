/**
 * Scrub URLs before they reach Sentry. Supabase auth redirects carry
 * access/refresh tokens in the URL fragment, and magic-link / OAuth
 * callbacks can carry codes in the query — neither may ever be sent
 * to error tracking. Pure helpers so they are unit-testable without
 * importing Sentry.
 */

/** Strip query + fragment from a URL string; keep origin + path. */
export const scrubUrl = (value: string): string => {
  try {
    const url = new URL(value);
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    // Relative or malformed: cut at the first ? or #.
    const cut = value.search(/[?#]/);
    return cut === -1 ? value : value.slice(0, cut);
  }
};

/**
 * Scrub URLs embedded in free text (error messages, breadcrumb
 * messages). A message like "Failed to fetch https://…/?code=…"
 * would otherwise carry the query past the structured-field
 * scrubbing below. Only the query/fragment of each URL is cut;
 * the rest of the message is untouched.
 */
export const scrubUrlsInText = (value: string): string =>
  value.replace(/https?:\/\/[^\s"'<>]+/gi, (match) => scrubUrl(match));

type ScrubbableEvent = {
  request?: {
    url?: string;
    query_string?: unknown;
    headers?: Record<string, string>;
    cookies?: unknown;
    data?: unknown;
  };
  breadcrumbs?: Array<{
    message?: string;
    data?: Record<string, unknown>;
  }>;
  exception?: { values?: Array<{ value?: string }> };
  message?: string | { formatted?: string; message?: string };
  user?: unknown;
  extra?: Record<string, unknown>;
};

/**
 * beforeSend hook: remove URL query/fragment everywhere they can hide
 * (request, breadcrumbs, exception/message text), drop cookies,
 * request data, user identity and extras entirely. Mutates and
 * returns the event, as Sentry expects.
 */
export const scrubSentryEvent = <T extends ScrubbableEvent>(event: T): T => {
  if (event.request) {
    if (typeof event.request.url === "string") {
      event.request.url = scrubUrl(event.request.url);
    }
    delete event.request.query_string;
    // dataCollection is off for these, so they should be absent;
    // delete anyway so a future SDK default cannot leak them.
    delete event.request.cookies;
    delete event.request.data;
    if (event.request.headers) {
      for (const key of Object.keys(event.request.headers)) {
        if (/^(authorization|cookie|x-.*token)/i.test(key)) {
          delete event.request.headers[key];
        }
      }
    }
  }
  for (const crumb of event.breadcrumbs ?? []) {
    if (typeof crumb.message === "string") {
      crumb.message = scrubUrlsInText(crumb.message);
    }
    if (!crumb.data) continue;
    for (const key of ["url", "from", "to"]) {
      const value = crumb.data[key];
      if (typeof value === "string") crumb.data[key] = scrubUrl(value);
    }
  }
  for (const exception of event.exception?.values ?? []) {
    if (typeof exception.value === "string") {
      exception.value = scrubUrlsInText(exception.value);
    }
  }
  if (typeof event.message === "string") {
    event.message = scrubUrlsInText(event.message);
  } else if (event.message) {
    if (typeof event.message.formatted === "string") {
      event.message.formatted = scrubUrlsInText(event.message.formatted);
    }
    if (typeof event.message.message === "string") {
      event.message.message = scrubUrlsInText(event.message.message);
    }
  }
  delete event.user;
  delete event.extra;
  return event;
};
