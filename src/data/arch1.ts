// Synthetic data for the architecture screens S08 to S12 (PRD V3.0, section 4.3 and FR-ARC-01 to 17).
import { useEffect, useState } from 'react'
import type { Tone } from './mock'

/** Small persisted state shared by S08 to S12 (mode, adopted option, confirmed drivers). */
export function usePersisted<T>(key: string, initial: T): [T, (v: T) => void] {
  const storageKey = `gact.arch.${key}`
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) setValue(JSON.parse(e.newValue) as T)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])
  const set = (v: T) => {
    setValue(v)
    localStorage.setItem(storageKey, JSON.stringify(v))
  }
  return [value, set]
}

/* ------------------------------------------------------------------ S08 NFR catalogue */

export const NFR_CATEGORIES = [
  'Performance', 'Capacity', 'Availability', 'Recovery', 'Security', 'Accessibility',
  'AI quality', 'Cost', 'Usability', 'Maintainability', 'Compliance', 'Observability',
] as const
export type NfrCategory = (typeof NFR_CATEGORIES)[number]

export type NfrState = 'Pass' | 'Outside' | 'Planned' | 'No test'

export interface Nfr {
  id: string
  name: string
  category: NfrCategory
  metric: string
  target: string
  from: string
  method: string
  test: string | null
  owner: string
  measured: string | null
  /** Result against target once measured. */
  result: 'pass' | 'outside' | null
  /** Parameter rule that set the target, if any. */
  rule?: string
}

export function nfrState(n: Nfr): NfrState {
  if (!n.test) return 'No test'
  if (!n.measured || n.result === null) return 'Planned'
  return n.result === 'pass' ? 'Pass' : 'Outside'
}
export const stateTone: Record<NfrState, Tone> = { Pass: 'green', Outside: 'red', Planned: 'grey', 'No test': 'amber' }

