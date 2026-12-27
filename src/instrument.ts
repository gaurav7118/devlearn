import * as Sentry from "@sentry/react";

// Error tracking only: no session replay, no tracing, no PII by default.
Sentry.init({
  dsn: "https://57d252f67a0bc3f73490e5017ba7bdae@o4512673295761408.ingest.us.sentry.io/4512673306443776",
  environment: import.meta.env.MODE,
});
