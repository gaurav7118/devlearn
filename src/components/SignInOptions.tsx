import { useEffect, useReducer, useState } from "react";
import type { FormEvent } from "react";
import { Mail } from "lucide-react";
import {
  SIGN_IN_PENDING_TIMEOUT_MS,
  signInPendingReducer,
  type SignInMethod,
} from "../lib/signInPending";

export type SignInOptionsProps = {
  onGoogle: () => Promise<string | null> | string | null;
  onGitHub: () => Promise<string | null> | string | null;
  onEmailMagicLink: (email: string) => Promise<string | null> | string | null;
  compact?: boolean;
};


/** Recognisable Google "G" (brand colours) — not a generic browser icon. */
const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.6 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
  </svg>
);

/** GitHub mark. */
const GitHubIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
  </svg>
);

/**
 * All sign-in methods in one place so top bar, Roadmap and Settings
 * never drift. OAuth redirects away on success; email shows an inline
 * "check your inbox" state. Provider-not-enabled errors arrive as
 * friendly strings from authActions and render inline, not as crashes.
 */
export default function SignInOptions({ onGoogle, onGitHub, onEmailMagicLink, compact }: SignInOptionsProps) {
  const [email, setEmail] = useState("");
  const [pending, dispatchPending] = useReducer(signInPendingReducer, null);
  const busy: SignInMethod | null = pending?.method ?? null;
  const [message, setMessage] = useState("");
  const [sentTo, setSentTo] = useState("");

  // OAuth success redirects away, but closing the provider sheet (common
  // in the iOS PWA) returns here with no redirect. Reset the busy state
  // when the page regains focus/visibility after having lost it, on a
  // back-forward-cache restore, or after a safety timeout — otherwise
  // the button stays disabled on "Opening Google…" until the popup is
  // closed and reopened. See lib/signInPending.ts for the state machine.
  useEffect(() => {
    if (!pending) return;
    const leftPage = () => dispatchPending({ type: "left-page" });
    const returned = () => dispatchPending({ type: "returned-to-page" });
    const onVisibility = () =>
      document.visibilityState === "hidden" ? leftPage() : returned();
    const onPageShow = (event: PageTransitionEvent) =>
      dispatchPending({ type: "returned-to-page", restoredFromCache: event.persisted });
    const timer = window.setTimeout(
      () => dispatchPending({ type: "timeout" }),
      SIGN_IN_PENDING_TIMEOUT_MS,
    );
    window.addEventListener("blur", leftPage);
    window.addEventListener("pagehide", leftPage);
    window.addEventListener("focus", returned);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("blur", leftPage);
      window.removeEventListener("pagehide", leftPage);
      window.removeEventListener("focus", returned);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pending]);

  const runOAuth = async (method: "google" | "github", action: SignInOptionsProps["onGoogle"]) => {
    if (busy) return;
    dispatchPending({ type: "start", method });
    setMessage("");
    setSentTo("");
    const error = await action();
    if (error) {
      setMessage(error);
      dispatchPending({ type: "finished", method });
    }
    // On success the browser redirects to the provider; keep busy state
    // until redirect, sheet-close return, or the safety timeout above.
  };

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || busy) return;
    dispatchPending({ type: "start", method: "email" });
    setMessage("");
    setSentTo("");
    const error = await onEmailMagicLink(email);
    dispatchPending({ type: "finished", method: "email" });
    if (error) setMessage(error);
    else setSentTo(email.trim());
  };

  return (
    <div className={compact ? "signin-options compact" : "signin-options"}>
      <button type="button" className="secondary-btn signin-btn" disabled={Boolean(busy)} onClick={() => runOAuth("google", onGoogle)}>
        <GoogleIcon /> {busy === "google" ? "Opening Google…" : "Continue with Google"}
      </button>
      <button type="button" className="secondary-btn signin-btn" disabled={Boolean(busy)} onClick={() => runOAuth("github", onGitHub)}>
        <GitHubIcon /> {busy === "github" ? "Opening GitHub…" : "Continue with GitHub"}
      </button>
      <div className="signin-divider" aria-hidden="true"><span>or use email</span></div>
      <form className="signin-email" onSubmit={submitEmail}>
        <label htmlFor={compact ? "signin-email-settings" : "signin-email"}>Email magic link</label>
        <div className="signin-email-row">
          <input
            id={compact ? "signin-email-settings" : "signin-email"}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <button type="submit" className="primary-btn" disabled={!email.trim() || Boolean(busy)}>
            <Mail size={15} /> {busy === "email" ? "Sending…" : "Email me a link"}
          </button>
        </div>
      </form>
      {sentTo && <p className="signin-status success" role="status">Check {sentTo} for your sign-in link. It opens DevLearner and syncs this device.</p>}
      {message && <p className="signin-status error" role="alert">{message}</p>}
    </div>
  );
}
