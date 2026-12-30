// DevLearner service worker.
//
// Update flow: a new worker installs and WAITS. The app shows a
// "new version available" toast; only when the learner taps Reload
// does the page post SKIP_WAITING, so a deploy can never swap the
// shell (and its hashed chunk names) underneath a running session —
// the stale-shell failure mode where lazy routes 404 until reload.
//
// Caching: navigations are network-first (fresh shell when online,
// cached shell offline). Only content-hashed /assets/ files are
// cache-first; everything else is network-first with cache fallback.
// Offline honesty: plan/progress live in localStorage and the shell
// is cached after first load; learning resources need a connection.
const CACHE_NAME = "devlearn-shell-v4";
const APP_ROOT = new URL("./", self.registration.scope).toString();
const INDEX_URL = APP_ROOT;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll([
        INDEX_URL,
        new URL("manifest.webmanifest", APP_ROOT).toString(),
        new URL("devlearn-icon-v2.svg", APP_ROOT).toString(),
      ]),
    ),
    // Deliberately no skipWaiting(): wait for the user's Reload tap.
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("devlearn-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(new URL(APP_ROOT).pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(INDEX_URL)) || Response.error()),
    );
    return;
  }

  const isHashedAsset = url.pathname.includes("/assets/");
  if (isHashedAsset) {
    // Content-hashed filenames are immutable: cache-first is safe.
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Everything else (manifest, icons, fonts outside /assets/):
  // network-first so updates land, cache as offline fallback.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || Response.error()),
  );
});
