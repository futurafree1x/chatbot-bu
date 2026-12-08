/**
 * @file Types for the custom `VITE_*` environment variables read through `import.meta.env`.
 */
/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" to use the in-browser mock API instead of the real server. */
  readonly VITE_USE_MOCK?: string;
  /** "true" to show the error demo panel; set only by demo-errors.cmd. */
  readonly VITE_DEMO_ERRORS?: string;
}