export const nfrSeed: Nfr[] = [
  { id: 'NFR-001', name: 'Page time', category: 'Performance', metric: 'p95 page response', target: 'p95 under 1 s', from: 'Peak 40', method: 'k6 load run, 40 virtual users', test: 'PERF-01', owner: 'Zain Israr', measured: '0.82 s', result: 'pass', rule: 'R-PERF-01' },
  { id: 'NFR-002', name: 'API time', category: 'Performance', metric: 'p95 API response', target: 'p95 under 400 ms', from: 'Peak 40', method: 'k6 API scenario', test: 'PERF-02', owner: 'Zain Israr', measured: '310 ms', result: 'pass' },
  { id: 'NFR-004', name: 'Phone load', category: 'Performance', metric: 'First load on slowest network', target: 'Under 2 s on 3G', from: 'Network', method: 'Lighthouse, throttled 3G', test: 'PERF-03', owner: 'Zain Israr', measured: '1.7 s', result: 'pass', rule: 'R-NET-01' },
  { id: 'NFR-009', name: 'Capacity', category: 'Capacity', metric: 'Concurrent users and builds', target: '40 at once, 6 builds', from: 'Peak 40', method: 'Soak test, 2 hours', test: 'LOAD-02', owner: 'Janet James', measured: '120 ok', result: 'pass', rule: 'R-CAP-01' },
  { id: 'NFR-010', name: 'Storage growth', category: 'Capacity', metric: 'Disk headroom at 12 months', target: 'Over 30% free', from: 'Growth 30%', method: 'Capacity model', test: 'CAP-01', owner: 'Janet James', measured: '52% free', result: 'pass' },
  { id: 'NFR-012', name: 'Availability', category: 'Availability', metric: 'Monthly availability', target: '99.5% monthly', from: 'Downtime 4 h', method: 'Outside probe every minute', test: 'MON-01', owner: 'Janet James', measured: null, result: null, rule: 'R-AV-01' },
  { id: 'NFR-014', name: 'Recovery time', category: 'Recovery', metric: 'Time to restore service', target: '4 hours', from: 'Downtime 4 h', method: 'Restore drill on VPS2', test: 'DR-01', owner: 'Janet James', measured: '5.2 h', result: 'outside', rule: 'R-RTO-01' },
  { id: 'NFR-015', name: 'Recovery point', category: 'Recovery', metric: 'Most data lost', target: '24 hours', from: 'Data loss', method: 'Backup age check', test: 'DR-02', owner: 'Janet James', measured: '6 h', result: 'pass', rule: 'R-RPO-01' },
  { id: 'NFR-018', name: 'Security', category: 'Security', metric: 'High findings open', target: 'No high findings', from: 'Class D2', method: 'Semgrep, ZAP, Trivy', test: 'SEC-01 to 05', owner: 'Janet James', measured: '0 high', result: 'pass', rule: 'R-SEC-01' },
  { id: 'NFR-019', name: 'Secrets', category: 'Security', metric: 'Secrets in agent workspaces', target: 'None', from: 'Class D2', method: 'gitleaks on every pull request', test: 'SEC-06', owner: 'Janet James', measured: '0', result: 'pass' },
  { id: 'NFR-022', name: 'Accessibility', category: 'Accessibility', metric: 'WCAG 2.2 AA issues', target: 'WCAG 2.2 AA', from: 'Baseline', method: 'axe and manual screen reader pass', test: 'A11Y-01', owner: 'Zain Israr', measured: '2 issues', result: 'outside' },
  { id: 'NFR-023', name: 'Keyboard', category: 'Accessibility', metric: 'Screens fully usable by keyboard', target: 'All 60 screens', from: 'Baseline', method: 'Playwright keyboard journeys', test: 'A11Y-02', owner: 'Zain Israr', measured: '58 of 60', result: 'outside' },
  { id: 'NFR-031', name: 'AI drafts', category: 'AI quality', metric: 'Drafts accepted without rework', target: '90% accepted', from: 'Baseline', method: 'Evaluation set of 200 drafts', test: 'AI-EVAL-02', owner: 'Bernard George', measured: '93%', result: 'pass' },
  { id: 'NFR-032', name: 'AI sources', category: 'AI quality', metric: 'Claims with a linked source', target: '100%', from: 'Baseline', method: 'Source link checker', test: 'AI-EVAL-03', owner: 'Bernard George', measured: '99.6%', result: 'outside' },
  { id: 'NFR-040', name: 'AI cost', category: 'Cost', metric: 'Token spend against cap', target: 'Under project cap', from: 'Budget', method: 'Cost ledger daily', test: 'COST-01', owner: 'Bernard George', measured: '53%', result: 'pass' },
  { id: 'NFR-041', name: 'Hosting cost', category: 'Cost', metric: 'Monthly hosting', target: 'Under USD 60', from: 'Budget', method: 'Contabo invoice', test: 'COST-02', owner: 'Bernard George', measured: 'USD 48', result: 'pass' },
  { id: 'NFR-027', name: 'Change time', category: 'Maintainability', metric: 'Time to add a gate', target: 'Under 2 days', from: 'Baseline', method: 'Change drill', test: 'MNT-01', owner: 'Zain Israr', measured: null, result: null },
  { id: 'NFR-028', name: 'Test coverage', category: 'Maintainability', metric: 'Line coverage on API', target: 'Over 80%', from: 'Baseline', method: 'pytest coverage', test: 'MNT-02', owner: 'Zain Israr', measured: '84%', result: 'pass' },
  { id: 'NFR-035', name: 'Task time', category: 'Usability', metric: 'Approve a release on a phone', target: 'Under 60 s', from: 'Baseline', method: 'Timed usability session', test: 'UX-01', owner: 'Zain Israr', measured: '41 s', result: 'pass' },
  { id: 'NFR-036', name: 'Data residency', category: 'Compliance', metric: 'Personal data outside region', target: 'None, Sydney only', from: 'Class D2', method: 'Host inventory check', test: 'CMP-01', owner: 'Janet James', measured: 'None', result: 'pass' },
  { id: 'NFR-037', name: 'Audit trail', category: 'Compliance', metric: 'Record changes with audit event', target: '100%, hash chained', from: 'Baseline', method: 'Audit replay', test: 'CMP-02', owner: 'Janet James', measured: '100%', result: 'pass' },
  { id: 'NFR-043', name: 'Logs', category: 'Observability', metric: 'Errors reaching Sentry', target: 'Within 1 min', from: 'Hours', method: 'Fault injection', test: 'OBS-01', owner: 'Janet James', measured: '20 s', result: 'pass' },
  { id: 'NFR-044', name: 'Alerting', category: 'Observability', metric: 'Time to alert on outage', target: 'Alert within 1 min', from: 'Hours', method: 'Probe outage drill', test: null, owner: 'Janet James', measured: null, result: null, rule: 'R-OPS-01' },
  { id: 'NFR-045', name: 'Offline', category: 'Usability', metric: 'Read without network', target: 'Read last 7 days', from: 'Network', method: 'Playwright offline mode', test: null, owner: 'Zain Israr', measured: null, result: null, rule: 'R-NET-02' },
]

export interface IntakeParams {
  users: number
  peak: number
  growth: number
  hours: number // index into RUN_HOURS
  downtime: number // index into DOWNTIME_H
  dataLoss: number // index into DATALOSS_H
  network: number // index into NETWORKS
  sensitivity: number // index into SENSITIVITY
}
export const RUN_HOURS = ['Working hours', 'Extended hours', 'All day, every day'] as const
export const RUN_HOURS_NOTE = ['06:00 to 20:00, Mon to Sat', '05:00 to 23:00, every day', '24 hours, 7 days']
export const DOWNTIME_H = [0.5, 1, 2, 4, 8, 24]
export const DATALOSS_H = [0, 1, 4, 12, 24, 48]
export const NETWORKS = ['3G, rural PNG', '4G, towns', 'Office broadband'] as const
export const SENSITIVITY = ['Public, D1', 'Internal, D2', 'Confidential, D3', 'Restricted, D4'] as const

export const intakeSeed: IntakeParams = { users: 60, peak: 40, growth: 30, hours: 0, downtime: 3, dataLoss: 4, network: 0, sensitivity: 1 }

export const hoursLabel = (h: number) => (h < 1 ? `${h * 60} minutes` : h === 1 ? '1 hour' : `${h} hours`)

export interface DerivedTarget {
  nfr: string
  name: string
  target: string
  rule: string
  ruleText: string
  /** Monthly infrastructure cost effect in USD. */
  cost: number
  effect: string
  effectTone: Tone
  effectLabel: string
}

