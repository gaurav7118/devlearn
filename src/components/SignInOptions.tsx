import { useState } from "react";
import type { FormEvent } from "react";
import { Chrome, Github, Mail } from "lucide-react";

export type SignInOptionsProps = {
  onGoogle: () => Promise<string | null> | string | null;
  onGitHub: () => Promise<string | null> | string | null;
  onEmailMagicLink: (email: string) => Promise<string | null> | string | null;
  compact?: boolean;
};

/**
 * All sign-in methods in one place so top bar, Roadmap and Settings
 * never drift. OAuth redirects away on success; email shows an inline
 * "check your inbox" state. Provider-not-enabled errors arrive as
 * friendly strings from authActions and render inline, not as crashes.
 */
export default function SignInOptions({ onGoogle, onGitHub, onEmailMagicLink, compact }: SignInOptionsProps) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"google" | "github" | "email" | null>(null);
  const [message, setMessage] = useState("");
  const [sentTo, setSentTo] = useState("");

  const runOAuth = async (method: "google" | "github", action: SignInOptionsProps["onGoogle"]) => {
    setBusy(method);
    setMessage("");
    setSentTo("");
    const error = await action();
    if (error) {
      setMessage(error);
      setBusy(null);
    }
    // On success the browser redirects to the provider; keep busy state.
  };

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || busy) return;
    setBusy("email");
    setMessage("");
    setSentTo("");
    const error = await onEmailMagicLink(email);
    setBusy(null);
    if (error) setMessage(error);
    else setSentTo(email.trim());
  };

  return (
    <div className={compact ? "signin-options compact" : "signin-options"}>
      <button type="button" className="secondary-btn signin-btn" disabled={Boolean(busy)} onClick={() => runOAuth("google", onGoogle)}>
        <Chrome size={16} /> {busy === "google" ? "Opening Google…" : "Continue with Google"}
      </button>
      <button type="button" className="secondary-btn signin-btn" disabled={Boolean(busy)} onClick={() => runOAuth("github", onGitHub)}>
        <Github size={16} /> {busy === "github" ? "Opening GitHub…" : "Continue with GitHub"}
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
