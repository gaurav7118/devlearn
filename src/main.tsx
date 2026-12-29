import "./instrument";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { legacyHashRedirect, pagesFallbackRedirect } from "./lib/navigation";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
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
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed") notifyUpdate();
          });
        });
      })
      .catch((error) => {
        // Registration can be rejected where service workers are not
        // allowed (crawler renderers, private browsing); the app works
        // without the worker, so this is a warning, not an error.
        console.warn("DevLearner service worker registration failed:", error);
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