/** Catalogue rules: every parameter maps to NFR targets, with the cost effect and any architecture change. */
export function deriveTargets(p: IntakeParams): DerivedTarget[] {
  const down = DOWNTIME_H[p.downtime]
  const loss = DATALOSS_H[p.dataLoss]
  const avail = Math.min(99.95, 100 - (down / 730) * 100)
  const availText = avail >= 99.9 ? avail.toFixed(2).replace(/0$/, '') : avail.toFixed(1)
  const standby = down <= 1
  const peakAtYear = Math.round(p.peak * (1 + p.growth / 100))
  const vpsHolds = 120
  const bigger = peakAtYear > vpsHolds
  const out: DerivedTarget[] = [
    {
      nfr: 'NFR-012', name: 'Availability', target: `${availText}% monthly`, rule: 'R-AV-01',
      ruleText: `Availability = 100% less accepted downtime (${hoursLabel(down)}) over 730 hours a month`,
      cost: standby ? 40 : 0,
      effect: standby ? 'Needs a standby server on VPS2 with automatic failover' : `One VPS1, restore in ${hoursLabel(down)}`,
      effectTone: standby ? 'amber' : 'green', effectLabel: standby ? '+USD 40' : 'No cost',
    },
    {
      nfr: 'NFR-014', name: 'Recovery time', target: hoursLabel(down), rule: 'R-RTO-01',
      ruleText: 'Recovery time target equals the downtime you can accept', cost: 0,
      effect: down <= 1 ? 'Restore must be automated; manual drill is too slow' : 'Restore drill on VPS2 each quarter',
      effectTone: down <= 1 ? 'blue' : 'green', effectLabel: down <= 1 ? 'Design' : 'No cost',
    },
    {
      nfr: 'NFR-015', name: 'Recovery point', target: loss === 0 ? 'No data lost' : hoursLabel(loss), rule: 'R-RPO-01',
      ruleText: 'Recovery point equals the data loss you can accept; under 4 hours needs log shipping',
      cost: loss === 0 ? 40 : loss < 4 ? 8 : 0,
      effect: loss === 0 ? 'Synchronous database replica on a second host' : loss < 4 ? 'Stream database logs to offsite storage' : 'Nightly backup with 6-hourly snapshots',
      effectTone: loss < 4 ? 'amber' : 'green', effectLabel: loss === 0 ? '+USD 40' : loss < 4 ? '+USD 8' : 'No cost',
    },
    {
      nfr: 'NFR-009', name: 'Capacity', target: `${p.peak} at once, 6 builds`, rule: 'R-CAP-01',
      ruleText: `Peak (${p.peak}) grown by ${p.growth}% a year, checked against what VPS1 holds (${vpsHolds})`,
      cost: bigger ? 20 : 0,
      effect: bigger ? `${peakAtYear} at once in 12 months; VPS1 holds ${vpsHolds}, move to the next size up` : `${peakAtYear} at once in 12 months; current VPS1 size holds`,
      effectTone: bigger ? 'amber' : 'green', effectLabel: bigger ? '+USD 20' : 'No cost',
    },
    {
      nfr: 'NFR-004', name: 'Phone load',
      target: p.network === 0 ? 'Under 2 s on 3G' : p.network === 1 ? 'Under 2 s on 4G' : 'Under 1.5 s on broadband',
      rule: 'R-NET-01', ruleText: 'Page weight and first-load target follow the slowest network named',
      cost: 0,
      effect: p.network === 0 ? 'Page under 300 KB, offline read' : p.network === 1 ? 'Page under 800 KB' : 'No page weight limit beyond baseline',
      effectTone: p.network === 0 ? 'blue' : 'green', effectLabel: p.network === 0 ? 'Design' : 'Standard',
    },
    {
      nfr: 'NFR-018', name: 'Security', target: p.sensitivity >= 2 ? 'No high or medium findings' : 'No high findings', rule: 'R-SEC-01',
      ruleText: 'Security controls follow the data class (SX1)',
      cost: p.sensitivity === 3 ? 40 : p.sensitivity === 2 ? 5 : 0,
      effect: ['Public data, baseline controls', 'Encryption, SX1 controls', 'Field encryption and access review each month', 'Separate host, no shared agents'][p.sensitivity],
      effectTone: p.sensitivity >= 2 ? 'amber' : 'green',
      effectLabel: p.sensitivity === 3 ? '+USD 40' : p.sensitivity === 2 ? '+USD 5' : 'Standard',
    },
    {
      nfr: 'NFR-044', name: 'Alerting', target: p.hours === 2 ? 'Alert within 1 min, on-call 24 h' : 'Alert within 1 min', rule: 'R-OPS-01',
      ruleText: 'When it must run sets the alerting and on-call window',
      cost: p.hours === 2 ? 10 : 0,
      effect: p.hours === 2 ? 'Paging service for night on-call' : `Alerts during ${RUN_HOURS[p.hours].toLowerCase()}`,
      effectTone: p.hours === 2 ? 'amber' : 'green', effectLabel: p.hours === 2 ? '+USD 10' : 'No cost',
    },
  ]
  return out
}

/* ------------------------------------------------------------------ S09 hub */

export type ArchMode = 'Manual' | 'AI' | 'Hybrid'
export const MODES: { mode: ArchMode; tagline: string; you: string; ai: string }[] = [
  { mode: 'Manual', tagline: 'You model; AI checks', you: 'Draw on the canvas from the pattern palette', ai: 'Runs checks and offers suggestions; never changes the model' },
  { mode: 'AI', tagline: 'AI designs; you review', you: 'Set the drivers, review and choose', ai: 'Generates complete options, views, decisions and threat model' },
  { mode: 'Hybrid', tagline: 'AI drafts; you refine', you: 'Edit the AI draft on the canvas', ai: 'Keeps checking, explains and proposes fixes as you work' },
]

