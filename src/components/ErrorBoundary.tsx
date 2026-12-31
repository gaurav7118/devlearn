import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "../lib/errorQueue";
import {
  attemptChunkReloadInBrowser,
  isChunkLoadError,
  manualChunkReload,
} from "../lib/chunkRecovery";
import { initSentry } from "../instrument";

type Props = { children: ReactNode };
type State = { hasError: boolean; chunkError: boolean; recovering: boolean };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, chunkError: false, recovering: false };

  static getDerivedStateFromError(error: Error): State {
    // A stale shell asking for a deleted lazy chunk (deploy landed
    // while this tab was open) is recoverable by reloading once;
    // componentDidCatch decides whether the guard allows it.
    return { hasError: true, chunkError: isChunkLoadError(error), recovering: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isChunkLoadError(error)) {
      if (attemptChunkReloadInBrowser()) {
        // Recovered by reload: warn locally, but do not report to
        // Sentry — a deploy-day stale tab is expected noise, not a
        // product bug. The guard in chunkRecovery stops loops.
        console.warn("DevLearner updated in the background; reloading to the new version.", error);
        this.setState({ recovering: true });
        return;
      }
      // Already reloaded once and the chunk still fails (offline or
      // a broken deploy): this one is worth reporting, and the
      // learner gets a manual Reload button below.
      console.error("DevLearner could not load a page chunk after reloading.", error, info.componentStack);
      reportError(error, info.componentStack ?? undefined);
      initSentry();
      return;
    }
    console.error("DevLearner encountered an unexpected UI error.", error, info.componentStack);
    // Report via the early-error queue: sent now if Sentry is ready,
    // otherwise queued and flushed after init (scrubbed in
    // instrument.ts beforeSend). Kick init so an early crash does
    // not wait for the idle timer.
    reportError(error, info.componentStack ?? undefined);
    initSentry();
  }

  render() {
    if (this.state.hasError) {
      if (this.state.recovering) {
        return (
          <main className="app-error" role="status">
            <h1>Updating DevLearner…</h1>
            <p>A new version was deployed while this tab was open. Reloading to pick it up — your roadmap and progress are safe.</p>
          </main>
        );
      }
      if (this.state.chunkError) {
        return (
          <main className="app-error" role="alert">
            <h1>A new version is ready</h1>
            <p>DevLearner was updated while this tab was open, so this page could not load. Reload to get the new version — your roadmap and progress are safe.</p>
            <button className="primary-btn" onClick={manualChunkReload}>
              Reload DevLearner
            </button>
          </main>
        );
      }
      return (
        <main className="app-error" role="alert">
          <h1>Something went wrong</h1>
          <p>DevLearner could not display this page. Refresh the app to try again.</p>
          <button className="primary-btn" onClick={() => window.location.reload()}>
            Refresh app
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
