// All data here is illustrative synthetic data, not real project figures (PRD section 4).

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'grey' | 'violet'

export type Role =
  | 'CEO'
  | 'Key holder'
  | 'Builder'
  | 'Business owner'
  | 'External developer'
  | 'Client viewer'

export interface Person {
  id: string
  name: string
  initials: string
  role: Role
  title: string
}

export const people: Person[] = [
  { id: 'bg', name: 'Bernard George', initials: 'BG', role: 'CEO', title: 'CEO, approver' },
  { id: 'jj', name: 'Janet James', initials: 'JJ', role: 'Key holder', title: 'Technical reviewer' },
  { id: 'zi', name: 'Zain Israr', initials: 'ZI', role: 'Builder', title: 'Front end owner' },
  { id: 'ex', name: 'External developer', initials: 'EX', role: 'External developer', title: 'Contract' },
  { id: 'nm', name: 'NMCA viewer', initials: 'NV', role: 'Client viewer', title: 'Client, read only' },
]

export interface Project {
  id: string
  name: string
  short: string
  gate: string
  health: 'On track' | 'At risk' | 'Waiting' | 'Decision' | 'Off track'
  budgetUsed: number
  nextDecision: string
  lng: number
  lat: number
  place: string
  live?: boolean
}

// Coordinates are within Papua New Guinea.
export const projects: Project[] = [
  { id: 'gact-2', name: 'GACT 2.0', short: 'GACT', gate: 'G5 Build', health: 'On track', budgetUsed: 41, nextDecision: 'G6 release, 21 Dec', lng: 147.18, lat: -9.44, place: 'Port Moresby', live: true },
  { id: 'hforce', name: "H'FORCE HCMS 2.0", short: "H'FORCE", gate: 'G4 Foundation', health: 'At risk', budgetUsed: 63, nextDecision: 'Foundation proof', lng: 146.99, lat: -6.72, place: 'Lae', live: true },
  { id: 'ples-sms', name: 'Ples SMS', short: 'Ples SMS', gate: 'G2 Define', health: 'On track', budgetUsed: 8, nextDecision: 'BRD approval', lng: 145.79, lat: -5.22, place: 'Madang', live: true },
  { id: 'ginfina', name: 'GINFINA', short: 'GINFINA', gate: 'G1 Evidence', health: 'Waiting', budgetUsed: 3, nextDecision: 'Pilot evidence', lng: 144.97, lat: -6.08, place: 'Goroka' },
  { id: 'nmca-eeis', name: 'NMCA EEIS', short: 'NMCA', gate: 'G3 Invest', health: 'Decision', budgetUsed: 5, nextDecision: 'Plan option', lng: 152.15, lat: -4.2, place: 'Kokopo' },
  { id: 'gsignal', name: 'GSignal', short: 'GSignal', gate: 'G9 Operate', health: 'Off track', budgetUsed: 92, nextDecision: 'Quarterly review', lng: 143.65, lat: -3.58, place: 'Wewak', live: true },
]

export const healthTone: Record<Project['health'], Tone> = {
  'On track': 'green',
  'At risk': 'amber',
  Waiting: 'blue',
  Decision: 'blue',
  'Off track': 'red',
}

export const valueAgainstBrd = [
  { label: "H'FORCE", value: 82 },
  { label: 'GSignal', value: 67 },
  { label: 'GACT', value: 92 },
  { label: 'Ples SMS', value: 58 },
]

export interface EvidenceRow { item: string; result: string; tone: Tone; source: string }

export interface ApprovalItem {
  id: string
  title: string
  subtitle: string
  due: string
  dueTone: Tone
  kind: 'release' | 'plan' | 'gate'
  heading: string
  detail: string
  evidence: EvidenceRow[]
  recommendation: string
  status: 'waiting' | 'approved' | 'rejected'
  decidedNote?: string
  returnGate?: string
  link?: string
}

