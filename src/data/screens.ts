// Screen registry for PRD V3.0: 60 screens S01 to S60 in menu order, generated from the PRD captions.
export const SCREENS_RAW = [
 {
  "code": "S01",
  "title": "Sign in",
  "path": "/signin",
  "group": "Start",
  "refs": [
   "BR-AUT-001 to 006",
   "FR-AUT-01 to 04"
  ],
  "summary": "Google Workspace for staff; HCM, client and developer accounts with password and passkey; system status, help, privacy and emergency access"
 },
 {
  "code": "S02",
  "title": "Choose track",
  "path": "/track",
  "group": "Start",
  "refs": [
   "BR-TRK-001 to 008",
   "FR-TRK-01 to 05"
  ],
  "summary": "Express, the short track, or Assured, the long track, with what each means"
 },
 {
  "code": "S03",
  "title": "Portfolio",
  "path": "/",
  "group": "Home",
  "refs": [
   "BR-PMO-001 to 008",
   "BR-VAL-001 to 003",
   "FR-PMO-01 to 08",
   "FR-VAL-01"
  ],
  "summary": "health, map, value against BRD and programmes"
 },
 {
  "code": "S04",
  "title": "Approval inbox",
  "path": "/inbox",
  "group": "Home",
  "refs": [
   "BR-INV-001 to 004",
   "BR-REL-001 to 003",
   "FR-INV-01 to 04",
   "FR-REL-01 to 03"
  ],
  "summary": "items waiting for the CEO and the evidence for one release"
 },
 {
  "code": "S05",
  "title": "Intake, G0",
  "path": "/prove/intake",
  "group": "Prove and define",
  "refs": [
   "BR-PRV-001",
   "FR-PRV-01"
  ],
  "summary": "Intake for a new problem at G0, by text or voice, with similar problems found by AI"
 },
 {
  "code": "S06",
  "title": "Business case and evidence",
  "path": "/prove",
  "group": "Prove and define",
  "refs": [
   "BR-PRV-002 to 005",
   "FR-PRV-02 to 05"
  ],
  "summary": "three cases, outside evidence and the challenger review"
 },
 {
  "code": "S07",
  "title": "BRD and PRD studio",
  "path": "/define",
  "group": "Prove and define",
  "refs": [
   "BR-DEF-001 to 005",
   "FR-DEF-01 to 05"
  ],
  "summary": "BX1 outline, the section being drafted, review stepper and AI suggestions"
 },
 {
  "code": "S08",
  "title": "NFR catalogue and intake",
  "path": "/define/nfr",
  "group": "Prove and define",
  "refs": [
   "BR-ARC-001, 005, 007",
   "FR-ARC-01, 05, 07"
  ],
  "summary": "parameter intake in plain questions, targets derived by rule and confirmed, tests and measurements, and the cost effect"
 },
 {
  "code": "S09",
  "title": "Architecture hub and mode",
  "path": "/architecture",
  "group": "Architecture",
  "refs": [
   "BR-ARC-005, 006, 012, 016",
   "FR-ARC-05, 06, 12, 16"
  ],
  "summary": "choose Manual, AI or Hybrid, follow the eight-step path, and watch fitness rules and drift"
 },
 {
  "code": "S10",
  "title": "Architecture drivers and quality scenarios",
  "path": "/architecture/drivers",
  "group": "Architecture",
  "refs": [
   "BR-ARC-008, 013",
   "FR-ARC-08, 13"
  ],
  "summary": "parameter inputs, quality attribute scenarios in a utility tree linked to NFRs, and constraints"
 },
 {
  "code": "S11",
  "title": "AI architect, options",
  "path": "/architecture/ai",
  "group": "Architecture",
  "refs": [
   "BR-ARC-009, 010",
   "FR-ARC-09, 10"
  ],
  "summary": "what the AI did, options on a quality attribute radar, scores, and the recommendation with reasons"
 },
 {
  "code": "S12",
  "title": "Architecture canvas, manual",
  "path": "/architecture/canvas",
  "group": "Architecture",
  "refs": [
   "BR-ARC-002, 009",
   "FR-ARC-02, 09"
  ],
  "summary": "manual modelling from the pattern palette at C4 levels, live collaborators, properties and AI suggestions"
 },
 {
  "code": "S13",
  "title": "Deployment, data and interfaces",
  "path": "/architecture/deployment",
  "group": "Architecture",
  "refs": [
   "BR-ARC-015",
   "FR-ARC-15"
  ],
  "summary": "hosts and containers per environment, data stores with class, backup and recovery point, and interfaces with generated contracts"
 },
 {
  "code": "S14",
  "title": "Threat model",
  "path": "/architecture/threats",
  "group": "Architecture",
  "refs": [
   "BR-ARC-017",
   "FR-ARC-17"
  ],
  "summary": "data flow view with trust boundaries, threats under STRIDE with controls and linked tests, and coverage"
 },
 {
  "code": "S15",
  "title": "Simulation lab",
  "path": "/architecture/simulation",
  "group": "Architecture",
  "refs": [
   "BR-ARC-014",
   "FR-ARC-14"
  ],
  "summary": "what-if parameters, capacity headroom over 12 months, simulated failure recovery and results against NFRs"
 },
 {
  "code": "S16",
  "title": "Decision records",
  "path": "/architecture/decisions",
  "group": "Architecture",
  "refs": [
   "BR-ARC-003",
   "FR-ARC-03"
  ],
  "summary": "every architecture decision with context, options, AI recommendation, consequences, links and history"
 },
 {
  "code": "S17",
  "title": "Architecture review and approval",
  "path": "/architecture/review",
  "group": "Architecture",
  "refs": [
   "BR-ARC-004, 011",
   "FR-ARC-04, 11"
  ],
  "summary": "checks, review pack, comments pinned to elements and the approval route at G2"
 },
 {
  "code": "S18",
  "title": "Screen designer",
  "path": "/define/screens",
  "group": "Design and invest",
  "refs": [
   "BR-DEF-003, 006 to 008, 011",
   "FR-DEF-03, 06 to 08, 11"
  ],
  "summary": "screenshot canvas with pins and notes, desktop and phone preview, revisions and the prompt"
 },
 {
  "code": "S19",
  "title": "Screen history and compare",
  "path": "/design/history",
  "group": "Design and invest",
  "refs": [
   "BR-DEF-010, 011",
   "FR-DEF-10, 11"
  ],
  "summary": "timeline of every revision and baseline for S45, compare R3 and R4, audit trail"
 },
 {
  "code": "S20",
  "title": "Plan options",
  "path": "/invest",
  "group": "Design and invest",
  "refs": [
   "BR-INV-001 to 007",
   "FR-INV-01 to 07"
  ],
  "summary": "parameters, predicted spend with P20 to P80 band, cost against timeline, cost drivers and scenarios"
 },
 {
  "code": "S21",
  "title": "Build monitor",
  "path": "/build",
  "group": "Build",
  "refs": [
   "BR-BLD-001 to 004",
   "FR-BLD-01 to 04"
  ],
  "summary": "packets, engines, tests and cost, with merge bot watch"
 },
 {
  "code": "S22",
  "title": "Live build",
  "path": "/dev/live",
  "group": "Build",
  "refs": [
   "BR-DEV-004",
   "FR-DEV-02"
  ],
  "summary": "code streamed as the agent writes it, packet progress, live tests and spend"
 },
 {
  "code": "S23",
  "title": "Task packet detail",
  "path": "/build/packet",
  "group": "Build",
  "refs": [
   "BR-DEV-006",
   "FR-DEV-04"
  ],
  "summary": "specification, files allowed, acceptance test, caps and run history for P-0220"
 },
 {
  "code": "S24",
  "title": "External logs and alerts",
  "path": "/dev/external-logs",
  "group": "Develop",
  "refs": [
   "BR-DEV-012, 013",
   "FR-DEV-10, 11"
  ],
  "summary": "sources and health, verbose event stream, errors by source and alert rules"
 },
 {
  "code": "S25",
  "title": "Developer workspace",
  "path": "/dev/workspace",
  "group": "Develop",
  "refs": [
   "BR-DEV-005",
   "FR-DEV-03"
  ],
  "summary": "browser IDE on the developer's own branch with file tree, editor, AI suggestion, terminal and troubleshooting"
 },
 {
  "code": "S26",
  "title": "Pull request review",
  "path": "/dev/pr",
  "group": "Develop",
  "refs": [
   "BR-DEV-007",
   "FR-DEV-05"
  ],
  "summary": "diff, Codex review comment, traceability and checks for #412"
 },
 {
  "code": "S27",
  "title": "Test explorer and coverage",
  "path": "/dev/tests",
  "group": "Develop",
  "refs": [
   "BR-DEV-008",
   "FR-DEV-06"
  ],
  "summary": "tests by layer, flaky tests and coverage against the QX1 threshold"
 },
 {
  "code": "S28",
  "title": "Logs, traces and errors",
  "path": "/dev/traces",
  "group": "Develop",
  "refs": [
   "BR-DEV-009",
   "FR-DEV-07"
  ],
  "summary": "OpenTelemetry trace waterfall, matching log lines and the Sentry error, linked to release, packet and commit"
 },
 {
  "code": "S29",
  "title": "Troubleshooter",
  "path": "/dev/troubleshoot",
  "group": "Develop",
  "refs": [
   "BR-DEV-011",
   "FR-DEV-09"
  ],
  "summary": "likely causes ranked with evidence, leads, diagnostic steps and candidate fixes for P-0220"
 },
 {
  "code": "S30",
  "title": "Integrations and API console",
  "path": "/dev/integrations",
  "group": "Develop",
  "refs": [
   "BR-DEV-010",
   "FR-DEV-08"
  ],
  "summary": "connector health, credential state without values, call log and the OpenAPI explorer on staging"
 },
 {
  "code": "S31",
  "title": "Repositories and pipelines",
  "path": "/dev",
  "group": "Develop",
  "refs": [
   "BR-DEV-001",
   "FR-DEV-01"
  ],
  "summary": "GitHub repositories, pipeline stages on self-hosted runners, Gitea mirror and main-branch watch"
 },
 {
  "code": "S32",
  "title": "Agent console",
  "path": "/dev/agents",
  "group": "Develop",
  "refs": [
   "BR-DEV-002",
   "FR-DEV-01"
  ],
  "summary": "runs by engine and pinned model, tokens and cost, hard-step watch and engine comparison"
 },
 {
  "code": "S33",
  "title": "System test centre",
  "path": "/test",
  "group": "Verify and test",
  "refs": [
   "BR-TST-001, 002, 008, 010",
   "FR-TST-01, 02, 08, 10"
  ],
  "summary": "test matrix by type and cycle, readiness by area and what blocks release"
 },
 {
  "code": "S34",
  "title": "Performance and load tests",
  "path": "/test/performance",
  "group": "Verify and test",
  "refs": [
   "BR-TST-004",
   "FR-TST-04"
  ],
  "summary": "response time against users with the NFR target, throughput and scenarios"
 },
 {
  "code": "S35",
  "title": "Security testing",
  "path": "/test/security",
  "group": "Verify and test",
  "refs": [
   "BR-TST-005",
   "FR-TST-05"
  ],
  "summary": "scanners, findings by severity, open findings and threat model coverage"
 },
 {
  "code": "S36",
  "title": "End-to-end and regression",
  "path": "/test/e2e",
  "group": "Verify and test",
  "refs": [
   "BR-TST-003",
   "FR-TST-03"
  ],
  "summary": "journeys per FR on desktop and phone, and visual regression against approved screen baselines"
 },
 {
  "code": "S37",
  "title": "UAT and acceptance",
  "path": "/test/uat",
  "group": "Verify and test",
  "refs": [
   "BR-TST-009",
   "FR-TST-09"
  ],
  "summary": "acceptance by business owner, cases per BR and open defects"
 },
 {
  "code": "S38",
  "title": "Resilience and DR tests",
  "path": "/test/resilience",
  "group": "Verify and test",
  "refs": [
   "BR-TST-007",
   "FR-TST-07"
  ],
  "summary": "restore drill step times against the target, scenarios and the drill schedule"
 },
 {
  "code": "S39",
  "title": "Accessibility and compatibility",
  "path": "/test/accessibility",
  "group": "Verify and test",
  "refs": [
   "BR-TST-006",
   "FR-TST-06"
  ],
  "summary": "WCAG 2.2 AA by screen and theme, keyboard and screen reader, and the browser and device matrix"
 },
 {
  "code": "S40",
  "title": "Verification and network",
  "path": "/verify",
  "group": "Verify and test",
  "refs": [
   "BR-VER-001 to 004",
   "FR-VER-01 to 04"
  ],
  "summary": "test layers for cycle 1 and the network suite on VPS2"
 },
 {
  "code": "S41",
  "title": "Release record and status",
  "path": "/release",
  "group": "Verify and test",
  "refs": [
   "BR-REL-001 to 003",
   "FR-REL-01 to 03"
  ],
  "summary": "one-click path, release record and approvals"
 },
 {
  "code": "S42",
  "title": "Environments and deployments",
  "path": "/dev/environments",
  "group": "Verify and test",
  "refs": [
   "BR-DEV-003",
   "FR-DEV-01"
  ],
  "summary": "VPS1 and VPS2 health, running versions, DNS from code and live log"
 },
 {
  "code": "S43",
  "title": "Operate and value",
  "path": "/operate",
  "group": "Run and value",
  "refs": [
   "BR-VAL-001 to 003",
   "FR-VAL-01"
  ],
  "summary": "BRD value measures, usage by province and health"
 },
 {
  "code": "S44",
  "title": "Docs and videos",
  "path": "/docs",
  "group": "Run and value",
  "refs": [
   "BR-DOC-001 to 003",
   "FR-DOC-01 to 03"
  ],
  "summary": "training video with voice-over and captions, script per step and the documentation set"
 },
 {
  "code": "S45",
  "title": "Project dashboard",
  "path": "/programmes",
  "group": "Programmes",
  "refs": [
   "BR-PMO-001 to 008",
   "FR-PMO-01 to 08"
  ],
  "summary": "progress and spend, hours by person, risks and issues"
 },
 {
  "code": "S46",
  "title": "Team workspace",
  "path": "/team",
  "group": "Programmes",
  "refs": [
   "BR-COL-001 to 005",
   "FR-COL-01"
  ],
  "summary": "shared task board, presence and shared documents"
 },
 {
  "code": "S47",
  "title": "Cost ledger and ratings",
  "path": "/cost-ledger",
  "group": "Programmes",
  "refs": [
   "BR-PMO-004 to 006",
   "FR-PMO-04 to 06"
  ],
  "summary": "hours, tokens and money per entry, and ratings of outputs"
 },
 {
  "code": "S48",
  "title": "Meetings, GCOM",
  "path": "/gcom/meetings",
  "group": "GCOM",
  "refs": [
   "BR-GCM-003 to 008",
   "FR-GCM-02 to 05"
  ],
  "summary": "Google Meet run from GACT, recorded and transcribed, with AI minutes and action points sent as tasks"
 },
 {
  "code": "S49",
  "title": "GCOM Inbox",
  "path": "/gcom/inbox",
  "group": "GCOM",
  "refs": [
   "BR-GCM-009 to 012",
   "FR-GCM-06 to 07"
  ],
  "summary": "IMAP mail by project, AI summary, action points found and a drafted reply"
 },
 {
  "code": "S50",
  "title": "GCOM Ping",
  "path": "/gcom/ping",
  "group": "GCOM",
  "refs": [
   "BR-MSG-001 to 012",
   "FR-MSG-01 to 06"
  ],
  "summary": "rooms, a project room with voice-note transcript and acknowledgement, and AI proposals"
 },
 {
  "code": "S51",
  "title": "GCOM objectives and alignment",
  "path": "/gcom/objectives",
  "group": "GCOM",
  "refs": [
   "BR-GCM-001 to 002",
   "FR-GCM-01"
  ],
  "summary": "programmes per objective, spend, value and Board measures"
 },
 {
  "code": "S52",
  "title": "Documents and artifacts, GDOC",
  "path": "/gdoc",
  "group": "GDOC",
  "refs": [
   "BR-GDC-001 to 004",
   "FR-GDC-01"
  ],
  "summary": "controlled documents and artifacts by version, standard and status"
 },
 {
  "code": "S53",
  "title": "Registers",
  "path": "/registers",
  "group": "Control",
  "refs": [
   "BR-REG-003 to 005",
   "FR-REG-02"
  ],
  "summary": "decision register and issue register for a programme, project or function"
 },
 {
  "code": "S54",
  "title": "RCA record",
  "path": "/registers/rca",
  "group": "Control",
  "refs": [
   "BR-REG-001 to 002",
   "FR-REG-01"
  ],
  "summary": "what happened, five whys, corrective, preventive and detective actions"
 },
 {
  "code": "S55",
  "title": "Solutions and lessons learnt",
  "path": "/registers/lessons",
  "group": "Control",
  "refs": [
   "BR-REG-006 to 008",
   "FR-REG-03 to 04"
  ],
  "summary": "lessons, solutions library and RCAs and issues, scoped to programme, project or build"
 },
 {
  "code": "S56",
  "title": "Service desk, per build",
  "path": "/service-desk",
  "group": "Control",
  "refs": [
   "BR-CHG-001 to 004",
   "FR-CHG-01 to 02"
  ],
  "summary": "change requests with class and cost, bugs and incidents"
 },
 {
  "code": "S57",
  "title": "Versions and configuration",
  "path": "/configuration",
  "group": "Control",
  "refs": [
   "BR-CTL-001 to 002",
   "FR-CTL-01 to 02"
  ],
  "summary": "register with owners and expiries, running and candidate versions, drift"
 },
 {
  "code": "S58",
  "title": "Audit trail and usage",
  "path": "/audit",
  "group": "Control",
  "refs": [
   "BR-CTL-003 to 004",
   "FR-CTL-03 to 04"
  ],
  "summary": "hash-chained events with actor, action, object and hash"
 },
 {
  "code": "S59",
  "title": "Display settings",
  "path": "/settings",
  "group": "Settings",
  "refs": [
   "BR-UX-001 to 017",
   "FR-UX-01 to 12",
   "FR-AIX-01"
  ],
  "summary": "shell V3 layout and saved display preferences"
 },
 {
  "code": "S60",
  "title": "Report frequency settings",
  "path": "/settings/reports",
  "group": "Settings",
  "refs": [
   "BR-PMO-003, 007 to 008",
   "FR-PMO-03, 07 to 08"
  ],
  "summary": "GSignal schedule, recipients and rules"
 }
] as const

