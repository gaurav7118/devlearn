import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary><HashRouter><App /></HashRouter></ErrorBoundary>
  </React.StrictMode>
);

// Register the service worker on the published GitHub Pages site only (base path: /devlearn/).
// Learning progress remains in localStorage and is not changed by the PWA cache.
if ("serviceWorker" in navigator && window.location.hostname !== "localhost") {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/devlearn/sw.js", { scope: "/devlearn/" })
      .catch((error) => {
        console.error("DevLearner service worker registration failed:", error);
      });
  });
}