export const approvals: ApprovalItem[] = [
  {
    id: 'GACT-R-0001',
    title: 'Release GACT-R-0001',
    subtitle: 'G8 commission, T2',
    due: 'Due today',
    dueTone: 'blue',
    kind: 'release',
    heading: 'Release GACT-R-0001, version 2.0.0',
    detail: 'Digest sha256:9f2c41ab. Tier T2. Window 21 Dec, 18:00 PNG.',
    evidence: [
      { item: 'Verification cycle 1', result: 'Clean', tone: 'green', source: 'Verification hub' },
      { item: 'Verification cycle 2', result: 'Clean', tone: 'green', source: 'Verification hub' },
      { item: 'Network suite, VPS2', result: 'No high', tone: 'green', source: 'Nmap, ZAP, Nuclei' },
      { item: 'Acceptance', result: 'Signed', tone: 'green', source: 'Owner record' },
      { item: 'Technical review', result: 'Approved', tone: 'green', source: 'Janet James' },
      { item: 'Rollback plan', result: 'Attached', tone: 'green', source: 'Release manager' },
      { item: 'Docs and videos', result: 'Ready', tone: 'green', source: 'Generator' },
    ],
    recommendation: 'All evidence complete and passing for this digest. Recommend approve. Nothing changed since technical review.',
    status: 'waiting',
    returnGate: 'G7 Verify',
    link: '/release',
  },
  {
    id: 'NMCA-PLAN',
    title: 'Plan option, NMCA EEIS',
    subtitle: 'G3 invest',
    due: 'Due 17 Dec',
    dueTone: 'amber',
    kind: 'plan',
    heading: 'Plan option, NMCA EEIS',
    detail: 'Three options costed. Standard recommended. Decide Go, Pivot or No-go.',
    evidence: [
      { item: 'Approved PRD', result: 'Frozen', tone: 'green', source: 'Baseline register' },
      { item: 'Three complete options', result: 'Present', tone: 'green', source: 'Cost optimiser' },
      { item: 'One recommended', result: 'Standard', tone: 'green', source: 'Cost optimiser' },
      { item: 'Cash curve', result: 'Attached', tone: 'green', source: 'Cost optimiser' },
    ],
    recommendation: 'Standard has the lowest cost per verified requirement. Recommend Go on Standard.',
    status: 'waiting',
    returnGate: 'G2 Define',
    link: '/invest',
  },
  {
    id: 'PLES-G2',
    title: 'Decided: Ples SMS G2',
    subtitle: 'Approved 14 Dec',
    due: 'Closed',
    dueTone: 'green',
    kind: 'gate',
    heading: 'Ples SMS, gate G2',
    detail: 'BRD V1.2 approved for definition. Decided 14 Dec by Bernard George.',
    evidence: [
      { item: 'BRD complete to BX1', result: 'Passed', tone: 'green', source: 'Studio' },
      { item: 'Challenger issues', result: 'None open', tone: 'green', source: 'Challenger' },
    ],
    recommendation: 'Decision recorded.',
    status: 'approved',
    decidedNote: 'Approved 14 Dec',
  },
]

export const businessCases = [
  { name: 'Downside case', payback: 'Payback 26 months', tag: 'Assumption heavy', tone: 'amber' as Tone },
  { name: 'Base case', payback: 'Payback 14 months', tag: 'Most likely', tone: 'green' as Tone },
  { name: 'Upside case', payback: 'Payback 8 months', tag: 'Needs pilot proof', tone: 'green' as Tone },
]

export interface OutsideEvidence { item: string; status: string; tone: Tone; from: string; outside: boolean; attached: boolean }

export const outsideEvidence: OutsideEvidence[] = [
  { item: 'Prototype test, 5 users', status: '4 of 5 done', tone: 'amber', from: 'Engineers, Lae', outside: true, attached: false },
  { item: 'Letter of intent', status: 'Signed', tone: 'green', from: 'Client A', outside: true, attached: true },
  { item: 'Paid pilot', status: 'Not yet', tone: 'grey', from: 'Client B', outside: true, attached: false },
  { item: 'Research pack', status: 'Sourced', tone: 'green', from: 'Research agent', outside: false, attached: true },
  { item: 'Internal savings', status: 'Confirmed', tone: 'green', from: 'Owner', outside: false, attached: true },
]

export const researchPack = [
  { figure: 'Market size, PNG and Pacific', detail: '3 sources', sourced: true },
  { figure: 'Competitors and prices', detail: '5 products compared', sourced: true },
  { figure: 'Regulation: ICT Act, data protection', detail: '2 sources', sourced: true },
  { figure: 'GIS value: site mapping for engineers', detail: 'No source', sourced: false },
]

