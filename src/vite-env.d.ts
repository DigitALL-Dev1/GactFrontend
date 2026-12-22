/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** GACT backend base URL, for example http://127.0.0.1:8001 */
  readonly VITE_API_URL?: string
  /** Google OAuth client ID for "Continue with Google Workspace" */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
