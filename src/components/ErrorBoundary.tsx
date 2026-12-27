import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { hasError: boolean };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("DevLearner encountered an unexpected UI error.", error, info.componentStack);
    // Report to Sentry (scrubbed in instrument.ts beforeSend) so real
    // crashes are visible instead of only hitting the user's console.
    void import("@sentry/react")
      .then((Sentry) =>
        Sentry.captureException(error, {
          contexts: { react: { componentStack: info.componentStack ?? "" } },
        }),
      )
      .catch(() => undefined);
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
