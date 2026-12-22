import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as data from '../data/mock'
import type { ApprovalItem, AuditEvent, Column, Person, Task, Ticket } from '../data/mock'
import * as data25 from '../data/mock25'
import type { Decision, Issue } from '../data/mock25'
import { clearSession, loadSession, saveSession, type Account, type Session } from '../api/gactAuth'

export type Theme = 'green-light' | 'high-contrast' | 'dark' | 'client-brand'
export type Track = 'Express' | 'Assured'
export type Density = 'comfortable' | 'standard' | 'compact'
export type Frequency = 'daily' | 'weekly' | 'monthly'

export interface DisplaySettings {
  theme: Theme
  density: Density
  bottomTabs: boolean
  pinApprovals: boolean
  showAiRail: boolean
  groupByStage: boolean
  textSize: number
  brightness: number
  contrast: number
  keepMenuOpen: boolean
}

export interface ReportSettings {
  frequency: Frequency
  include: { progress: boolean; cost: boolean; tokens: boolean; risks: boolean }
  recipients: string
}

export interface PlanDecision { option: string; decision: 'Go' | 'Pivot' | 'No-go'; cap?: number }

interface Toast { id: number; text: string; tone: 'green' | 'red' | 'violet' | 'blue' }

interface Store {
  user: Person
  track: Track | null
  setTrack: (t: Track) => void
  signedIn: boolean
  /** The account signed in through the GACT API, or null in prototype mode. */
  account: Account | null
  /** Menu groups the signed-in account may open. */
  modules: string[] | null
  signIn: (session: Session) => void
  signOut: () => void
  setUserId: (id: string) => void
  display: DisplaySettings
  setDisplay: (patch: Partial<DisplaySettings>) => void
  reports: ReportSettings
  setReports: (r: ReportSettings) => void
  approvals: ApprovalItem[]
  decideApproval: (id: string, status: 'approved' | 'rejected', note: string) => void
  tasks: Task[]
  moveTask: (id: string, column: Column) => void
  addTask: (t: Omit<Task, 'id'>) => void
  tickets: Ticket[]
  addTicket: (t: Omit<Ticket, 'id'>) => Ticket
  updateTicket: (id: string, patch: Partial<Ticket>) => void
  audit: AuditEvent[]
  log: (action: string, object: string, actor?: string) => void
  planDecision: PlanDecision | null
  decisions: Decision[]
  addDecision: (d: Omit<Decision, 'id' | 'by' | 'date'> & { by?: string }) => void
  issues: Issue[]
  updateIssue: (id: string, patch: Partial<Issue>) => void
  setPlanDecision: (d: PlanDecision) => void
  releaseApproved: boolean
  toasts: Toast[]
  toast: (text: string, tone?: Toast['tone']) => void
  can: (action: Permission) => boolean
}

export type Permission = 'approve' | 'seeCosts' | 'edit' | 'merge' | 'createTask'

// From PRD table 1.1, roles and permissions.
const permissions: Record<Person['role'], Permission[]> = {
  CEO: ['approve', 'seeCosts', 'edit', 'createTask'],
  'Key holder': ['seeCosts', 'edit', 'createTask'],
  Builder: ['seeCosts', 'edit', 'createTask'],
  'Business owner': ['seeCosts', 'edit', 'createTask'],
  'External developer': ['edit', 'createTask'],
  'Client viewer': [],
}

const Ctx = createContext<Store | null>(null)

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch {
    return fallback
  }
}

