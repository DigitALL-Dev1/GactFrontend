// Synthetic data and shared state for the system testing screens S33 to S39 (PRD V3.0 section 4.7, FR-TST-01 to 10).
// The shared state lets the test centre (S33) see what happens on the other test screens in the same browser.
import { useSyncExternalStore } from 'react'
import type { Tone } from './mock'

export const RELEASE = '2.0.0-rc2'

/* ------------------------------------------------------------------ shared state */

export type Severity = 'High' | 'Medium' | 'Low' | 'Information'
export interface Finding { id: string; finding: string; severity: Severity; owner: string; due: string; scanner: string; open: boolean }
export interface Waiver { by: string; reason: string; date: string; covers: string[] }
export interface DrillRun { date: string; parallel: boolean; rto: number; rpo: number; steps: number[] }
export type CaseResult = 'Pass' | 'Defect' | 'Not run'
export type DefectState = 'Open' | 'Retest' | 'Closed'

export interface TestingState {
  waiver: Waiver | null
  evidenceAttached: string | null
  e2e: { decided: Record<string, 'accepted' | 'rejected'>; reruns: number; withFix: boolean }
  security: { added: Finding[]; closed: string[] }
  uat: { signed: string[]; results: Record<string, CaseResult>; defects: Record<string, DefectState>; added: UatDefect[] }
  dr: { runs: DrillRun[]; rcaOpened: string | null }
  a11y: { tokenFixed: boolean; rerun: boolean; checklist: Record<string, boolean>; defects: string[] }
}

const KEY = 'gact.testing.v3'
const initial: TestingState = {
  waiver: null,
  evidenceAttached: null,
  e2e: { decided: {}, reruns: 0, withFix: false },
  security: { added: [], closed: [] },
  uat: { signed: [], results: {}, defects: {}, added: [] },
  dr: { runs: [], rcaOpened: null },
  a11y: { tokenFixed: false, rerun: false, checklist: {}, defects: [] },
}

function loadState(): TestingState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initial
    const saved = JSON.parse(raw) as Partial<TestingState>
    return {
      ...initial,
      ...saved,
      e2e: { ...initial.e2e, ...saved.e2e },
      security: { ...initial.security, ...saved.security },
      uat: { ...initial.uat, ...saved.uat },
      dr: { ...initial.dr, ...saved.dr },
      a11y: { ...initial.a11y, ...saved.a11y },
    }
  } catch {
    return initial
  }
}

let state: TestingState = loadState()
const listeners = new Set<() => void>()

export function setTesting(fn: (s: TestingState) => TestingState) {
  state = fn(state)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked */ }
  listeners.forEach((l) => l())
}

export function resetTesting() { setTesting(() => initial) }

export function useTesting(): TestingState {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l) } },
    () => state,
    () => state,
  )
}

