type AuthResult = { error: { message: string } | null };
export type OAuthProvider = "google" | "github";
export type AuthActionsClient = {
  signInWithOAuth: (options: {
    provider: OAuthProvider;
    options: { redirectTo: string; queryParams?: Record<string, string> };
  }) => Promise<AuthResult>;
  signInWithOtp?: (options: {
    email: string;
    options: { emailRedirectTo: string };
  }) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
};

const PROVIDER_LABEL: Record<OAuthProvider, string> = {
  google: "Google",
  github: "GitHub",
};

/**
 * Turn Supabase provider-configuration errors into a learner-readable
 * message. Providers are enabled in the Supabase dashboard separately
 * from app deploys, so "not enabled yet" must never look like a crash.
 */
export function friendlyAuthError(message: string, method: OAuthProvider | "email"): string {
  const lower = message.toLowerCase();
  if (
    lower.includes("unsupported provider") ||
    lower.includes("provider is not enabled") ||
    lower.includes("provider not enabled") ||
    lower.includes("email logins are disabled") ||
    lower.includes("otp") && lower.includes("disabled") ||
    lower.includes("signups not allowed") && method === "email"
  ) {
    const label = method === "email" ? "Email magic-link" : PROVIDER_LABEL[method];
    return `${label} sign-in is not enabled yet. Please use another sign-in option for now.`;
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Too many sign-in attempts. Please wait a minute and try again.";
  }
  if (method === "email" && (lower.includes("invalid email") || lower.includes("unable to validate email"))) {
    return "Please enter a valid email address.";
  }
  return message;
}

async function signInWithOAuth(
  auth: AuthActionsClient,
  provider: OAuthProvider,
  redirectTo: string,
): Promise<string | null> {
  try {
    // Google silently reuses the last signed-in account unless prompted,
    // which traps learners who signed in with the wrong Gmail: after
    // sign-out there is no way to pick a different account. Always show
    // the account chooser. GitHub OAuth has no equivalent parameter
    // (only a `login` hint for one specific account), so it is unchanged.
    const queryParams = provider === "google" ? { prompt: "select_account" } : undefined;
    const { error } = await auth.signInWithOAuth({
      provider,
      options: { redirectTo, ...(queryParams ? { queryParams } : {}) },
    });
    return error ? friendlyAuthError(error.message, provider) : null;
  } catch (error) {
    return friendlyAuthError(
      error instanceof Error ? error.message : "Unexpected authentication error",
      provider,
    );
  }
}

export function signInWithGoogle(auth: AuthActionsClient, redirectTo: string): Promise<string | null> {
  return signInWithOAuth(auth, "google", redirectTo);
}

export function signInWithGitHub(auth: AuthActionsClient, redirectTo: string): Promise<string | null> {
  return signInWithOAuth(auth, "github", redirectTo);
}

export async function signInWithEmailMagicLink(
  auth: AuthActionsClient,
  email: string,
  redirectTo: string,
): Promise<string | null> {
  const trimmed = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "Please enter a valid email address.";
  if (!auth.signInWithOtp) return friendlyAuthError("Email logins are disabled", "email");
  try {
    const { error } = await auth.signInWithOtp({
      email: trimmed,
      options: { emailRedirectTo: redirectTo },
    });
    return error ? friendlyAuthError(error.message, "email") : null;
  } catch (error) {
    return friendlyAuthError(
      error instanceof Error ? error.message : "Unexpected authentication error",
      "email",
    );
  }
}

export async function signOut(auth: AuthActionsClient): Promise<string | null> {
  try {
    const { error } = await auth.signOut();
    return error?.message ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : "Unexpected authentication error";
  }
}