export interface PathStep { n: number; name: string; code: string; to: string; status: string; tone: Tone; pct: number }
export const pathSteps: PathStep[] = [
  { n: 1, name: 'Drivers and quality scenarios', code: 'S10', to: '/architecture/drivers', status: 'Confirmed', tone: 'green', pct: 100 },
  { n: 2, name: 'Options', code: 'S11', to: '/architecture/ai', status: 'A adopted', tone: 'green', pct: 100 },
  { n: 3, name: 'Model on the canvas', code: 'S12', to: '/architecture/canvas', status: 'In progress', tone: 'blue', pct: 80 },
  { n: 4, name: 'Deployment, data, interfaces', code: 'S13', to: '/architecture/deployment', status: 'Drafted', tone: 'blue', pct: 70 },
  { n: 5, name: 'Threat model', code: 'S14', to: '/architecture/threats', status: '16 of 18 tests', tone: 'blue', pct: 90 },
  { n: 6, name: 'Simulation', code: 'S15', to: '/architecture/simulation', status: 'Within NFRs', tone: 'green', pct: 100 },
  { n: 7, name: 'Decisions', code: 'S16', to: '/architecture/decisions', status: '2 for CEO', tone: 'amber', pct: 80 },
  { n: 8, name: 'Review and approval', code: 'S17', to: '/architecture/review', status: 'Not started', tone: 'grey', pct: 0 },
]

export interface FitnessRule { name: string; detail: string; state: 'Passing' | 'Failing' | 'Warning' | 'None'; element: string; lastPr: string }
export const fitnessRules: FitnessRule[] = [
  { name: 'Layer rule', detail: 'Web never reads the database', state: 'Passing', element: 'Web app', lastPr: 'PR #418' },
  { name: 'Dependency allowlist', detail: 'DX1 stack lock', state: 'Passing', element: 'All containers', lastPr: 'PR #418' },
  { name: 'Contract tests', detail: '11 interfaces', state: 'Passing', element: 'API', lastPr: 'PR #417' },
  { name: 'Agents isolation', detail: 'No production secrets', state: 'Passing', element: 'Agents gateway', lastPr: 'PR #416' },
]
export const driftItems: FitnessRule[] = [
  { name: 'Drift after 2.0.0-rc2', detail: 'Deployed against approved', state: 'None', element: 'VPS1', lastPr: 'Release 2.0.0-rc2' },
  { name: 'Synapse media backup', detail: 'Store without backup', state: 'Warning', element: 'Synapse', lastPr: 'Release 2.0.0-rc2' },
]

export const artefacts: { name: string; detail: string; badge: string; tone: Tone; to: string }[] = [
  { name: 'C4 views', detail: 'Context to component', badge: '4', tone: 'green', to: '/architecture/canvas' },
  { name: 'Deployment and data', detail: '2 hosts, 4 stores', badge: 'Draft', tone: 'blue', to: '/architecture/deployment' },
  { name: 'Interface contracts', detail: 'OpenAPI, events', badge: '11', tone: 'green', to: '/architecture/deployment' },
  { name: 'Threat model', detail: '18 threats', badge: 'Draft', tone: 'blue', to: '/architecture/threats' },
  { name: 'Decision records', detail: '10, 2 open', badge: 'Open', tone: 'amber', to: '/architecture/decisions' },
  { name: 'Simulation runs', detail: '6 saved', badge: 'Done', tone: 'green', to: '/architecture/simulation' },
]

/** Work that must survive a mode switch (FR-ARC-12). */
export const modelCounts = { elements: 23, decisions: 10, comments: 7, views: 7 }

/* ------------------------------------------------------------------ S10 drivers */

export interface DriverInput { key: string; label: string; min: number; max: number; step: number; value: number; unit: (v: number) => string; source: string }
export const driverInputs: DriverInput[] = [
  { key: 'peak', label: 'Users at peak', min: 5, max: 200, step: 5, value: 40, unit: (v) => `${v}, NFR-009`, source: 'NFR-009 via S08 intake' },
  { key: 'builds', label: 'Builds at once', min: 1, max: 12, step: 1, value: 6, unit: (v) => `${v}`, source: 'NFR-009 via S08 intake' },
  { key: 'avail', label: 'Availability', min: 0, max: 4, step: 1, value: 2, unit: (v) => `${['99%', '99.3%', '99.5%', '99.9%', '99.95%'][v]}, NFR-012`, source: 'NFR-012, derived by R-AV-01' },
  { key: 'rto', label: 'Recovery time', min: 0, max: 5, step: 1, value: 3, unit: (v) => `${['30 min', '1 h', '2 h', '4 h', '8 h', '24 h'][v]}, NFR-014`, source: 'NFR-014, derived by R-RTO-01' },
  { key: 'integrations', label: 'Integrations', min: 0, max: 15, step: 1, value: 7, unit: (v) => `${v} external`, source: 'PRD section 5.4 interfaces' },
  { key: 'budget', label: 'Infra budget', min: 20, max: 200, step: 10, value: 60, unit: (v) => `USD ${v} a month`, source: 'NFR-041, business case' },
  { key: 'team', label: 'Team', min: 1, max: 8, step: 1, value: 3, unit: (v) => `${v} builders, Python, React`, source: 'Team register, S47' },
]

