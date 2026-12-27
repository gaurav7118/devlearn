/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Commit SHA injected by CI for Sentry release tagging. */
  readonly VITE_SENTRY_RELEASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