export const brdOutline = [
  'Summary', 'Problem', 'Objectives', 'Scope', 'Stakeholders', 'Assumptions', 'USPs',
  'Success factors', 'AI value', 'GIS value', 'Monetisation', 'Processes', 'Requirements', 'Value measures',
]

export const usps = [
  { usp: 'Offline field capture', proof: 'Pilot data', status: 'Proven', tone: 'green' as Tone },
  { usp: 'Voice with checks', proof: 'Test set', status: 'Partial', tone: 'amber' as Tone },
  { usp: 'Map first dashboards', proof: 'Prototype', status: 'Proven', tone: 'green' as Tone },
  { usp: 'Push upgrade', proof: 'Not yet', status: 'Open', tone: 'red' as Tone },
]

export const challengerIssues = [
  { id: 'C1', text: 'USP 4 has no evidence.' },
  { id: 'C2', text: 'CSF 3 has no target.' },
  { id: 'C3', text: 'GIS value: add measure.' },
]

export const planOptions = [
  { id: 'lean', name: 'Lean', cost: 1050, days: 12, hours: 160, tokens: 420, infra: 60, external: 0, scope: 'Core Must scope', risk: 'Rework later', curve: [60, 180, 380, 620, 850, 1050] },
  { id: 'standard', name: 'Standard', cost: 1480, days: 9, hours: 210, tokens: 610, infra: 80, external: 120, scope: 'All Must and Should', risk: 'Bandwidth', recommended: true, curve: [80, 330, 600, 860, 1120, 1480] },
  { id: 'accelerated', name: 'Accelerated', cost: 2300, days: 6, hours: 290, tokens: 980, infra: 120, external: 300, scope: 'Parallel engines', risk: 'Merge conflicts', curve: [300, 800, 1300, 1800, 2100, 2300] },
]

export interface Packet {
  id: string; req: string; builder: string; reviewer: string; tests: string; cost: number
  state: 'Verified' | 'Fixing' | 'In review' | 'Blocked' | 'Ready'; hasTest: boolean
}

export const packets: Packet[] = [
  { id: 'P-0211', req: 'BR-PMO-002', builder: 'Claude Code', reviewer: 'Codex', tests: '14 pass', cost: 1.4, state: 'Verified', hasTest: true },
  { id: 'P-0212', req: 'BR-PMO-003', builder: 'Claude Code', reviewer: 'Codex', tests: '9 pass', cost: 1.1, state: 'Verified', hasTest: true },
  { id: 'P-0213', req: 'BR-REL-002', builder: 'Codex', reviewer: 'Claude Code', tests: '2 fail', cost: 2.05, state: 'Fixing', hasTest: true },
  { id: 'P-0214', req: 'BR-DOC-002', builder: 'Claude Code', reviewer: 'Codex', tests: 'Running', cost: 0.8, state: 'In review', hasTest: true },
  { id: 'P-0215', req: 'BR-CTL-003', builder: 'Claude Code', reviewer: 'Codex', tests: 'Not run', cost: 0, state: 'Blocked', hasTest: true },
  { id: 'P-0216', req: 'BR-UX-001', builder: 'Claude Code', reviewer: 'Codex', tests: '21 pass', cost: 1.65, state: 'Verified', hasTest: true },
  { id: 'P-0217', req: 'BR-VER-002', builder: 'Codex', reviewer: 'Claude Code', tests: '11 pass', cost: 1.25, state: 'Verified', hasTest: true },
  { id: 'P-0218', req: 'BR-PMO-005', builder: 'Claude Code', reviewer: 'Codex', tests: 'Running', cost: 0.95, state: 'In review', hasTest: true },
  { id: 'P-0219', req: 'BR-COL-003', builder: 'Codex', reviewer: 'Claude Code', tests: 'None written', cost: 0, state: 'Ready', hasTest: false },
]

export const packetTone: Record<Packet['state'], Tone> = {
  Verified: 'green', Fixing: 'amber', 'In review': 'blue', Blocked: 'red', Ready: 'grey',
}