export type Level = 'H' | 'M' | 'L'
export interface Scenario {
  id: string
  attribute: string
  stimulus: string
  response: string
  priority: Level
  risk: Level
  nfr: string
  owner: string | null
}
export const scenarioSeed: Scenario[] = [
  { id: 'QS-01', attribute: 'Performance', stimulus: '40 users at peak open a dashboard', response: 'p95 under 1 s', priority: 'H', risk: 'M', nfr: 'NFR-001', owner: 'Zain Israr' },
  { id: 'QS-02', attribute: 'Availability', stimulus: 'VPS1 lost', response: 'service back within 4 h', priority: 'H', risk: 'H', nfr: 'NFR-014', owner: 'Janet James' },
  { id: 'QS-03', attribute: 'Security', stimulus: 'Agent token leaked', response: 'no production data reachable', priority: 'H', risk: 'H', nfr: 'NFR-018', owner: 'Janet James' },
  { id: 'QS-04', attribute: 'Modifiability', stimulus: 'New gate added', response: 'under 2 days, no schema break', priority: 'M', risk: 'M', nfr: 'NFR-027', owner: null },
  { id: 'QS-05', attribute: 'Usability', stimulus: 'Rural 3G phone', response: 'page under 2 s, offline read', priority: 'H', risk: 'M', nfr: 'NFR-004', owner: 'Zain Israr' },
  { id: 'QS-06', attribute: 'Recoverability', stimulus: 'Database corrupted', response: 'at most 24 h of data lost', priority: 'H', risk: 'M', nfr: 'NFR-015', owner: 'Janet James' },
  { id: 'QS-07', attribute: 'Cost', stimulus: 'Monthly hosting bill', response: 'stays within USD 60', priority: 'M', risk: 'L', nfr: 'NFR-041', owner: 'Bernard George' },
  { id: 'QS-08', attribute: 'Security', stimulus: 'Staff account phished', response: 'second factor blocks access, alert in 1 min', priority: 'H', risk: 'H', nfr: 'NFR-018', owner: 'Janet James' },
  { id: 'QS-09', attribute: 'Capacity', stimulus: '6 builds run at once', response: 'no build waits over 5 min', priority: 'H', risk: 'H', nfr: 'NFR-009', owner: 'Janet James' },
  { id: 'QS-10', attribute: 'AI quality', stimulus: 'AI drafts a BRD section', response: '90% accepted without rework', priority: 'H', risk: 'H', nfr: 'NFR-031', owner: 'Bernard George' },
  { id: 'QS-11', attribute: 'Observability', stimulus: 'API starts failing', response: 'alert within 1 min', priority: 'H', risk: 'H', nfr: 'NFR-044', owner: 'Janet James' },
  { id: 'QS-12', attribute: 'Accessibility', stimulus: 'Screen reader user approves a release', response: 'completes with no blockers', priority: 'H', risk: 'M', nfr: 'NFR-022', owner: 'Zain Israr' },
  { id: 'QS-13', attribute: 'Availability', stimulus: 'Synapse restarts during a Ping call', response: 'chat back within 2 min', priority: 'H', risk: 'H', nfr: 'NFR-012', owner: 'Janet James' },
  { id: 'QS-14', attribute: 'Maintainability', stimulus: 'Python minor upgrade', response: 'all tests green within 1 day', priority: 'M', risk: 'L', nfr: 'NFR-028', owner: null },
]

export type ConstraintType = 'Technical' | 'Regulatory' | 'Business' | 'Organisational'
export interface Constraint { type: ConstraintType; text: string; source: string; badge: string; tone: Tone }
export const constraintSeed: Constraint[] = [
  { type: 'Technical', text: 'DX1 stack lock; no Kubernetes', source: 'DX1 standard 4.2', badge: 'Fixed', tone: 'grey' },
  { type: 'Technical', text: 'Ping stays on Synapse', source: 'ADR-007', badge: 'ADR-007', tone: 'green' },
  { type: 'Regulatory', text: 'Data held in Sydney', source: 'SX1 data residency', badge: 'Fixed', tone: 'grey' },
  { type: 'Business', text: 'Infra under USD 60 a month', source: 'Business case, S06', badge: 'Budget', tone: 'blue' },
  { type: 'Organisational', text: '3 builders, agents do the rest', source: 'Team register, S47', badge: 'Fixed', tone: 'grey' },
  { type: 'Technical', text: 'Python 3.12 and React 19 only', source: 'DX1 standard 4.1', badge: 'Fixed', tone: 'grey' },
  { type: 'Technical', text: 'GitHub Free primary, Gitea mirror', source: 'D-010', badge: 'Fixed', tone: 'grey' },
  { type: 'Regulatory', text: 'Audit trail kept 7 years', source: 'GDOC retention policy', badge: 'Fixed', tone: 'grey' },
  { type: 'Business', text: 'Live by 21 December', source: 'Plan option, S20', badge: 'Date', tone: 'blue' },
]

/* ------------------------------------------------------------------ S11 AI architect */