export type ScreenCode = (typeof SCREENS_RAW)[number]['code']
export interface Screen { code: string; title: string; path: string; group: string; refs: readonly string[]; summary: string }
export const SCREENS: readonly Screen[] = SCREENS_RAW

export const GROUPS = ['Home', 'Prove and define', 'Architecture', 'Design and invest', 'Build', 'Develop', 'Verify and test', 'Run and value', 'Programmes', 'GCOM', 'GDOC', 'Control', 'Settings'] as const

/** One entry in the Express menu. S07 appears twice, once for the BRD and once for the PRD. */
export interface MenuItem { code: string; label?: string; path?: string; doc?: 'brd' | 'prd' }

/**
 * F13: the Express path, in working order: write the BRD from the intake, generate
 * screens from the BRD, write the PRD from the screens, then architecture and build.
 */
export const EXPRESS_PATH: (MenuItem & { label: string; path: string })[] = [
  { code: 'S05', label: 'Intake, G0', path: '/prove/intake' },
  { code: 'S07', label: 'BRD', path: '/define?doc=brd', doc: 'brd' },
  { code: 'S18', label: 'Generate screens', path: '/define/screens' },
  { code: 'S07', label: 'PRD', path: '/define?doc=prd', doc: 'prd' },
  { code: 'S11', label: 'AI architect', path: '/architecture/ai' },
  { code: 'S20', label: 'Plan and Go', path: '/invest' },
  { code: 'S21', label: 'Build monitor', path: '/build' },
  { code: 'S33', label: 'Test centre', path: '/test' },
  { code: 'S41', label: 'Release record', path: '/release' },
  { code: 'S43', label: 'Value check', path: '/operate' },
]
export const EXPRESS_MENU: { group: string; items: MenuItem[] }[] = [
  { group: 'Home', items: [{ code: 'S03' }, { code: 'S04' }] },
  { group: 'Express path', items: EXPRESS_PATH },
  { group: 'Communicate', items: [{ code: 'S49' }, { code: 'S50' }] },
  { group: 'Settings', items: [{ code: 'S59' }] },
]
export const EXPRESS_CODES = new Set(EXPRESS_MENU.flatMap((g) => g.items.map((i) => i.code)))

