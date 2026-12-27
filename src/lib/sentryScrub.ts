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

type ScrubbableEvent = {
  request?: { url?: string; query_string?: unknown; headers?: Record<string, string> };
  breadcrumbs?: Array<{ data?: Record<string, unknown> }>;
  user?: unknown;
  extra?: Record<string, unknown>;
};

/**
 * beforeSend hook: remove URL query/fragment everywhere they can hide
 * (request, breadcrumbs), drop user identity and extras entirely.
 * Mutates and returns the event, as Sentry expects.
 */
export const scrubSentryEvent = <T extends ScrubbableEvent>(event: T): T => {
  if (event.request) {
    if (typeof event.request.url === "string") {
      event.request.url = scrubUrl(event.request.url);
    }
    delete event.request.query_string;
    if (event.request.headers) {
      for (const key of Object.keys(event.request.headers)) {
        if (/^(authorization|cookie|x-.*token)/i.test(key)) {
          delete event.request.headers[key];
        }
      }
    }
  }
  for (const crumb of event.breadcrumbs ?? []) {
    if (!crumb.data) continue;
    for (const key of ["url", "from", "to"]) {
      const value = crumb.data[key];
      if (typeof value === "string") crumb.data[key] = scrubUrl(value);
    }
  }
  delete event.user;
  delete event.extra;
  return event;
};
