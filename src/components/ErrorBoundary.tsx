import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "../lib/errorQueue";
import { initSentry } from "../instrument";

type Props = { children: ReactNode };
type State = { hasError: boolean };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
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
