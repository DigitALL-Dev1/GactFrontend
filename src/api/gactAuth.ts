// Client for the GACT sign-in API (Gact backend/api/gact_auth.py).
// Base URL comes from VITE_API_URL; the backend runs on port 8001 by default.

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://127.0.0.1:8001'
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || ''

export type AccountType = 'staff' | 'client' | 'developer'
export type SignInRoute = 'HCM staff' | 'Client' | 'Developer'

export interface Account {
  id: string
  name: string
  email: string
  account_type: AccountType
  role: string
  title: string
  staff_id?: string | null
  /** Menu groups this account may open. */
  modules: string[]
  projects: string[]
}

export interface Session {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  account: Account
}

export interface MfaChallenge {
  mfa_required: true
  challenge_id: string
  expires_in: number
  sent_to: string
  message: string
  /** Only present when the backend runs with MFA_DELIVERY=console in development. */
  dev_code?: string
}

/** An error with the message the server gave, safe to show to the person. */
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

/** Calls any GACT API path (for example /api/gact/intakes) and turns errors into ApiError. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    })
  } catch {
    throw new ApiError('Cannot reach the GACT server. Check your connection and try again.', 0)
  }
  if (res.status === 204) return undefined as T
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = body?.detail
    const message = typeof detail === 'string' ? detail
      : typeof detail?.message === 'string' ? detail.message
      : Array.isArray(detail) ? 'Check the details you entered and try again.'
      : 'Something went wrong. Please try again.'
    throw new ApiError(message, res.status)
  }
  return body as T
}

const call = <T,>(path: string, init: RequestInit = {}) => apiRequest<T>(`/api/gact/auth${path}`, init)

const ROUTE_PATH: Record<SignInRoute, string> = { 'HCM staff': 'hcm-staff', Client: 'client', Developer: 'developer' }

/** Step 1 for HCM staff, client and developer accounts: password, then an emailed code. */
export function passwordSignIn(route: SignInRoute, identifier: string, password: string) {
  const body = route === 'HCM staff' ? { staff_id_or_email: identifier, password } : { email: identifier, password }
  return call<MfaChallenge>(`/${ROUTE_PATH[route]}/login`, { method: 'POST', body: JSON.stringify(body) })
}

/** Step 2: exchange the emailed code for a session. */
export function verifyCode(challengeId: string, code: string) {
  return call<Session>('/verify-mfa', { method: 'POST', body: JSON.stringify({ challenge_id: challengeId, code }) })
}

/** Continue with Google Workspace: send the Google ID token for the server to verify. */
export function googleSignIn(credential: string) {
  return call<Session>('/google', { method: 'POST', body: JSON.stringify({ credential }) })
}

export function fetchMe(token: string) {
  return call<Account>('/me', { headers: { Authorization: `Bearer ${token}` } })
}

/* ---------- Session storage: kept for this browser tab only ---------- */
const KEY = 'gact.session'
interface Stored { token: string; account: Account; expiresAt: number }

export function saveSession(s: Session): Stored {
  const stored = { token: s.access_token, account: s.account, expiresAt: Date.now() + s.expires_in * 1000 }
  sessionStorage.setItem(KEY, JSON.stringify(stored))
  return stored
}
export function loadSession(): Stored | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Stored | null
    return s && s.expiresAt > Date.now() ? s : null
  } catch { return null }
}
export function clearSession() { sessionStorage.removeItem(KEY) }
