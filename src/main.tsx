import "./instrument";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { legacyHashRedirect, pagesFallbackRedirect } from "./lib/navigation";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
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
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((error) => {
        console.error("DevLearner service worker registration failed:", error);
      });
  });
}
