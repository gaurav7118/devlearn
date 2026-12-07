type AuthResult = { error: { message: string } | null };
export type AuthActionsClient = {
  signInWithOAuth: (options: { provider: "google"; options: { redirectTo: string } }) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
};

export async function signInWithGoogle(auth: AuthActionsClient, redirectTo: string): Promise<string | null> {
  try {
    const { error } = await auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    return error?.message ?? null;
  } catch (error) {
    return error instanceof Error ? error.message : "Unexpected authentication error";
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