function now() {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

// Simple chained hash (FNV-1a) so each event depends on the one before it.
function chainHash(prev: string, payload: string) {
  let h = 0x811c9dc5
  for (const ch of prev + payload) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  const hex = h.toString(16).padStart(8, '0')
  return `${hex.slice(0, 4)}...${hex.slice(-2)}`
}

const defaultDisplay: DisplaySettings = {
  theme: 'green-light',
  density: 'standard',
  bottomTabs: true,
  pinApprovals: true,
  showAiRail: true,
  groupByStage: false,
  textSize: 100,
  brightness: 100,
  contrast: 100,
  keepMenuOpen: false,
}

const defaultReports: ReportSettings = {
  frequency: 'weekly',
  include: { progress: true, cost: true, tokens: true, risks: true },
  recipients: 'Bernard George, Janet James',
}

const ROLES: Person['role'][] = ['CEO', 'Key holder', 'Builder', 'Business owner', 'External developer', 'Client viewer']

/** The person shown in the app for an API account; the role decides what they can do. */
function personFromAccount(a: Account): Person {
  const role = (ROLES as string[]).includes(a.role) ? (a.role as Person['role']) : a.account_type === 'client' ? 'Client viewer' : a.account_type === 'developer' ? 'External developer' : 'Builder'
  const initials = a.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'GA'
  return { id: a.id, name: a.name, initials, role, title: a.title || role }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [userId, setUserIdState] = useState(() => localStorage.getItem('gact.user') ?? 'bg')
  const [display, setDisplayState] = useState<DisplaySettings>(() => load('gact.display', defaultDisplay))
  const [reports, setReportsState] = useState<ReportSettings>(() => load('gact.reports', defaultReports))
  const [approvals, setApprovals] = useState(data.approvals)
  const [tasks, setTasks] = useState(data.tasks)
  const [tickets, setTickets] = useState(data.tickets)
  const [audit, setAudit] = useState(data.auditEvents)
  const [planDecision, setPlanDecisionState] = useState<PlanDecision | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [decisions, setDecisions] = useState(data25.decisions)
  const [track, setTrackState] = useState<Track | null>(() => (localStorage.getItem('gact.track') as Track) || null)
  const [session, setSession] = useState(loadSession)
  const signedIn = session !== null
  const [issues, setIssues] = useState(data25.issues)

  const account = session?.account ?? null
  const user: Person = account ? personFromAccount(account) : data.people.find((p) => p.id === userId) ?? data.people[0]

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = display.theme
    root.dataset.density = display.density
    localStorage.setItem('gact.display', JSON.stringify(display))
  }, [display])

  const toast = useCallback((text: string, tone: Toast['tone'] = 'green') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
  }, [])

  const log = useCallback(
    (action: string, object: string, actor?: string) => {
      setAudit((prev) => {
        const who = actor ?? user.name
        const hash = chainHash(prev[0]?.hash ?? '', `${who}|${action}|${object}`)
        return [{ time: now(), actor: who, action, object, hash }, ...prev]
      })
    },
    [user.name],
  )

  // Decision register entries are written automatically by gate, plan, release and change decisions (FR-REG-02).
  const addDecision = useCallback(
    (d: Omit<Decision, 'id' | 'by' | 'date'> & { by?: string }) => {
      setDecisions((list) => {
        const n = Math.max(...list.map((x) => Number(x.id.slice(2)))) + 1
        const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
        return [{ ...d, id: `D-${String(n).padStart(3, '0')}`, by: d.by ?? user.name, date }, ...list]
      })
    },
    [user.name],
  )

  const updateIssue = useCallback((id: string, patch: Partial<Issue>) => {
    setIssues((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  }, [])

  const setTrack = useCallback((t: Track) => {
    localStorage.setItem('gact.track', t)
    setTrackState(t)
  }, [])
  const signIn = useCallback((s: Session) => {
    setSession(saveSession(s))
  }, [])
  const signOut = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  // End the session when the access token expires.
  useEffect(() => {
    if (!session) return
    const t = setTimeout(() => { clearSession(); setSession(null) }, Math.max(0, session.expiresAt - Date.now()))
    return () => clearTimeout(t)
  }, [session])

  const setUserId = useCallback((id: string) => {
    localStorage.setItem('gact.user', id)
    setUserIdState(id)
  }, [])

  const setDisplay = useCallback(
    (patch: Partial<DisplaySettings>) => {
      setDisplayState((d) => ({ ...d, ...patch }))
      log('Changed display', Object.keys(patch).join(', '))
    },
    [log],
  )

  const setReports = useCallback(
    (r: ReportSettings) => {
      setReportsState(r)
      localStorage.setItem('gact.reports', JSON.stringify(r))
      log('Saved report settings', `Frequency ${r.frequency}`)
    },
    [log],
  )

  const decideApproval = useCallback(
    (id: string, status: 'approved' | 'rejected', note: string) => {
      setApprovals((list) => list.map((a) => (a.id === id ? { ...a, status, decidedNote: note } : a)))
      const item = approvals.find((a) => a.id === id)
      addDecision({ decision: `${status === 'approved' ? 'Approve' : 'Reject'} ${item?.title ?? id}`, options: 'Approve, reject', review: item?.kind === 'release' ? '7-day live run' : 'Next gate', source: note })
      log(status === 'approved' ? 'Approved' : 'Rejected', id)
    },
    [log, approvals, addDecision],
  )

  // Live updates between open tabs (FR-COL-01). A real deployment uses a server push channel.
  const [channel] = useState(() => (typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('gact-board') : null))
  useEffect(() => {
    if (!channel) return
    channel.onmessage = (e: MessageEvent<{ type: 'move'; id: string; column: Column; by: string } | { type: 'add'; task: Task; by: string }>) => {
      const m = e.data
      if (m.type === 'move') {
        setTasks((list) => list.map((t) => (t.id === m.id ? { ...t, column: m.column } : t)))
        toast(`${m.by} moved a task to ${m.column}.`, 'blue')
      } else {
        setTasks((list) => (list.some((t) => t.id === m.task.id) ? list : [...list, m.task]))
        toast(`${m.by} created ${m.task.title}.`, 'blue')
      }
    }
    return () => { channel.onmessage = null }
  }, [channel, toast])

  const moveTask = useCallback(
    (id: string, column: Column) => {
      setTasks((list) => list.map((t) => (t.id === id ? { ...t, column } : t)))
      const t = tasks.find((x) => x.id === id)
      channel?.postMessage({ type: 'move', id, column, by: user.name })
      log('Moved task', `${t?.title ?? id} to ${column}`)
    },
    [log, tasks, channel, user.name],
  )

  const addTask = useCallback(
    (t: Omit<Task, 'id'>) => {
      const task = { ...t, id: `t${Date.now()}` }
      setTasks((list) => [...list, task])
      channel?.postMessage({ type: 'add', task, by: user.name })
      log('Created task', t.title)
    },
    [log, channel, user.name],
  )

  const addTicket = useCallback(
    (t: Omit<Ticket, 'id'>) => {
      const nextNum = 143 + tickets.length - data.tickets.length
      const ticket = { ...t, id: `T-0${nextNum}` }
      setTickets((list) => [ticket, ...list])
      log('Raised ticket', ticket.id)
      return ticket
    },
    [log, tickets.length],
  )

  const updateTicket = useCallback((id: string, patch: Partial<Ticket>) => {
    setTickets((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  }, [])

  const setPlanDecision = useCallback(
    (d: PlanDecision) => {
      setPlanDecisionState(d)
      addDecision({ decision: `${d.decision} on NMCA EEIS, ${d.option}`, options: 'Lean, standard, accelerated', review: 'G4' })
      log(`Decided ${d.decision}`, `NMCA EEIS, ${d.option}`)
    },
    [log, addDecision],
  )

  const can = useCallback((p: Permission) => permissions[user.role].includes(p), [user.role])

  const releaseApproved = approvals.find((a) => a.id === 'GACT-R-0001')?.status === 'approved'

  const value = useMemo<Store>(
    () => ({
      user, track, setTrack, signedIn, account, modules: account?.modules ?? null, signIn, signOut, setUserId, display, setDisplay, reports, setReports, approvals, decideApproval,
      tasks, moveTask, addTask, tickets, addTicket, updateTicket, audit, log,
      planDecision, setPlanDecision, releaseApproved, toasts, toast, can, decisions, addDecision, issues, updateIssue,
    }),
    [user, track, setTrack, signedIn, account, signIn, signOut, setUserId, display, setDisplay, reports, setReports, approvals, decideApproval, tasks, moveTask, addTask,
      tickets, addTicket, updateTicket, audit, log, planDecision, setPlanDecision, releaseApproved, toasts, toast, can,
      decisions, addDecision, issues, updateIssue],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