/** Which Express step a page is: S07 is told apart by its ?doc= value (BRD when missing). */
export function expressStepIndex(pathname: string, search: string): number {
  const screen = screenByPath(pathname)
  if (!screen) return -1
  const doc = new URLSearchParams(search).get('doc') === 'prd' ? 'prd' : 'brd'
  return EXPRESS_PATH.findIndex((st) => st.code === screen.code && (!st.doc || st.doc === doc))
}

export function screenByCode(code: string): Screen | undefined {
  return SCREENS.find((s) => s.code === code)
}

/** Finds the screen for a path: exact match first, then the longest matching prefix. */
export function screenByPath(pathname: string): Screen | undefined {
  const exact = SCREENS.find((s) => s.path === pathname)
  if (exact) return exact
  return [...SCREENS]
    .filter((s) => s.path !== '/' && pathname.startsWith(s.path + '/'))
    .sort((a, b) => b.path.length - a.path.length)[0]
}

/** Table 2.4: AI actions by screen group, in the action bar and Ask GACT AI. */
const AI_BY_GROUP: Record<string, [string, string, string]> = {
  Start: ['Explain tracks', 'Check eligibility', 'Help me sign in'],
  Home: ['Explain risks', 'Draft board note', 'Rank by value'],
  'Prove and define': ['Research market', 'Challenge case', 'Draft offer'],
  Architecture: ['Generate options', 'Run checks', 'Find threats'],
  'Design and invest': ['Apply notes', 'Explain change', 'Check GX1X'],
  Build: ['Split packet', 'Explain failure', 'Suggest fix'],
  Develop: ['Troubleshoot', 'Explain diff', 'Explain error'],
  'Verify and test': ['Explain failure', 'Draft defect', 'Plan retest'],
  'Run and value': ['Explain dip', 'Draft guide', 'Draft report'],
  Programmes: ['Forecast dates', 'Create tasks', 'Explain spend'],
  GCOM: ['Draft agenda', 'Summarise thread', 'Make task'],
  GDOC: ['File document', 'Find superseded', 'Link artifact'],
  Control: ['Draft RCA', 'Explain drift', 'Who changed'],
  Settings: ['Suggest layout', 'Check contrast', 'Reset menu'],
}
const AI_BY_CODE: Record<string, [string, string, string]> = {
  S04: ['Summarise evidence', 'What changed', 'Draft rejection'],
  S07: ['Draft section', 'Find gaps', 'Write tests'],
  S08: ['Derive targets', 'Find missing tests', 'Explain cost'],
  S20: ['Solve for budget', 'Explain driver', 'Compare scenarios'],
  S40: ['Explain finding', 'Check record', 'Rollback plan'],
  S41: ['Explain finding', 'Check record', 'Rollback plan'],
  S42: ['Explain finding', 'Check record', 'Rollback plan'],
}
export function aiActions(s: Screen | undefined): [string, string, string] {
  if (!s) return AI_BY_GROUP.Home
  return AI_BY_CODE[s.code] ?? AI_BY_GROUP[s.group] ?? AI_BY_GROUP.Home
}

/** Short "what you can do here" text for the Information rail. */
export function whatYouCanDo(s: Screen): string {
  const t = s.summary.charAt(0).toUpperCase() + s.summary.slice(1)
  return `${t}. Every AI suggestion is violet and needs a person to confirm before a record changes.`
}
