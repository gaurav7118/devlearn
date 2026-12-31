import "./instrument";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { legacyHashRedirect, pagesFallbackRedirect } from "./lib/navigation";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import { attemptChunkReloadInBrowser } from "./lib/chunkRecovery";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/manrope/latin-400.css";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/manrope/latin-800.css";
import "./styles.css";

// Clean-URL migration: restore GitHub Pages deep links (/?mypath -> /mypath)
 // and old HashRouter bookmarks (/#/mypath -> /mypath) before routing starts.
 // Supabase auth fragments (#access_token=...) are deliberately untouched.
const cleanUrl =
  pagesFallbackRedirect(window.location.search, window.location.hash) ??
  legacyHashRedirect(window.location.hash, window.location.search);
if (cleanUrl && cleanUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
  window.history.replaceState(null, "", cleanUrl);
} else if (window.location.hash === "#") {
  // Supabase leaves an empty "#" after auth redirect; strip it.
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
}

// Vite fires vite:preloadError when a lazy chunk (or its CSS) fails
// to preload — the stale-shell-after-deploy case. Reload once to
// fetch the fresh shell; the sessionStorage guard in chunkRecovery
// stops loops, and when it blocks, we deliberately do not
// preventDefault so the error reaches the ErrorBoundary's friendly
// manual-reload screen instead of hanging.
window.addEventListener("vite:preloadError", (event) => {
  if (attemptChunkReloadInBrowser()) event.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary><BrowserRouter><App /></BrowserRouter></ErrorBoundary>
  </React.StrictMode>
);

// Register the service worker at the site root (custom domain / Amplify).
// Learning progress remains in localStorage and is not changed by the PWA cache.
if ("serviceWorker" in navigator && window.location.hostname !== "localhost") {
  window.addEventListener("load", () => {
    // Whether an older worker already controls this page. On the very
    // first install there is none, and the new worker claiming the page
    // must not reload it (see the controllerchange handler below).
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        const notifyUpdate = () => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            window.dispatchEvent(new CustomEvent("devlearn:sw-update"));
          }
        };
        notifyUpdate();
        // A tab left open across a deploy only learns about the new
        // worker on the next navigation otherwise — by which time a
        // lazy chunk may already 404. Check for updates when the
        // learner returns to the tab (throttled), so the update
        // toast appears before they navigate. The toast flow itself
        // is unchanged: no skipWaiting without their Reload tap.
        let lastUpdateCheck = Date.now();
        const checkForUpdate = () => {
          if (document.visibilityState !== "visible") return;
          if (Date.now() - lastUpdateCheck < 5 * 60_000) return;
          lastUpdateCheck = Date.now();
          void registration.update().catch(() => {});
        };
        window.addEventListener("focus", checkForUpdate);
        document.addEventListener("visibilitychange", checkForUpdate);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed") notifyUpdate();
          });
        });
      })
      .catch(() => {
        // Registration can be rejected where service workers are not
        // allowed (crawler renderers, private browsing); the app works
        // without the worker. Deliberately silent so consoles stay
        // clean — Google's live test lists even a warning here.
      });
    // After the user accepts the update toast, the new worker takes
    // control; reload once so shell and chunks match. First install is
    // different: the worker claims a page that had no controller, and
    // reloading then would interrupt whatever the visitor (or an e2e
    // test) is doing, so only reload for a genuine update.
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    });
  });
}