export function today() {
  return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/* ------------------------------------------------------------------ S34 performance */

export const perfUsers = [10, 20, 30, 35, 40, 60, 90, 120, 140]
export const perfP50 = [0.12, 0.15, 0.18, 0.2, 0.24, 0.3, 0.38, 0.62, 1.18]
export const perfP95 = [0.22, 0.28, 0.4, 0.52, 0.82, 0.92, 0.98, 1.38, 2.3]
export const perfThroughput = [42, 81, 118, 160, 196, 230, 248, 251, 214]
export const NFR_P95 = 1

export type PerfKind = 'heavy' | 'light'
export interface Scenario { id: string; name: string; kind: PerfKind; detail: string; result: string; tone: Tone; minutes: number }
export const scenarios: Scenario[] = [
  { id: 'load', name: 'Load, 40 users, 30 min', kind: 'heavy', detail: 'p95 0.82 s, errors 0.3%', result: 'Pass', tone: 'green', minutes: 30 },
  { id: 'stress', name: 'Stress to break', kind: 'heavy', detail: 'Breaks at 140 users', result: 'Known', tone: 'blue', minutes: 20 },
  { id: 'spike', name: 'Spike, 10 to 120', kind: 'heavy', detail: 'Recovers in 40 s', result: 'Pass', tone: 'green', minutes: 10 },
  { id: 'soak', name: 'Soak, 4 hours', kind: 'heavy', detail: 'Memory up 6% an hour', result: 'Watch', tone: 'amber', minutes: 240 },
  { id: 'phone', name: 'Phone on 3G', kind: 'light', detail: '1.7 s, page 280 KB', result: 'Pass', tone: 'green', minutes: 2 },
  { id: 'smoke', name: 'Light check, 5 users', kind: 'light', detail: 'p95 0.31 s, no errors', result: 'Pass', tone: 'green', minutes: 3 },
]

export const perfTargets = [
  { measure: 'p50 response, 40 users', measured: '0.24 s', target: '0.5 s', ok: true },
  { measure: 'p95 response, 40 users', measured: '0.82 s', target: '1 s', ok: true },
  { measure: 'Throughput at 40 users', measured: '196 a second', target: '150 a second', ok: true },
  { measure: 'Error rate', measured: '0.3%', target: '1%', ok: true },
  { measure: 'VPS2 CPU, peak', measured: '71%', target: '80%', ok: true },
  { measure: 'Memory growth, soak', measured: '6% an hour', target: '2% an hour', ok: false },
]

export const perfResources = [
  { label: 'API CPU', value: 92, note: 'Limit at 140 users' },
  { label: 'DB CPU', value: 48, note: 'Headroom' },
  { label: 'Memory', value: 64, note: 'RQ worker grows' },
  { label: 'DB conns', value: 55, note: '22 of 40' },
]

export const previousRun = { name: '2.0.0-rc1, 11 Dec', p95: '1.04 s', breaking: 110, throughput: 202, errors: '0.9%' }

/* ------------------------------------------------------------------ S35 security */

export const scanners = [
  { id: 'static', name: 'Static analysis', sub: 'Python and TypeScript', active: false },
  { id: 'deps', name: 'Dependencies and SBOM', sub: '412 components', active: false },
  { id: 'secrets', name: 'Secrets scan', sub: 'Repository and images', active: false },
  { id: 'image', name: 'Container images', sub: '5 images', active: false },
  { id: 'dast-p', name: 'DAST passive', sub: 'VPS2 and VPS1', active: false },
  { id: 'dast-a', name: 'DAST active', sub: 'VPS2 only, refused on VPS1', active: true },
] as const

const infoNames = ['Server banner shows version', 'Cookie without SameSite on static asset', 'Long cache on font', 'Robots file lists admin path', 'Missing Permissions-Policy entry']
const lowNames = ['Verbose error page', 'Autocomplete on search field', 'Missing referrer policy on export', 'Old TLS cipher offered on mirror', 'Debug header in staging', 'Unused port open on VPS2', 'Weak ETag', 'Clickjacking header on help page', 'Session timeout 9 hours']

export const baseFindings: Finding[] = [
  { id: 'SEC-031', finding: 'Outdated image base', severity: 'Medium', owner: 'Janet James', due: '19 Dec', scanner: 'Container images', open: true },
  { id: 'SEC-029', finding: 'Library with known issue', severity: 'Medium', owner: 'Zain Israr', due: '19 Dec', scanner: 'Dependencies and SBOM', open: true },
  { id: 'SEC-027', finding: 'Missing header on upload', severity: 'Medium', owner: 'Zain Israr', due: '22 Dec', scanner: 'DAST active', open: true },
  { id: 'SEC-025', finding: 'Library with known issue', severity: 'Medium', owner: 'Zain Israr', due: '22 Dec', scanner: 'Dependencies and SBOM', open: true },
  ...lowNames.map((n, i): Finding => ({ id: `SEC-0${24 - i}`, finding: n, severity: 'Low', owner: 'Zain Israr', due: '29 Dec', scanner: i % 2 ? 'DAST passive' : 'Static analysis', open: true })),
  ...Array.from({ length: 15 }, (_, i): Finding => ({ id: `SEC-I${String(i + 1).padStart(2, '0')}`, finding: infoNames[i % infoNames.length], severity: 'Information', owner: 'Janet James', due: 'No date', scanner: 'DAST passive', open: true })),
]

export interface Threat { id: string; threat: string; control: string; test: string }
export const stride: { category: string; threats: Threat[] }[] = [
  { category: 'Spoofing', threats: [
    { id: 'T-01', threat: 'Stolen Google session', control: 'Short sessions, device check', test: 'E2E session expiry' },
    { id: 'T-02', threat: 'Forged webhook from GitHub', control: 'Signed webhook secret', test: 'Contract test, bad signature' },
    { id: 'T-03', threat: 'Fake agent token', control: 'Scoped tokens, 24 h life', test: 'API test, expired token' },
    { id: 'T-04', threat: 'Phished CEO approval', control: 'Approval needs second factor', test: 'E2E approve release' },
  ] },
  { category: 'Tampering', threats: [
    { id: 'T-05', threat: 'Edited audit event', control: 'Chained hash on events', test: 'Unit test, broken chain' },
    { id: 'T-06', threat: 'Changed release digest', control: 'Digest pinned in record', test: 'Release smoke' },
    { id: 'T-07', threat: 'Direct push to main', control: 'Branch protection, revert', test: 'Repository policy test' },
  ] },
  { category: 'Repudiation', threats: [
    { id: 'T-08', threat: 'Denied approval', control: 'Signed decision register', test: 'E2E decision entry' },
    { id: 'T-09', threat: 'Denied agent action', control: 'Agent run log with engine', test: 'Unit test, run log' },
  ] },
  { category: 'Information disclosure', threats: [
    { id: 'T-10', threat: 'Costs seen by viewer', control: 'Role permissions', test: 'E2E role matrix' },
    { id: 'T-11', threat: 'Secret in repository', control: 'Secrets scan blocks merge', test: 'Secrets scan' },
    { id: 'T-12', threat: 'Real data in test', control: 'Synthetic data only', test: 'Data scan on fixtures' },
    { id: 'T-13', threat: 'Verbose errors', control: 'Generic error page', test: 'DAST passive' },
  ] },
  { category: 'Denial of service', threats: [
    { id: 'T-14', threat: 'Burst on API', control: 'Rate limit at proxy', test: 'Spike scenario S34' },
    { id: 'T-15', threat: 'Large upload', control: 'Size cap 25 MB', test: 'API test, big file' },
    { id: 'T-16', threat: 'Runaway agent spend', control: 'Token caps per run', test: 'Unit test, cap reached' },
  ] },
  { category: 'Elevation of privilege', threats: [
    { id: 'T-17', threat: 'Builder approves release', control: 'Approve only for CEO', test: 'E2E role matrix' },
    { id: 'T-18', threat: 'Container escape', control: 'Rootless, read-only images', test: 'Image scan' },
  ] },
]

/* ------------------------------------------------------------------ S36 end to end */

export type DevResult = 'Pass' | 'Fail' | 'Flaky' | 'Not built'
export interface Journey { id: string; journey: string; fr: string; desktop: DevResult; phone: DevResult; time: string; cause?: string }
export const journeys: Journey[] = [
  { id: 'j1', journey: 'Approve release', fr: 'FR-REL-02', desktop: 'Pass', phone: 'Pass', time: '38 s' },
  { id: 'j2', journey: 'Intake by voice', fr: 'FR-PRV-01', desktop: 'Pass', phone: 'Pass', time: '51 s' },
  { id: 'j3', journey: 'Pipeline view', fr: 'FR-DEV-01', desktop: 'Fail', phone: 'Fail', time: '25 s', cause: 'Timeout fixed by P-0220' },
  { id: 'j4', journey: 'Solve for budget', fr: 'FR-INV-06', desktop: 'Pass', phone: 'Pass', time: '22 s' },
  { id: 'j5', journey: 'Ping make task', fr: 'FR-MSG-03', desktop: 'Pass', phone: 'Flaky', time: '19 s', cause: 'Passed and failed on commit 4be81c2' },
  { id: 'j6', journey: 'Screen approve', fr: 'FR-DEF-09', desktop: 'Pass', phone: 'Pass', time: '33 s' },
  { id: 'j7', journey: 'Restore panel', fr: 'FR-UX-04', desktop: 'Fail', phone: 'Pass', time: '8 s', cause: 'Intermittent, focus race' },
  { id: 'j8', journey: 'Why on a value', fr: 'FR-UX-12', desktop: 'Pass', phone: 'Pass', time: '12 s' },
  { id: 'j9', journey: 'Meeting to tasks', fr: 'FR-GCOM-05', desktop: 'Pass', phone: 'Pass', time: '46 s' },
  { id: 'j10', journey: 'Alert to troubleshooter', fr: 'FR-DEV-11', desktop: 'Pass', phone: 'Pass', time: '17 s' },
  { id: 'j11', journey: 'Read last 7 days offline', fr: 'FR-ARC-07', desktop: 'Not built', phone: 'Not built', time: '', cause: 'FR planned for 2.1, journey written and waiting' },
]
export const JOURNEYS_TOTAL = 64

export interface VisualChange { id: string; screen: string; area: string; detail: string; matchesBaseline: boolean }
export const visualChanges: VisualChange[] = [
  { id: 'v1', screen: 'S45 Project dashboard', area: 'Chart card', detail: 'Plan line label "Plan 70%" added to the burn chart', matchesBaseline: true },
  { id: 'v2', screen: 'S45 Project dashboard', area: 'Right column', detail: 'Status chips stacked vertically, 12 px narrower', matchesBaseline: false },
]

/* ------------------------------------------------------------------ S37 UAT */

export interface Owner { id: string; name: string; role: string; total: number; accepted: number; area?: string }
export const owners: Owner[] = [
  { id: 'bg', name: 'Bernard George', role: 'CEO', total: 50, accepted: 31 },
  { id: 'jj', name: 'Janet James', role: 'Key holder', total: 28, accepted: 28 },
  { id: 'zi', name: 'Zain Israr', role: 'Builder', total: 21, accepted: 21 },
  { id: 'jh', name: 'Jahir Hussain', role: 'Builder', total: 20, accepted: 20 },
  { id: 'je', name: 'Julie Emerald', role: 'Business owner', total: 10, accepted: 4, area: 'ledger' },
]
export const BR_TOTAL = owners.reduce((s, o) => s + o.total, 0)

export interface UatCase { id: string; name: string; br: string; tester: string; result: CaseResult; defect?: string }
export const uatCases: UatCase[] = [
  { id: 'c1', name: 'Approve a release', br: 'BR-REL-002', tester: 'Bernard George', result: 'Pass' },
  { id: 'c2', name: 'Set target, solve', br: 'BR-INV-006', tester: 'Bernard George', result: 'Pass' },
  { id: 'c3', name: 'Read cost ledger', br: 'BR-PMO-004', tester: 'Julie Emerald', result: 'Defect', defect: 'BUG-0142' },
  { id: 'c4', name: 'Approve a screen', br: 'BR-DEF-009', tester: 'Janet James', result: 'Pass' },
  { id: 'c5', name: 'Confirm NFR targets', br: 'BR-ARC-007', tester: 'Bernard George', result: 'Pass' },
  { id: 'c6', name: 'Voice project brief', br: 'BR-UX-008', tester: 'Bernard George', result: 'Defect', defect: 'BUG-0139' },
  { id: 'c7', name: 'Ping acknowledge', br: 'BR-MSG-006', tester: 'Zain Israr', result: 'Pass' },
  { id: 'c8', name: 'Export month ledger', br: 'BR-PMO-005', tester: 'Julie Emerald', result: 'Not run' },
  { id: 'c9', name: 'Board pack email', br: 'BR-PMO-008', tester: 'Bernard George', result: 'Not run' },
]

export interface UatDefect { id: string; title: string; severity: 'High' | 'Medium'; owner: string; state: DefectState; note: string; caseId?: string }
export const uatDefects: UatDefect[] = [
  { id: 'BUG-0142', title: 'Ledger currency', severity: 'High', owner: 'Zain Israr', state: 'Open', note: 'Currency column missing', caseId: 'c3' },
  { id: 'BUG-0139', title: 'Voice pause', severity: 'Medium', owner: 'Zain Israr', state: 'Retest', note: 'Fixed in rc3', caseId: 'c6' },
  { id: 'BUG-0137', title: 'Board pack date', severity: 'High', owner: 'Janet James', state: 'Open', note: 'Date shows US format' },
]

/** Pending BRs per owner. Ready ones can be signed now by their owner; the rest wait on cases or defects. */
export interface PendingBr { br: string; owner: string; title: string; cases: string[] }
const genericBr = (owner: string, prefix: string, n: number, start: number): PendingBr[] =>
  Array.from({ length: n }, (_, i) => ({ br: `${prefix}-${String(start + i).padStart(3, '0')}`, owner, title: 'All cases passed on synthetic data', cases: [] }))
export const pendingBrs: PendingBr[] = [
  { br: 'BR-REL-002', owner: 'bg', title: 'Approve a release', cases: ['c1'] },
  { br: 'BR-INV-006', owner: 'bg', title: 'Set target and solve', cases: ['c2'] },
  { br: 'BR-ARC-007', owner: 'bg', title: 'Confirm NFR targets', cases: ['c5'] },
  { br: 'BR-UX-008', owner: 'bg', title: 'Voice project brief', cases: ['c6'] },
  { br: 'BR-PMO-008', owner: 'bg', title: 'Board pack email', cases: ['c9'] },
  ...genericBr('bg', 'BR-GCM', 14, 20),
  { br: 'BR-PMO-004', owner: 'je', title: 'Read cost ledger', cases: ['c3'] },
  { br: 'BR-PMO-005', owner: 'je', title: 'Export month ledger', cases: ['c8'] },
  ...genericBr('je', 'BR-PMO', 4, 10),
]

/* ------------------------------------------------------------------ S38 resilience */

export const drillSteps = [
  { step: 'Detect and alert', hours: 0.1 },
  { step: 'Decide to restore', hours: 0.3 },
  { step: 'Provision server', hours: 1.1 },
  { step: 'Restore database', hours: 1.6 },
  { step: 'Restore Ping media', hours: 1.4 },
  { step: 'Verify and switch DNS', hours: 0.6 },
]
export const NFR_RTO = 4
export const NFR_RPO = 24
export const drScenarios = [
  { scenario: 'Full VPS1 loss', method: 'Restore to new server on VPS2', result: 'Missed', tone: 'red' as Tone, measured: '5.2 h', target: '4 h' },
  { scenario: 'Database corruption', method: 'Point in time restore', result: 'Pass', tone: 'green' as Tone, measured: '48 min', target: '4 h' },
  { scenario: 'GitHub down', method: 'Switch to Gitea mirror', result: 'Pass', tone: 'green' as Tone, measured: '12 min', target: '1 h' },
  { scenario: 'Cloudflare API down', method: 'Records unchanged, alert', result: 'Pass', tone: 'green' as Tone, measured: '0', target: 'No outage' },
  { scenario: 'Google sign-in down', method: 'Break-glass local admin', result: 'Planned', tone: 'grey' as Tone, measured: '', target: '1 h' },
]
export const drSchedule = [
  { what: 'Retest full loss', when: 'After parallel restore, 19 Dec', state: 'Next', tone: 'blue' as Tone },
  { what: 'Before go-live', when: 'Full drill, signed by Janet James', state: 'Required', tone: 'amber' as Tone },
  { what: 'Quarterly', when: 'First working Monday of the quarter', state: 'Planned', tone: 'grey' as Tone },
  { what: 'Backups checked', when: 'Nightly restore of one table', state: 'Daily', tone: 'green' as Tone },
]

/* ------------------------------------------------------------------ S39 accessibility */

export const a11yColumns = ['GREEN Light', 'High contrast', 'Dark', 'Client brand', 'Keyboard', 'Screen reader'] as const
export const a11yScreens = ['S03 Portfolio', 'S04 Approval inbox', 'S18 Screen designer', 'S20 Plan options', 'S45 Project dashboard', 'S22 Live build', 'S50 GCOM Ping', 'S09 Architecture studio', 'S33 System test centre', 'S34 Performance']
export const a11yFailures: Record<string, string> = {
  'S20 Plan options|Dark': 'Muted text 3.9 to 1 on option cards, needs 4.5 to 1 (WCAG 1.4.3)',
  'S22 Live build|Dark': 'Muted text 3.9 to 1 in the log panel, needs 4.5 to 1 (WCAG 1.4.3)',
}
export const SCREENS_TOTAL = 50

export const manualChecklist = [
  { id: 'k1', group: 'Keyboard', item: 'Every control reachable with Tab in a sensible order' },
  { id: 'k2', group: 'Keyboard', item: 'Focus is always visible (WCAG 2.4.7, 2.4.11)' },
  { id: 'k3', group: 'Keyboard', item: 'No keyboard trap; Esc closes dialogs and maximised panels' },
  { id: 'k4', group: 'Keyboard', item: 'Skip to content link on every screen' },
  { id: 'k5', group: 'Keyboard', item: 'Drag actions have a single-pointer alternative (WCAG 2.5.7)' },
  { id: 'r1', group: 'Screen reader', item: 'One h1 per screen and headings in order (NVDA, VoiceOver)' },
  { id: 'r2', group: 'Screen reader', item: 'Every field has a label read aloud' },
  { id: 'r3', group: 'Screen reader', item: 'Toasts and errors announced through live regions' },
  { id: 'r4', group: 'Screen reader', item: 'Charts have a text alternative' },
  { id: 'r5', group: 'Screen reader', item: 'Tables read with column headers; cards on phones keep labels' },
]
export const checklistDoneAtStart = ['k1', 'k2', 'k3', 'k4', 'r1', 'r2', 'r3', 'r4']

export const browserMatrix = [
  { device: 'Chrome, desktop', group: 'Browser', result: 'Pass', tone: 'green' as Tone, note: 'Latest two' },
  { device: 'Edge, desktop', group: 'Browser', result: 'Pass', tone: 'green' as Tone, note: 'Latest two' },
  { device: 'Firefox, desktop', group: 'Browser', result: 'Pass', tone: 'green' as Tone, note: 'Latest two' },
  { device: 'Safari, Mac', group: 'Browser', result: 'Pass', tone: 'green' as Tone, note: 'Latest' },
  { device: 'Chrome, Android 13 and 14', group: 'Device', result: 'Pass', tone: 'green' as Tone, note: 'Field phones' },
  { device: 'Samsung Internet', group: 'Browser', result: 'Pass', tone: 'green' as Tone, note: 'Latest' },
  { device: 'Android 9 phone', group: 'Device', result: 'Voice card', tone: 'amber' as Tone, note: 'Outside matrix' },
]
export const screenGroups = ['Home and portfolio', 'Define and design', 'Architecture', 'Build', 'Verify and test', 'GCOM']

/* ------------------------------------------------------------------ S33 derived readiness */

export interface Cell { label: string; tone: Tone }
export interface TypeRow { type: string; c1: Cell; c2: Cell; vps1: Cell; screen: string; to: string; owner: string; env: string; gate: string; detail?: string[] }
export interface Nfr { id: string; name: string; target: string; measured: string; ok: boolean; to: string }
export interface Blocker { key: string; title: string; sub: string; tag: 'Blocks' | 'Fix' | 'In progress'; to: string }

const P: Cell = { label: 'Pass', tone: 'green' }
const NN: Cell = { label: 'Not needed', tone: 'grey' }
const W: Cell = { label: 'Waiting', tone: 'grey' }
const passed = (c: Cell) => c.label === 'Pass' || c.label === 'Not needed'

export const NFR_TOTAL = 40

export function e2eStatus(s: TestingState) {
  const rows = journeysNow(s)
  const failing = rows.filter((j) => j.desktop === 'Fail' || j.phone === 'Fail').length
  const awaiting = visualChanges.filter((v) => !s.e2e.decided[v.id]).length
  const rejected = visualChanges.filter((v) => s.e2e.decided[v.id] === 'rejected').length
  return { rows, failing, awaiting, rejected, pass: failing === 0 && awaiting === 0 && rejected === 0 }
}

/** Journey results after reruns: an intermittent result that passes on rerun becomes Flaky and still counts. */
export function journeysNow(s: TestingState): Journey[] {
  return journeys.map((j) => {
    if (s.e2e.reruns === 0) return j
    if (j.id === 'j7') return { ...j, desktop: 'Flaky', cause: 'Failed then passed on the same commit; marked flaky, still counted' }
    if (j.id === 'j3' && s.e2e.withFix) return { ...j, desktop: 'Pass', phone: 'Pass', time: '21 s', cause: 'Passes on commit with P-0220' }
    return j
  })
}

export function securityStatus(s: TestingState) {
  const all = [...baseFindings, ...s.security.added].map((f) => ({ ...f, open: f.open && !s.security.closed.includes(f.id) }))
  const open = all.filter((f) => f.open)
  const high = open.filter((f) => f.severity === 'High').length
  return { all, open, high }
}

export function uatStatus(s: TestingState) {
  const results = (c: UatCase): CaseResult => s.uat.results[c.id] ?? c.result
  const defectState = (d: UatDefect): DefectState => s.uat.defects[d.id] ?? d.state
  const signedFor = (o: Owner) => pendingBrs.filter((b) => b.owner === o.id && s.uat.signed.includes(b.br)).length
  const accepted = owners.reduce((sum, o) => sum + o.accepted + signedFor(o), 0)
  return { results, defectState, signedFor, accepted, pct: Math.round((accepted / BR_TOTAL) * 100) }
}

export function drStatus(s: TestingState) {
  const last = s.dr.runs[s.dr.runs.length - 1]
  const rto = last ? last.rto : 5.2
  const rpo = last ? last.rpo : 6
  return { last, rto, rpo, ok: rto <= NFR_RTO && rpo <= NFR_RPO }
}

export function a11yStatus(s: TestingState) {
  const fixed = s.a11y.tokenFixed && s.a11y.rerun
  const issues = fixed ? 0 : Object.keys(a11yFailures).length
  const checklistDone = manualChecklist.filter((c) => s.a11y.checklist[c.id] ?? checklistDoneAtStart.includes(c.id)).length
  return { issues, fixed, checklistDone, checklistComplete: checklistDone === manualChecklist.length }
}

export function readiness(s: TestingState) {
  const e2e = e2eStatus(s)
  const sec = securityStatus(s)
  const uat = uatStatus(s)
  const dr = drStatus(s)
  const a11y = a11yStatus(s)

  const rows: TypeRow[] = [
    { type: 'Unit', c1: P, c2: P, vps1: NN, screen: 'S27', to: '/dev', owner: 'Zain Israr', env: 'Runner on VPS2', gate: 'Merge' },
    { type: 'Integration and contract', c1: P, c2: P, vps1: NN, screen: 'S33', to: '/test', owner: 'Zain Israr', env: 'VPS2', gate: 'Merge',
      detail: ['14 interfaces in the architecture, 14 with at least one contract test', 'Every contract test ran in cycle 1 and cycle 2', 'Newest: GitHub webhook, bad signature refused'] },
    { type: 'End-to-end and regression', c1: P, c2: e2e.pass ? P : { label: e2e.failing ? `${e2e.failing} failing` : `${e2e.awaiting + e2e.rejected} visual open`, tone: 'amber' }, vps1: e2e.pass ? { label: 'Smoke ready', tone: 'blue' } : W, screen: 'S36', to: '/test/e2e', owner: 'Jahir Hussain', env: 'VPS2, desktop and phone', gate: 'Release candidate' },
    { type: 'Performance and load', c1: P, c2: P, vps1: { label: 'Light only', tone: 'grey' }, screen: 'S34', to: '/test/performance', owner: 'Janet James', env: 'VPS2 only', gate: 'Release candidate' },
    { type: 'Security', c1: P, c2: sec.high ? { label: `${sec.high} high`, tone: 'red' } : P, vps1: { label: 'Passive only', tone: 'grey' }, screen: 'S35', to: '/test/security', owner: 'Janet James', env: 'VPS2, passive on VPS1', gate: 'Release candidate' },
    { type: 'Accessibility', c1: a11y.issues ? { label: `${a11y.issues} issues`, tone: 'red' } : P, c2: a11y.issues ? W : a11y.checklistComplete ? P : { label: 'Checklist open', tone: 'amber' }, vps1: NN, screen: 'S39', to: '/test/accessibility', owner: 'Jahir Hussain', env: 'VPS2, four themes', gate: 'Release candidate' },
    { type: 'Compatibility', c1: P, c2: P, vps1: NN, screen: 'S39', to: '/test/accessibility', owner: 'Jahir Hussain', env: 'Browser farm', gate: 'Release candidate' },
    { type: 'Resilience and DR', c1: dr.ok ? P : { label: 'Fail', tone: 'red' }, c2: dr.ok ? P : W, vps1: NN, screen: 'S38', to: '/test/resilience', owner: 'Janet James', env: 'VPS2', gate: 'Go-live' },
    { type: 'Data migration', c1: NN, c2: NN, vps1: NN, screen: 'S33', to: '/test', owner: 'None', env: 'None', gate: 'Release',
      detail: ['No migration in this release: GACT 2.0 starts on an empty database', 'When a migration exists: counts, checksums and a reconciliation report are required', 'A rollback must be rehearsed before release'] },
    { type: 'UAT', c1: uat.accepted === BR_TOTAL ? P : { label: 'Running', tone: 'blue' }, c2: uat.accepted === BR_TOTAL ? P : W, vps1: NN, screen: 'S37', to: '/test/uat', owner: 'Bernard George', env: 'VPS2, synthetic data', gate: 'Go-live' },
    { type: 'Network suite', c1: P, c2: P, vps1: W, screen: 'S40', to: '/verify', owner: 'Janet James', env: 'VPS2, passive on VPS1', gate: 'Release candidate' },
    { type: 'Static analysis and lint', c1: P, c2: P, vps1: NN, screen: 'S35', to: '/test/security', owner: 'Zain Israr', env: 'Runner on VPS2', gate: 'Merge' },
    { type: 'Smoke after release', c1: P, c2: P, vps1: W, screen: 'S41', to: '/release', owner: 'Janet James', env: 'VPS1, light', gate: 'Day 0' },
  ]

  const nfrs: Nfr[] = [
    { id: 'NFR-001', name: 'p95 response at 40 users', target: '1 s', measured: '0.82 s', ok: true, to: '/test/performance' },
    { id: 'NFR-003', name: 'Error rate under load', target: '1%', measured: '0.3%', ok: true, to: '/test/performance' },
    { id: 'NFR-014', name: 'Recovery time', target: `${NFR_RTO} h`, measured: `${dr.rto} h`, ok: dr.rto <= NFR_RTO, to: '/test/resilience' },
    { id: 'NFR-015', name: 'Recovery point', target: `${NFR_RPO} h`, measured: `${dr.rpo} h`, ok: dr.rpo <= NFR_RPO, to: '/test/resilience' },
    { id: 'NFR-022', name: 'Contrast 4.5 to 1 in every theme', target: '0 screens below', measured: a11y.issues ? `${a11y.issues} screens below` : '0 screens below', ok: a11y.issues === 0, to: '/test/accessibility' },
    { id: 'NFR-027', name: 'High security findings', target: '0', measured: String(sec.high), ok: sec.high === 0, to: '/test/security' },
  ]
  const nfrMiss = nfrs.filter((n) => !n.ok)
  const nfrPct = Math.round(((NFR_TOTAL - nfrMiss.length) / NFR_TOTAL) * 100)

  const typesPassed = rows.filter((r) => passed(r.c1) && passed(r.c2)).length
  const typesPct = Math.round((typesPassed / rows.length) * 100)

  const blockers: Blocker[] = [
    ...nfrMiss.map((n): Blocker => ({ key: n.id, title: `${n.name}: ${n.measured}`, sub: `${n.id}, target ${n.target}`, tag: 'Blocks', to: n.to })),
    ...rows.filter((r) => !(passed(r.c1) && passed(r.c2)) && r.type !== 'UAT').map((r): Blocker => {
      const failed = [r.c1, r.c2].find((c) => !passed(c) && c.label !== 'Waiting') ?? r.c2
      return { key: `type:${r.type}`, title: `${r.type}: ${failed.label}`, sub: `Cycle ${passed(r.c1) ? 2 : 1}, ${r.screen}`, tag: failed.tone === 'red' ? 'Blocks' : 'Fix', to: r.to }
    }),
    ...(uat.accepted < BR_TOTAL ? [{ key: 'type:UAT', title: `UAT ${uat.pct} per cent`, sub: 'Owners signing', tag: 'In progress' as const, to: '/test/uat' }] : []),
  ]

  const covered = (b: Blocker) => !!s.waiver && s.waiver.covers.includes(b.key)
  const open = blockers.filter((b) => !covered(b))
  return {
    rows, nfrs, nfrPct, nfrMiss, typesPassed, typesPct, uatPct: uat.pct, blockers, open,
    ready: open.length === 0,
    overall: Math.round((nfrPct + typesPct + uat.pct) / 3),
    covered,
  }
}