export const testLayers = [
  { layer: 'Code review', c1: '2 fixed', c2: 'Clean' },
  { layer: 'Unit, integration', c1: 'Clean', c2: 'Clean' },
  { layer: 'Contract, fuzz', c1: '1 fixed', c2: 'Clean' },
  { layer: 'Simulation', c1: 'Clean', c2: 'Clean' },
  { layer: 'Black box', c1: '3 fixed', c2: 'Clean' },
  { layer: 'Six widths', c1: '1 fixed', c2: 'Clean' },
  { layer: 'Security', c1: 'Clean', c2: 'Clean' },
  { layer: 'Network suite', c1: 'Clean', c2: 'Clean' },
]

export const networkSuite = [
  { tool: 'Nmap', vps2: '2 ports', vps1: 'Allowed', vps2Tone: 'green', vps1Tone: 'green' },
  { tool: 'testssl', vps2: 'A', vps1: 'A', vps2Tone: 'green', vps1Tone: 'green' },
  { tool: 'OWASP ZAP', vps2: 'No high', vps1: 'Passive', vps2Tone: 'green', vps1Tone: 'green' },
  { tool: 'Nuclei', vps2: 'No high', vps1: 'Safe only', vps2Tone: 'green', vps1Tone: 'green' },
  { tool: 'SQLMap', vps2: 'None found', vps1: 'Never', vps2Tone: 'green', vps1Tone: 'grey' },
  { tool: 'k6', vps2: 'p95 420 ms', vps1: 'Smoke', vps2Tone: 'green', vps1Tone: 'green' },
  { tool: 'Probes', vps2: 'Pass', vps1: 'Pass', vps2Tone: 'green', vps1Tone: 'green' },
  { tool: 'OpenVAS', vps2: 'Monthly', vps1: 'Monthly', vps2Tone: 'grey', vps1Tone: 'grey' },
] as const

export const widths = [360, 390, 768, 1024, 1440, 1920]

export const releaseSteps = [
  { step: 'Approved by CEO', state: 'Done', tone: 'green' as Tone },
  { step: 'Deploy agent checks', state: 'Done', tone: 'green' as Tone },
  { step: 'Deploy to VPS1', state: 'Done', tone: 'green' as Tone },
  { step: 'Cloudflare DNS and TLS', state: 'Done', tone: 'green' as Tone },
  { step: 'Smoke test', state: 'Done', tone: 'green' as Tone },
  { step: 'Network suite, VPS1', state: 'Running', tone: 'blue' as Tone },
  { step: 'Docs and videos', state: 'Filed', tone: 'green' as Tone },
  { step: '7-day live run', state: 'Day 0', tone: 'grey' as Tone },
]

export const hoursByPerson = [
  { person: 'Bernard George', hours: 6, cost: 'Rate set' },
  { person: 'Janet James', hours: 42, cost: 'Rate set' },
  { person: 'Zain Israr', hours: 44, cost: 'Rate set' },
  { person: 'External', hours: 4, cost: 'Contract' },
  { person: 'Unallocated', hours: 2, cost: 'Check', flag: true },
]

export const tokensByEngine = [
  { label: 'Claude Code', value: 410 },
  { label: 'Codex', value: 150 },
  { label: 'Agents', value: 52 },
]

export const schedule = [
  { phase: 'Foundation', plan: 100, actual: 100 },
  { phase: 'Build', plan: 50, actual: 55 },
  { phase: 'Verify', plan: 0, actual: 0 },
  { phase: 'Release', plan: 0, actual: 0 },
  { phase: 'Live run', plan: 0, actual: 0 },
]

export const nextDecisions = [
  { decision: 'Hourly rates', owner: 'Bernard George', due: '17 Dec' },
  { decision: 'Voice option', owner: 'Bernard George', due: '18 Dec' },
  { decision: 'VPS2 size', owner: 'Janet James', due: '16 Dec' },
  { decision: 'Email frequency', owner: 'Bernard George', due: '17 Dec' },
]

export type Column = 'To do' | 'In progress' | 'In review' | 'Done'
export const columns: Column[] = ['To do', 'In progress', 'In review', 'Done']

export interface Task { id: string; title: string; assignee: string; due: string; column: Column; tag: string; tagTone: Tone }

