import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register the service worker only in production. The app's learning data
// remains in localStorage and is not modified by the PWA cache.
if ("serviceWorker" in navigator && import.meta.env?.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/devlearn/sw.js", { scope: "/devlearn/" })
      .catch((error) => {
        console.error("DevLearn service worker registration failed:", error);
      });
  });
}