export const QUALITY_AXES = ['Performance', 'Availability', 'Security', 'Modifiability', 'Cost', 'Simplicity'] as const
export interface ArchOption {
  id: 'A' | 'B' | 'C'
  name: string
  summary: string
  /** Score 0 to 10 per quality axis, in QUALITY_AXES order. */
  scores: number[]
  nfrsMet: number
  scenariosMet: number
  extraUsd: number
  risk: 'Low' | 'Medium' | 'High'
  complexity: 'Low' | 'Medium' | 'High'
  breaksStackLock: string | null
  color: string
  dash?: string
}
export const NFR_TOTAL = 46
export const SCENARIO_TOTAL = 14
export const optionSeed: ArchOption[] = [
  { id: 'A', name: 'Modular monolith', summary: 'One FastAPI deployable with modules per area, RQ workers, PostgreSQL, Synapse on VPS1; VPS2 for restore.', scores: [8, 7, 8, 7, 9, 9], nfrsMet: 44, scenariosMet: 13, extraUsd: 0, risk: 'Low', complexity: 'Low', breaksStackLock: null, color: '#15803d' },
  { id: 'B', name: 'A with standby', summary: 'Option A plus a warm standby on VPS2 with database replication and automatic failover.', scores: [8, 9, 8, 7, 6, 7], nfrsMet: 46, scenariosMet: 14, extraUsd: 40, risk: 'Low', complexity: 'Medium', breaksStackLock: null, color: '#2563eb', dash: '6 4' },
  { id: 'C', name: 'Separate services', summary: 'Eight services on a Kubernetes cluster with a message bus and a service mesh.', scores: [7, 8, 7, 9, 3, 3], nfrsMet: 41, scenariosMet: 11, extraUsd: 90, risk: 'High', complexity: 'High', breaksStackLock: 'Microservices on Kubernetes break DX1', color: '#dc2626', dash: '3 3' },
]

export const aiSteps = [
  'Read 24 drivers, 14 scenarios, 9 constraints',
  'Matched library patterns P-01, P-07, P-11',
  'Generated 3 options from the DX1 stack',
  'Scored each against 46 NFRs and 14 scenarios',
  'Costed on the Contabo price list of 1 Dec',
  'Ran 6 checks; blocked option C',
  'Drafted views, 4 decisions, 18 threats for A',
]

export const whyA: { reason: string; detail: string; badge: string; tone: Tone }[] = [
  { reason: 'Fits the team', detail: '3 builders, one deployable', badge: 'Fit', tone: 'green' },
  { reason: 'Meets the budget', detail: 'No extra hosting', badge: 'Fit', tone: 'green' },
  { reason: 'Recovery 4 h', detail: 'Restore drill proves it', badge: 'Test', tone: 'blue' },
  { reason: 'C is blocked', detail: 'Microservices break DX1', badge: 'Blocked', tone: 'red' },
]

/** Canned what-if answers: each re-scores the options. */
export interface WhatIf { match: RegExp; answer: string; delta: Partial<Record<ArchOption['id'], { scores?: number[]; extraUsd?: number; nfrsMet?: number; scenariosMet?: number }>> }
export const whatIfs: WhatIf[] = [
  {
    match: /ping|synapse|own (small )?server/i,
    answer: 'Moving GCOM Ping to its own small server isolates chat restarts from builds. It adds USD 12 a month to every option and lifts availability for A and B; A then meets 45 of 46 NFRs.',
    delta: { A: { scores: [8, 8, 8, 7, 8, 8], extraUsd: 12, nfrsMet: 45, scenariosMet: 14 }, B: { scores: [8, 9, 8, 7, 5, 6], extraUsd: 52 } },
  },
  {
    match: /1 ?hour|99\.9|recovery|standby/i,
    answer: 'With a 1 hour recovery time, A cannot meet NFR-014 without a standby. B becomes the recommendation at USD 40 a month extra.',
    delta: { A: { scores: [8, 5, 8, 7, 9, 9], nfrsMet: 42, scenariosMet: 12 } },
  },
  {
    match: /double|users|100|growth|peak/i,
    answer: 'At double the users, A still holds on the next VPS size (USD 20 more). B carries the same increase. The ranking does not change.',
    delta: { A: { scores: [7, 7, 8, 7, 8, 9], extraUsd: 20 }, B: { scores: [7, 9, 8, 7, 5, 7], extraUsd: 60 } },
  },
]

/* ------------------------------------------------------------------ S12 canvas */

export type C4Level = 'Context' | 'Container' | 'Component' | 'Code'
export type ElKind = 'person' | 'container' | 'store' | 'external' | 'boundary' | 'note' | 'component' | 'code'
export interface CanvasEl {
  id: string
  name: string
  tech: string
  kind: ElKind
  x: number
  y: number
  w: number
  h: number
  props: Record<string, string>
}
export interface CanvasFlow { id: string; from: string; to: string; label: string }

const p = (technology: string, responsibility: string, scaling: string, memory: string, nfrs: string, dataClass: string, owner: string, decisions: string) =>
  ({ Technology: technology, Responsibility: responsibility, Scaling: scaling, 'Memory limit': memory, NFRs: nfrs, 'Data class': dataClass, Owner: owner, Decisions: decisions })