export const tasks: Task[] = [
  { id: 't1', title: 'Set hourly rates', assignee: 'BG', due: '17 Dec', column: 'To do', tag: 'Shared', tagTone: 'blue' },
  { id: 't2', title: 'VPS2 size check', assignee: 'JJ', due: '16 Dec', column: 'To do', tag: 'Linked BR', tagTone: 'grey' },
  { id: 't3', title: 'GX1X menu engine', assignee: 'ZI', due: '18 Dec', column: 'In progress', tag: 'Linked BR', tagTone: 'grey' },
  { id: 't4', title: 'Backup restore test', assignee: 'JJ', due: '16 Dec', column: 'In progress', tag: '2 comments', tagTone: 'violet' },
  { id: 't5', title: 'BRD V2.0 comments', assignee: 'BG', due: '16 Dec', column: 'In review', tag: '2 comments', tagTone: 'violet' },
  { id: 't6', title: 'P-0214 video script', assignee: 'ZI', due: '18 Dec', column: 'In review', tag: 'Evidence', tagTone: 'green' },
  { id: 't7', title: 'GitLab DNS fixed', assignee: 'JJ', due: '16 Dec', column: 'Done', tag: 'Evidence', tagTone: 'green' },
  { id: 't8', title: 'API keys and caps', assignee: 'BG', due: '16 Dec', column: 'Done', tag: 'Shared', tagTone: 'blue' },
]

export type Access = 'View' | 'Comment' | 'Edit' | 'Private'
export const sharedDocs: { doc: string; with: string; access: Access }[] = [
  { doc: 'GACT 2.0 BRD V2.0', with: 'Team, Janet James', access: 'Comment' },
  { doc: 'GACT 2.0 PRD V2.0', with: 'Team', access: 'Edit' },
  { doc: 'Runbook draft', with: 'Janet James, XASSIO', access: 'Edit' },
  { doc: 'Client view, Ples SMS', with: 'NMCA, read only', access: 'View' },
  { doc: 'Cost report, week 1', with: 'Bernard George', access: 'Private' },
]

export const accessTone: Record<Access, Tone> = { View: 'grey', Comment: 'blue', Edit: 'green', Private: 'amber' }

export const comments = [
  { who: 'Bernard George', text: '@Janet confirm VPS2 size today.' },
  { who: 'Janet James', text: 'Checking now. Reply by 12:00.' },
  { who: 'Zain Israr', text: 'Section 9 GIS measure added.' },
  { who: 'Programme Director', text: '2 comments open, due 16 Dec.', ai: true },
]

export const costEntries = [
  { date: '16 Dec', who: 'Janet James', type: 'Hours', qty: '9.0', usd: 'Rate set', packet: 'Foundation' },
  { date: '16 Dec', who: 'Claude Code', type: 'Tokens', qty: '4.1 M', usd: '38.20', packet: 'P-0001 to 0040' },
  { date: '16 Dec', who: 'Codex', type: 'Tokens', qty: '1.2 M', usd: '9.60', packet: 'Reviews' },
  { date: '17 Dec', who: 'Zain Israr', type: 'Hours', qty: '10.0', usd: 'Rate set', packet: 'GX1X shell' },
  { date: '17 Dec', who: 'External developer', type: 'Hours', qty: '4.0', usd: 'Contract', packet: 'P-0120' },
  { date: '17 Dec', who: 'Backup storage', type: 'Infra', qty: '1 month', usd: '8.00', packet: 'Allocated' },
  { date: '18 Dec', who: 'Bernard George', type: 'Hours', qty: '1.5', usd: 'Rate set', packet: 'Approvals' },
]

export const ratings = [
  { output: 'BRD V1.3', human: 4, llm: 4 },
  { output: 'P-0213 code', human: 3, llm: 2 },
  { output: 'Training video 04', human: 5, llm: 4 },
  { output: 'Plan options', human: 4, llm: 5 },
]

export const enginesByTask = [
  { task: 'Screens', best: 'Claude Code', cost: 'USD 1.60' },
  { task: 'APIs', best: 'Codex', cost: 'USD 1.20' },
  { task: 'Tests', best: 'Claude Code', cost: 'USD 0.90' },
  { task: 'Reviews', best: 'Codex', cost: 'USD 0.40' },
]

export const voiceOver = [
  'Open the approval inbox.',
  'Select the release.',
  'Check every evidence item.',
  'Read the AI recommendation.',
  'Approve with second factor.',
  'Watch the release status.',
]

