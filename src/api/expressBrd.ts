// Client for the Express (short track) BRD API (Gact backend/api/express_brd.py).
// Every call sends the signed-in session's token; the server only reads intakes that belong to that account.
import { ApiError, apiRequest, loadSession } from './gactAuth'

/** An intake as the intake API returns it (api/gact_intake.py). */
export interface ExpressIntake {
  id: string
  status: 'draft' | 'submitted'
  problem: string
  named_user: string
  business_owner: string
  gcom_objective: string
  tier: 'T1' | 'T2' | 'T3' | null
  research_cap_usd: number | null
  created_at: string
  updated_at: string
}

export interface BrdSection { heading: string; content: string }

export interface BrdOutline { title: string; sections: BrdSection[] }

/** One piece of a BRD section, in reading order; fields a kind does not use are empty. */
export interface BrdBlock {
  kind: 'paragraph' | 'bullets' | 'subheading' | 'table'
  text: string
  items: string[]
  caption: string
  columns: string[]
  rows: string[][]
}

export interface BrdDocSection { heading: string; blocks: BrdBlock[] }

/** The full BRD as the AI writes it; the page lays it out in the GREEN document style. */
export interface BrdDocument { title: string; summary: string; sections: BrdDocSection[] }

export interface BrdData {
  user_id: string
  intake_id: string
  intake: Record<string, unknown>
}

export interface BrdOutlineResponse {
  intake_id: string
  outline: BrdOutline
  model: string
  generated_at: string
}

export interface BrdDocumentResponse {
  intake_id: string
  document: BrdDocument
  model: string
  generated_at: string
}

function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = loadSession()
  if (!session) return Promise.reject(new ApiError('Sign in to generate a BRD outline.', 401))
  return apiRequest<T>(path, { ...init, headers: { Authorization: `Bearer ${session.token}`, ...(init.headers ?? {}) } })
}

/** The signed-in person's intakes in Prove and define, newest first (the BRD page uses the newest). */
export async function listExpressIntakes(): Promise<ExpressIntake[]> {
  const { items } = await authed<{ items: ExpressIntake[] }>('/api/gact/intakes')
  return items
}

/** The intake data for this user id and intake id, as the BRD is written from it. */
export const getBrdData = (intakeId: string) =>
  authed<BrdData>(`/api/gact/brd/${encodeURIComponent(intakeId)}/data`)

/** Claude drafts the BRD outline from the intake data. */
export const generateBrdOutline = (intakeId: string) =>
  authed<BrdOutlineResponse>(`/api/gact/brd/${encodeURIComponent(intakeId)}/outline`, { method: 'POST' })

export interface SavedBrd {
  intake_id: string
  html: string
  source: 'ai' | 'manual' | null
  updated_at: string
}

/** The BRD saved for this intake, or null when none is saved yet. */
export async function getSavedBrd(intakeId: string): Promise<SavedBrd | null> {
  try {
    return await authed<SavedBrd>(`/api/gact/brd/${encodeURIComponent(intakeId)}`)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}

/** Saves the BRD from the editor for this intake. */
export const saveBrd = (intakeId: string, html: string, source: 'ai' | 'manual') =>
  authed<SavedBrd>(`/api/gact/brd/${encodeURIComponent(intakeId)}`, {
    method: 'PUT',
    body: JSON.stringify({ html, source }),
  })

/** The AI writes the full BRD from the outline the person approved. */
export const generateBrdDocument = (intakeId: string, outline: BrdOutline) =>
  authed<BrdDocumentResponse>(`/api/gact/brd/${encodeURIComponent(intakeId)}/document`, {
    method: 'POST',
    body: JSON.stringify(outline),
  })