export const canvasSeed: Record<C4Level, { els: CanvasEl[]; flows: CanvasFlow[] }> = {
  Context: {
    els: [
      { id: 'staff', name: 'GREEN staff', tech: 'Person, browser or phone', kind: 'person', x: 40, y: 30, w: 170, h: 56, props: p('Browser, phone', 'Build and approve work', 'n/a', 'n/a', 'NFR-004, NFR-035', 'D2', 'Bernard George', '') },
      { id: 'client', name: 'Client viewer', tech: 'Person, read only', kind: 'person', x: 260, y: 30, w: 170, h: 56, props: p('Browser', 'Reads progress', 'n/a', 'n/a', 'NFR-022', 'D2', 'Bernard George', '') },
      { id: 'gact', name: 'GACT 2.0', tech: 'Software system', kind: 'container', x: 150, y: 170, w: 200, h: 64, props: p('Python, React', 'Concept to transformation', '1 host', '8 GB', 'All 46', 'D2', 'Bernard George', 'ADR-001') },
      { id: 'gws', name: 'Google Workspace', tech: 'external', kind: 'external', x: 470, y: 120, w: 170, h: 56, props: p('SaaS', 'Sign in, mail, drive', 'n/a', 'n/a', 'NFR-018', 'D2', 'Janet James', 'ADR-002') },
      { id: 'llm', name: 'Claude, Codex', tech: 'external', kind: 'external', x: 470, y: 220, w: 170, h: 56, props: p('API', 'Agents and drafts', 'n/a', 'n/a', 'NFR-031, NFR-040', 'D2', 'Bernard George', 'D-011') },
    ],
    flows: [
      { id: 'c1', from: 'staff', to: 'gact', label: 'HTTPS' },
      { id: 'c2', from: 'client', to: 'gact', label: 'HTTPS' },
      { id: 'c3', from: 'gact', to: 'gws', label: 'OAuth, API' },
      { id: 'c4', from: 'gact', to: 'llm', label: 'API' },
    ],
  },
  Container: {
    els: [
      { id: 'staff', name: 'GREEN staff', tech: 'Person, browser or phone', kind: 'person', x: 290, y: 10, w: 160, h: 50, props: p('Browser, phone', 'Build and approve work', 'n/a', 'n/a', 'NFR-004', 'D2', 'Bernard George', '') },
      { id: 'vps1', name: 'GACT 2.0, VPS1', tech: '', kind: 'boundary', x: 10, y: 90, w: 520, h: 300, props: p('Contabo VPS, Sydney', 'Hosts all containers', '1 host', '16 GB', 'NFR-012', 'D2', 'Janet James', 'ADR-003') },
      { id: 'web', name: 'Web app', tech: 'React 19, GX1X', kind: 'container', x: 30, y: 130, w: 130, h: 50, props: p('React 19, GX1X', 'All 60 screens', 'Static, CDN cached', '256 MB', 'NFR-001, NFR-004', 'D2', 'Zain Israr', 'ADR-005') },
      { id: 'api', name: 'API', tech: 'FastAPI, Python 3.12', kind: 'container', x: 205, y: 130, w: 130, h: 50, props: p('FastAPI, Python 3.12', 'Records, rules, gates', '2 to 4 workers', '1 GB', 'NFR-001, NFR-002', 'D2', 'Zain Israr', 'ADR-004') },
      { id: 'workers', name: 'Workers', tech: 'Redis, RQ', kind: 'container', x: 380, y: 130, w: 130, h: 50, props: p('Python 3.12, RQ', 'Packets, emails, reports', '2 to 4 processes', '', 'NFR-009, NFR-031', 'D2', 'Zain Israr', 'ADR-004') },
      { id: 'pg', name: 'PostgreSQL 16', tech: 'pgvector, PostGIS', kind: 'store', x: 30, y: 290, w: 130, h: 50, props: p('PostgreSQL 16', 'All records, vectors', 'Single primary', '4 GB', 'NFR-015', 'D2', 'Janet James', 'ADR-006') },
      { id: 'synapse', name: 'Synapse', tech: 'GCOM Ping', kind: 'container', x: 205, y: 290, w: 130, h: 50, props: p('Matrix Synapse', 'Chat and calls', '1 process', '2 GB', 'NFR-012', 'D2', 'Janet James', 'ADR-007') },
      { id: 'agents', name: 'Agents gateway', tech: 'No secrets', kind: 'container', x: 380, y: 290, w: 130, h: 50, props: p('Python 3.12', 'Runs coding agents', '6 at once', '2 GB', 'NFR-019', 'D2', 'Janet James', 'ADR-008') },
      { id: 'gws', name: 'Google Workspace', tech: 'external', kind: 'external', x: 570, y: 110, w: 150, h: 50, props: p('SaaS', 'Sign in, mail', 'n/a', 'n/a', 'NFR-018', 'D2', 'Janet James', 'ADR-002') },
      { id: 'git', name: 'GitHub, Gitea', tech: 'external', kind: 'external', x: 570, y: 185, w: 150, h: 50, props: p('SaaS, self-hosted', 'Code and mirror', 'n/a', 'n/a', 'NFR-028', 'D2', 'Zain Israr', 'D-010') },
      { id: 'llm', name: 'Claude, Codex', tech: 'external', kind: 'external', x: 570, y: 260, w: 150, h: 50, props: p('API', 'Agents and drafts', 'n/a', 'n/a', 'NFR-031', 'D2', 'Bernard George', 'D-011') },
      { id: 'sentry', name: 'Sentry', tech: 'external', kind: 'external', x: 570, y: 335, w: 150, h: 50, props: p('SaaS', 'Errors', 'n/a', 'n/a', 'NFR-043', 'D2', 'Janet James', '') },
    ],
    flows: [
      { id: 'f1', from: 'staff', to: 'web', label: 'HTTPS' },
      { id: 'f2', from: 'web', to: 'api', label: 'JSON, SSE' },
      { id: 'f3', from: 'api', to: 'workers', label: 'jobs' },
      { id: 'f4', from: 'api', to: 'pg', label: 'SQL' },
      { id: 'f5', from: 'api', to: 'synapse', label: 'client API' },
      { id: 'f6', from: 'workers', to: 'agents', label: 'packets' },
      { id: 'f7', from: 'agents', to: 'llm', label: 'HTTPS' },
      { id: 'f8', from: 'api', to: 'gws', label: 'OAuth' },
    ],
  },
  Component: {
    els: [
      { id: 'router', name: 'API router', tech: 'FastAPI', kind: 'component', x: 40, y: 40, w: 150, h: 50, props: p('FastAPI', 'Routes and auth', 'n/a', 'n/a', 'NFR-002', 'D2', 'Zain Israr', 'ADR-004') },
      { id: 'gates', name: 'Gate engine', tech: 'Python module', kind: 'component', x: 260, y: 40, w: 150, h: 50, props: p('Python', 'G0 to G9 rules', 'n/a', 'n/a', 'NFR-027', 'D2', 'Zain Israr', 'ADR-009') },
      { id: 'nfr', name: 'NFR rules', tech: 'Python module', kind: 'component', x: 480, y: 40, w: 150, h: 50, props: p('Python', 'Parameter to target rules', 'n/a', 'n/a', 'NFR-001', 'D2', 'Zain Israr', '') },
      { id: 'audit', name: 'Audit chain', tech: 'Python module', kind: 'component', x: 150, y: 170, w: 150, h: 50, props: p('Python', 'Hash-chained events', 'n/a', 'n/a', 'NFR-037', 'D2', 'Janet James', '') },
      { id: 'repo', name: 'Repository layer', tech: 'SQLAlchemy', kind: 'component', x: 380, y: 170, w: 150, h: 50, props: p('SQLAlchemy 2', 'Data access', 'n/a', 'n/a', 'NFR-002', 'D2', 'Zain Israr', '') },
    ],
    flows: [
      { id: 'k1', from: 'router', to: 'gates', label: 'calls' },
      { id: 'k2', from: 'gates', to: 'nfr', label: 'reads' },
      { id: 'k3', from: 'router', to: 'audit', label: 'logs' },
      { id: 'k4', from: 'gates', to: 'repo', label: 'saves' },
    ],
  },
  Code: {
    els: [
      { id: 'gatecls', name: 'GateRule', tech: 'class', kind: 'code', x: 40, y: 40, w: 160, h: 50, props: p('Python dataclass', 'One gate condition', 'n/a', 'n/a', 'NFR-027', 'D2', 'Zain Israr', '') },
      { id: 'evalfn', name: 'evaluate_gate()', tech: 'function', kind: 'code', x: 280, y: 40, w: 160, h: 50, props: p('Python', 'Checks every rule', 'n/a', 'n/a', 'NFR-027', 'D2', 'Zain Israr', '') },
      { id: 'evtcls', name: 'AuditEvent', tech: 'class', kind: 'code', x: 160, y: 160, w: 160, h: 50, props: p('Python dataclass', 'Hash-chained record', 'n/a', 'n/a', 'NFR-037', 'D2', 'Janet James', '') },
    ],
    flows: [
      { id: 'x1', from: 'evalfn', to: 'gatecls', label: 'uses' },
      { id: 'x2', from: 'evalfn', to: 'evtcls', label: 'emits' },
    ],
  },
}