export const docSet = [
  { doc: 'User guide, CEO', format: 'GTD, Google Doc', state: 'Approved' },
  { doc: 'User guide, builder', format: 'GTD, Google Doc', state: 'For review' },
  { doc: 'Admin guide', format: 'GTD, Google Doc', state: 'For review' },
  { doc: 'API reference', format: 'Generated', state: 'Approved' },
  { doc: 'Runbook', format: 'GTD, Google Doc', state: 'Draft' },
]

export const docTone: Record<string, Tone> = { Approved: 'green', 'For review': 'blue', Draft: 'amber' }

export const designerScreens = ['Dashboard', 'Household list', 'Household detail', 'Capture form', 'Map', 'Sync status', 'Approvals', 'Settings']

export const linksChecked = [
  { from: 'Open household', to: 'S03' },
  { from: 'Back', to: 'S02' },
  { from: 'Layer switch', to: 'sheet' },
  { from: 'Filter', to: 'drawer' },
  { from: 'Help', to: 'AI rail' },
]

export const valueMeasures = [
  { measure: 'HR admin hours per week', baseline: '40', target: '20', actual: '26', status: 'Improving', tone: 'amber' as Tone },
  { measure: 'Leave approval time', baseline: '5 days', target: '1 day', actual: '0.8 days', status: 'Met', tone: 'green' as Tone },
  { measure: 'Payroll errors per run', baseline: '12', target: '2', actual: '3', status: 'Improving', tone: 'amber' as Tone },
  { measure: 'Staff self-service use', baseline: '0 per cent', target: '80 per cent', actual: '71 per cent', status: 'Near', tone: 'amber' as Tone },
  { measure: 'Users by province', baseline: 'Not known', target: 'Mapped', actual: 'Mapped', status: 'Met', tone: 'green' as Tone },
]

export const usageSites = [
  { name: 'Lae', lng: 146.99, lat: -6.72, users: 9, health: 'On track' as const },
  { name: 'Port Moresby', lng: 147.18, lat: -9.44, users: 6, health: 'On track' as const },
  { name: 'Mount Hagen', lng: 144.23, lat: -5.86, users: 2, health: 'At risk' as const },
]

export interface Ticket {
  id: string; type: 'Incident' | 'Change' | 'Request' | 'Defect' | 'Question'; system: string
  sev: string; sevTone: Tone; state: string; stateTone: Tone
  raisedBy: string; summary: string; cls?: string; costEffect?: string; version?: string; baselines?: string; impact?: string[]
}

export const tickets: Ticket[] = [
  { id: 'T-0142', type: 'Incident', system: "H'FORCE", sev: 'S2', sevTone: 'amber', state: 'Restoring', stateTone: 'blue', raisedBy: 'Probe, outside', summary: 'Login latency above 3 seconds', impact: ['Rollback to previous digest prepared.', 'Key holders and CEO alerted.'] },
  { id: 'T-0141', type: 'Change', system: 'GACT', sev: 'Major', sevTone: 'blue', state: 'Impact', stateTone: 'grey', raisedBy: 'Janet James', summary: 'Add Teams export', cls: 'Major', costEffect: 'USD 60, 1 day', version: '2.1.0 proposed', baselines: 'Requirements, cost', impact: ['3 requirements, 6 tests, 1 screen.', 'No security effect.', 'Decision needed from CEO.'] },
  { id: 'T-0140', type: 'Request', system: 'GSignal', sev: 'S4', sevTone: 'grey', state: 'Done', stateTone: 'green', raisedBy: 'Zain Israr', summary: 'Add weekly digest recipient' },
  { id: 'T-0139', type: 'Defect', system: 'GACT', sev: 'S3', sevTone: 'grey', state: 'In fix', stateTone: 'blue', raisedBy: 'Janet James', summary: 'Card view wraps badge at 360 px' },
  { id: 'T-0138', type: 'Question', system: "H'FORCE", sev: 'S4', sevTone: 'grey', state: 'Answered', stateTone: 'green', raisedBy: 'Client viewer', summary: 'How to export leave balances' },
]

