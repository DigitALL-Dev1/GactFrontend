// Client for the GACT intake API (Gact backend/api/gact_intake.py).
// Every call sends the signed-in session's token; the server stores each intake
// under that account and the "Prove and define" module.
import { ApiError, apiRequest, loadSession } from './gactAuth'

export type IntakeTier = 'T1' | 'T2' | 'T3'
export type IntakeVoiceField = 'problem' | 'named_user' | 'business_owner'

export interface IntakeFields {
  problem?: string | null
  named_user?: string | null
  business_owner?: string | null
  gcom_objective?: string | null
  tier?: IntakeTier | null
  research_cap_usd?: number | null
  voice_fields?: IntakeVoiceField[] | null
}

export interface Intake {
  id: string
  account_id: string
  module: string
  status: 'draft' | 'submitted'
  problem: string
  named_user: string
  business_owner: string
  gcom_objective: string
  tier: IntakeTier | null
  research_cap_usd: number | null
  voice_fields: IntakeVoiceField[]
  created_at: string
  updated_at: string
  submitted_at: string | null
}

const BASE = '/api/gact/intakes'

function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = loadSession()
  if (!session) return Promise.reject(new ApiError('Sign in to save your intake.', 401))
  return apiRequest<T>(`${BASE}${path}`, { ...init, headers: { Authorization: `Bearer ${session.token}`, ...(init.headers ?? {}) } })
}

export const listIntakes = (status?: Intake['status'], limit = 50) =>
  authed<{ items: Intake[]; total: number }>(`?${new URLSearchParams({ ...(status ? { status } : {}), limit: String(limit) })}`)

export const getIntake = (id: string) => authed<Intake>(`/${encodeURIComponent(id)}`)

export const createIntake = (fields: IntakeFields, submit = false) =>
  authed<Intake>('', { method: 'POST', body: JSON.stringify({ ...fields, submit }) })

export const updateIntake = (id: string, fields: IntakeFields) =>
  authed<Intake>(`/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(fields) })

export const submitIntake = (id: string) => authed<Intake>(`/${encodeURIComponent(id)}/submit`, { method: 'POST' })

export const deleteIntake = (id: string) => authed<void>(`/${encodeURIComponent(id)}`, { method: 'DELETE' })

/** The newest draft of the signed-in account, or null when there is none. */
export async function latestDraft(): Promise<Intake | null> {
  const { items } = await listIntakes('draft', 1)
  return items[0] ?? null
}