export const palette: { group: string; items: { name: string; kind: ElKind; tech: string; pattern?: string }[] }[] = [
  { group: 'Library patterns', items: [
    { name: 'Modular monolith', kind: 'container', tech: 'Pattern P-01', pattern: 'P-01' },
    { name: 'Worker queue', kind: 'container', tech: 'Pattern P-07', pattern: 'P-07' },
    { name: 'Offline PWA', kind: 'container', tech: 'Pattern P-11', pattern: 'P-11' },
  ] },
  { group: 'Containers', items: [
    { name: 'Web app', kind: 'container', tech: 'React 19, GX1X' },
    { name: 'API', kind: 'container', tech: 'FastAPI' },
    { name: 'Worker', kind: 'container', tech: 'RQ' },
    { name: 'PostgreSQL 16', kind: 'store', tech: 'Database' },
    { name: 'Redis', kind: 'store', tech: 'Cache, queue' },
    { name: 'Synapse', kind: 'container', tech: 'Matrix' },
  ] },
  { group: 'Other', items: [
    { name: 'Person', kind: 'person', tech: 'Person' },
    { name: 'External system', kind: 'external', tech: 'external' },
    { name: 'Trust boundary', kind: 'boundary', tech: '' },
    { name: 'Note', kind: 'note', tech: 'Note' },
  ] },
]

export const collaborators = [
  { initials: 'ZI', name: 'Zain Israr', color: '#d97706', on: 'API' },
  { initials: 'JJ', name: 'Janet James', color: '#2563eb', on: 'Synapse' },
  { initials: 'BG', name: 'Bernard George', color: '#15803d', on: 'Viewing' },
]