export const configRegister = [
  { item: 'VPS1 production', type: 'Server', owner: 'Janet James', version: 'Script 1.4.0', drift: 'None', tone: 'green' as Tone },
  { item: 'VPS2 dev and test', type: 'Server', owner: 'Janet James', version: 'Script 1.4.0', drift: 'None', tone: 'green' as Tone },
  { item: 'greendigitall.com', type: 'DNS zone', owner: 'Janet James', version: 'Records 0.9.2', drift: 'None', tone: 'green' as Tone },
  { item: 'TLS certificate', type: 'Certificate', owner: 'Automatic', version: 'Expires 14 Mar', drift: 'OK', tone: 'green' as Tone },
  { item: 'GX1X theme set', type: 'Theme', owner: 'Zain Israr', version: '1.2.0', drift: 'None', tone: 'green' as Tone },
  { item: 'Builder model', type: 'Agent model', owner: 'Bernard George', version: 'Pinned', drift: 'None', tone: 'green' as Tone },
  { item: 'Reviewer model', type: 'Agent model', owner: 'Bernard George', version: 'Pinned', drift: 'Change waiting', tone: 'amber' as Tone },
]

export const releaseHistory = [
  { release: 'GACT-R-0001', version: '2.0.0', digest: '9f2c41ab', by: 'Bernard George', state: 'Waiting', tone: 'blue' as Tone },
  { release: 'GACT-R-0000', version: '2.0.0-rc2', digest: '71be0c3d', by: 'Janet James', state: 'Staging only', tone: 'grey' as Tone },
  { release: 'Baseline', version: 'Requirements', digest: 'BRD V2.0', by: 'Bernard George', state: 'Frozen', tone: 'green' as Tone },
  { release: 'Baseline', version: 'Design', digest: 'PRD V2.0', by: 'Bernard George', state: 'Frozen', tone: 'green' as Tone },
]

export interface AuditEvent { time: string; actor: string; action: string; object: string; hash: string }

export const auditEvents: AuditEvent[] = [
  { time: '10:31', actor: 'Merge bot', action: 'Merged', object: 'P-0216', hash: '0c9d...71' },
  { time: '10:30', actor: 'Codex', action: 'Reviewed', object: 'P-0216', hash: '77ab...19' },
  { time: '10:12', actor: 'Janet James', action: 'DNS change', object: 'gact record', hash: 'e5c0...3a' },
  { time: '09:58', actor: 'Programme Director', action: 'Chased', object: 'Janet James', hash: '19fd...b0' },
  { time: '09:40', actor: 'Zain Israr', action: 'Signed in', object: 'Console', hash: '8d22...4c' },
  { time: '09:15', actor: 'Deploy agent VPS2', action: 'Deployed', object: '2.0.0-rc2', hash: '3b7e...d8' },
  { time: '09:02', actor: 'Claude Code', action: 'Opened MR', object: 'P-0218', hash: 'f0a6...55' },
  { time: '08:50', actor: 'Merge bot', action: 'Refused', object: 'P-0213 tests failed', hash: 'c1e3...0f' },
]

export const usageHistory = [
  { label: 'Mon', value: 140 }, { label: 'Tue', value: 185 }, { label: 'Wed', value: 205 },
  { label: 'Thu', value: 128 }, { label: 'Fri', value: 236 }, { label: 'Sat', value: 40 }, { label: 'Sun', value: 30 },
]

export const alerts = [
  { id: 'a1', event: 'Decision waiting', text: 'Release GACT-R-0001 needs your approval.', when: '3 h ago', tone: 'blue' as Tone, link: '/inbox' },
  { id: 'a2', event: 'S2 alert', text: "H'FORCE login latency above 3 seconds. Rollback prepared.", when: '1 h ago', tone: 'amber' as Tone, link: '/service-desk' },
  { id: 'a3', event: 'Gate passed', text: 'Ples SMS passed G2 Define.', when: '2 days ago', tone: 'green' as Tone, link: '/define' },
  { id: 'a4', event: 'Budget at 80 per cent', text: 'GSignal has used 92 per cent of its budget.', when: 'Today', tone: 'red' as Tone, link: '/programmes/gsignal' },
  { id: 'a5', event: 'Mention', text: 'Bernard George mentioned you on BRD V2.0.', when: '20 min ago', tone: 'violet' as Tone, link: '/team' },
]
