// Synthetic data for S27 to S30 (Develop: tests, traces, troubleshooter, integrations). PRD V3.0, FR-DEV-06 to 09.
import type { Tone } from './mock'

/* ---------- S27 Test explorer and coverage ---------- */

export type TestResult = 'pass' | 'fail'
export type TestLayer = 'Unit' | 'Contract' | 'Simulation' | 'Black box' | 'Responsive' | 'Security'

export interface LayerSummary { layer: TestLayer; tests: number; slowestS: number }

export const testLayers: LayerSummary[] = [
  { layer: 'Unit', tests: 812, slowestS: 1.8 },
  { layer: 'Contract', tests: 164, slowestS: 4.2 },
  { layer: 'Simulation', tests: 52, slowestS: 9.0 },
  { layer: 'Black box', tests: 131, slowestS: 22 },
  { layer: 'Responsive', tests: 84, slowestS: 6.1 },
  { layer: 'Security', tests: 41, slowestS: 12 },
]

export interface TestRun { commit: string; result: TestResult; at: string; durationS: number }
export interface TestCase {
  id: string
  name: string
  layer: TestLayer
  module: string
  note: string
  /** Runs, newest last. A test with both results on one commit is flaky. */
  runs: TestRun[]
  /** How a rerun behaves in the prototype: always pass, always fail, or alternate (flaky). */
  rerun: 'pass' | 'fail' | 'flaky'
}

export const HEAD_COMMIT = '7f3c'

export const testCases: TestCase[] = [
  { id: 'T-0101', name: 'test_decision_record_roundtrip', layer: 'Unit', module: 'decisions', note: 'Decision record saves and reads back', rerun: 'pass',
    runs: [{ commit: '7f3c', result: 'pass', at: '09:38', durationS: 0.4 }] },
  { id: 'T-0102', name: 'test_stage_from_run_defaults', layer: 'Unit', module: 'pipeline', note: 'Stage built from a run with all fields', rerun: 'pass',
    runs: [{ commit: '7f3c', result: 'pass', at: '09:38', durationS: 0.2 }] },
  { id: 'T-0201', name: 'test_pipeline_contract_empty_logs', layer: 'Contract', module: 'pipeline', note: 'stages[3] missing duration_s when a run has empty logs', rerun: 'fail',
    runs: [{ commit: '7f3c', result: 'fail', at: '09:39', durationS: 4.2 }] },
  { id: 'T-0202', name: 'test_decisions_post_contract', layer: 'Contract', module: 'decisions', note: 'POST /decisions matches the OpenAPI schema', rerun: 'pass',
    runs: [{ commit: '7f3c', result: 'pass', at: '09:39', durationS: 1.1 }] },
  { id: 'T-0301', name: 'test_inbox_idle_reconnect', layer: 'Simulation', module: 'gcom_inbox', note: 'IMAP IDLE reconnects after a dropped socket', rerun: 'flaky',
    runs: [
      { commit: '7f3c', result: 'pass', at: '09:39', durationS: 8.7 },
      { commit: '7f3c', result: 'fail', at: '09:52', durationS: 9.0 },
    ] },
  { id: 'T-0302', name: 'test_ping_push_payload', layer: 'Simulation', module: 'ping_bridge', note: 'Timing on push gateway', rerun: 'flaky',
    runs: [
      { commit: '7f3c', result: 'fail', at: '09:40', durationS: 6.2 },
      { commit: '7f3c', result: 'pass', at: '09:53', durationS: 5.9 },
    ] },
  { id: 'T-0401', name: 'test_pipeline_view_12_runs', layer: 'Black box', module: 'pipeline', note: 'Pipeline view loads with 12 runs', rerun: 'pass',
    runs: [{ commit: '7f3c', result: 'pass', at: '09:41', durationS: 22 }] },
  { id: 'T-0402', name: 'test_learn_lesson_search', layer: 'Black box', module: 'learn', note: 'Lesson search returns ranked results', rerun: 'pass',
    runs: [{ commit: '7f3c', result: 'pass', at: '09:41', durationS: 7.3 }] },
  { id: 'T-0501', name: 'test_s27_phone_cards', layer: 'Responsive', module: 'decisions', note: 'Tables become cards at 375 px', rerun: 'pass',
    runs: [{ commit: '7f3c', result: 'pass', at: '09:42', durationS: 6.1 }] },
  { id: 'T-0601', name: 'test_gsignal_auth_required', layer: 'Security', module: 'gsignal', note: 'Every GSignal route needs a session', rerun: 'pass',
    runs: [{ commit: '7f3c', result: 'pass', at: '09:42', durationS: 12 }] },
]

export interface ModuleCoverage { module: string; coverage: number; threshold: number; lines: number; gap: string }

/** QX1 threshold is 80 per cent for every module in GACT 2.0. */
export const QX1_THRESHOLD = 80

export const coverageModules: ModuleCoverage[] = [
  { module: 'decisions', coverage: 94, threshold: QX1_THRESHOLD, lines: 2400, gap: 'None' },
  { module: 'pipeline', coverage: 78, threshold: QX1_THRESHOLD, lines: 2200, gap: 'Empty runs in stage.from_run are not covered' },
  { module: 'gcom_inbox', coverage: 88, threshold: QX1_THRESHOLD, lines: 2600, gap: 'None' },
  { module: 'ping_bridge', coverage: 74, threshold: QX1_THRESHOLD, lines: 900, gap: 'Push retries after a 503 are not covered' },
  { module: 'gsignal', coverage: 91, threshold: QX1_THRESHOLD, lines: 2200, gap: 'None' },
  { module: 'learn', coverage: 83, threshold: QX1_THRESHOLD, lines: 1100, gap: 'None' },
]

/* ---------- S28 Logs, traces and errors ---------- */

export const traceLinks = { trace: 't-8f21', release: '2.0.0-rc2', packet: 'P-0220', commit: '7f3c', request: 'GET /builds/B-7/pipeline' }

export interface Span {
  id: string
  name: string
  service: string
  startMs: number
  durationMs: number
  status: 'ok' | 'slow' | 'error'
  depth: number
  /** Spans folded into one row until expanded. */
  group?: string
  attrs: Record<string, string>
}

export const TRACE_TOTAL_MS = 24800

const runSpans: Span[] = Array.from({ length: 10 }, (_, i) => ({
  id: `s-run-${i + 3}`,
  name: `expand run ${i + 3}`,
  service: 'gact-api',
  startMs: 4600 + i * 1950,
  durationMs: 1950,
  status: 'slow' as const,
  depth: 1,
  group: 'runs-3-12',
  attrs: { 'run.id': `R-${i + 3}`, 'logs.fetched': '200' },
}))

export const spans: Span[] = [
  { id: 's-root', name: 'GET /builds/B-7/pipeline', service: 'gact-api', startMs: 0, durationMs: 24800, status: 'error', depth: 0, attrs: { 'http.status_code': '500', 'build.id': 'B-7', 'runs': '12' } },
  { id: 's-repo', name: 'repo.runs', service: 'postgres', startMs: 180, durationMs: 420, status: 'ok', depth: 1, attrs: { 'db.rows': '12' } },
  { id: 's-run-1', name: 'expand run 1', service: 'gact-api', startMs: 600, durationMs: 2100, status: 'slow', depth: 1, attrs: { 'run.id': 'R-1', 'logs.fetched': '200' } },
  { id: 's-run-2', name: 'expand run 2', service: 'gact-api', startMs: 2700, durationMs: 1900, status: 'slow', depth: 1, attrs: { 'run.id': 'R-2', 'logs.fetched': '200' } },
  ...runSpans,
  { id: 's-ser', name: 'serialise', service: 'gact-api', startMs: 24100, durationMs: 600, status: 'error', depth: 1, attrs: { 'exception.type': 'KeyError', 'exception.message': "'duration_s'" } },
]

export interface LogLine { time: string; level: 'INFO' | 'WARN' | 'ERROR'; text: string; spanId: string }

export const traceLogs: LogLine[] = [
  { time: '09:41:02', level: 'INFO', text: 'pipeline.view build=B-7 runs=12', spanId: 's-root' },
  { time: '09:41:02', level: 'INFO', text: 'repo.runs rows=12 0.42s', spanId: 's-repo' },
  { time: '09:41:04', level: 'INFO', text: 'expand run=R-1 logs=200 2.1s', spanId: 's-run-1' },
  { time: '09:41:06', level: 'INFO', text: 'expand run=R-2 logs=200 1.9s', spanId: 's-run-2' },
  { time: '09:41:12', level: 'INFO', text: 'expand run=R-5 logs=200 1.9s', spanId: 's-run-5' },
  { time: '09:41:20', level: 'INFO', text: 'expand run=R-9 logs=0 1.9s', spanId: 's-run-9' },
  { time: '09:41:26', level: 'WARN', text: 'expand slow total=24.1s', spanId: 's-run-12' },
  { time: '09:41:27', level: 'ERROR', text: 'contract stages[3] missing duration_s', spanId: 's-ser' },
  { time: '09:41:27', level: 'INFO', text: 'release=2.0.0-rc2 packet=P-0220 commit=7f3c', spanId: 's-root' },
]

export const sentryError = {
  type: 'KeyError',
  message: "'duration_s'",
  status: 'New',
  frames: [
    { file: 'stage.py', line: 41, fn: 'from_run', code: "duration = run['duration_s']" },
    { file: 'pipeline.py', line: 18, fn: 'expand', code: 'stages = [Stage.from_run(r) for r in runs]' },
    { file: 'views.py', line: 77, fn: 'pipeline_view', code: 'return serialise(expand(build))' },
  ],
  firstSeen: '09:41',
  events: 3,
  users: 1,
  spanId: 's-ser',
}

/* ---------- S29 Troubleshooter ---------- */

export interface Cause {
  id: string
  title: string
  confidence: number
  evidence: string
  sources: { fact: string; source: string; to?: string }[]
  validation: string
}

export const causes: Cause[] = [
  { id: 'c1', title: 'expand() runs sequentially over every run', confidence: 82, evidence: 'Trace t-8f21: 12 spans back to back, 24.1 s',
    sources: [
      { fact: '12 expand spans, none overlapping, 24.1 s in total', source: 'Trace t-8f21', to: '/dev/traces' },
      { fact: 'Commit 7f3c replaced asyncio.gather with a for loop in pipeline.py', source: 'Commit 7f3c', to: '/dev/pr' },
    ],
    validation: 'Checked against the trace and the diff: span start times match a for loop, and the timeout appeared first on commit 7f3c. Consistent with the records.' },
  { id: 'c2', title: 'Log read fetches 200 lines per run', confidence: 41, evidence: 'Logs: logs=200 on every expand call',
    sources: [
      { fact: 'Every expand log line shows logs=200', source: 'Logs, trace t-8f21', to: '/dev/traces' },
      { fact: 'Packet P-0220 specification asks for the last 50 lines only', source: 'Task packet P-0220', to: '/build/packet' },
    ],
    validation: 'Confirmed in the logs. It adds about 0.4 s per run but does not explain the whole 24 s on its own.' },
  { id: 'c3', title: 'Runner under load on VPS2', confidence: 12, evidence: 'CPU 68 per cent; other jobs finished on time',
    sources: [
      { fact: 'VPS2 CPU peaked at 68 per cent at 09:41', source: 'Environments, VPS2', to: '/dev/environments' },
      { fact: '4 other jobs on the same runner finished within their normal time', source: 'Build monitor', to: '/build' },
    ],
    validation: 'Load was moderate and other jobs were unaffected. Unlikely to be the cause.' },
]

export interface Lead { id: string; title: string; detail: string; action: string; to: string; tone: Tone }

export const leads: Lead[] = [
  { id: 'l1', title: 'Trace t-8f21', detail: 'Sequential spans, 24.1 s', action: 'Open', to: '/dev/traces', tone: 'blue' },
  { id: 'l2', title: 'Commit 7f3c', detail: 'Changed stage.py', action: 'Diff', to: '/dev/pr', tone: 'blue' },
  { id: 'l3', title: 'INC-0031', detail: 'Same timeout, 2 Dec', action: 'Similar', to: '/service-desk', tone: 'grey' },
  { id: 'l4', title: 'RCA-0012', detail: 'Semaphore helper', action: 'Reuse', to: '/registers/rca', tone: 'green' },
  { id: 'l5', title: 'Runbook', detail: 'Pipeline timeouts', action: 'Read', to: '/docs', tone: 'grey' },
]

export interface DiagStep { id: string; label: string; done: boolean; result?: string; simulated: string }

export const diagSteps: DiagStep[] = [
  { id: 'd1', label: 'Reproduce on staging with 12 runs', done: true, result: 'Reproduced: 24.3 s, 500 at serialise', simulated: '' },
  { id: 'd2', label: 'Confirm sequential spans in the trace', done: true, result: 'Confirmed: no span overlaps', simulated: '' },
  { id: 'd3', label: 'Check the contract failure on empty logs', done: true, result: 'Run R-9 has logs=0, so duration_s is never set', simulated: '' },
  { id: 'd4', label: 'Measure with concurrency of 10', done: false, simulated: 'With 10 concurrent expands the request takes 3.1 s on staging (was 24.3 s)' },
]

export interface Fix { id: string; title: string; confidence: 'High' | 'Medium' | 'Low'; effort: string; risk: 'Low' | 'Medium' | 'High'; files: string[]; answers: string }

export const fixes: Fix[] = [
  { id: 'f1', title: 'Concurrent expand with a semaphore of 10', confidence: 'High', effort: '20 min', risk: 'Low', files: ['pipeline.py'], answers: 'Cause 1, the timeout' },
  { id: 'f2', title: 'Default duration_s to 0', confidence: 'High', effort: '5 min', risk: 'Low', files: ['stage.py'], answers: 'Contract failure on empty logs' },
  { id: 'f3', title: 'Cap log read at 50 lines', confidence: 'Medium', effort: '10 min', risk: 'Low', files: ['logs.py'], answers: 'Cause 2' },
  { id: 'f4', title: 'Split into view and data packets', confidence: 'Medium', effort: '1 h', risk: 'Low', files: ['views.py', 'pipeline.py'], answers: 'Longer-term design' },
]

/** Branches the signed-in developer may pick. main is listed so the refusal can be shown. */
export const branches = ['hf/P-0220a', 'feature/P-0220-logs', 'main']

/* ---------- S30 Integrations and API console ---------- */

export interface Connector {
  id: string
  name: string
  health: 'OK' | 'Errors' | 'Down'
  lastCall: string
  errorRate: number
  /** Credential state only; the value is never held in the browser. */
  credential: { kind: string; set: boolean; rotated: string; scope: string }
}

export const connectors: Connector[] = [
  { id: 'github', name: 'GitHub bot app', health: 'OK', lastCall: '10:24', errorRate: 0.0, credential: { kind: 'App private key', set: true, rotated: '12 Dec', scope: 'Contents, pull requests' } },
  { id: 'gcal', name: 'Google Calendar, Meet', health: 'OK', lastCall: '10:20', errorRate: 0.1, credential: { kind: 'OAuth client', set: true, rotated: '12 Dec', scope: 'Calendar events' } },
  { id: 'imap', name: 'IMAP and SMTP', health: 'OK', lastCall: '10:24', errorRate: 0.0, credential: { kind: 'OAuth token', set: true, rotated: '10 Dec', scope: 'Mail read, send' } },
  { id: 'synapse', name: 'Synapse, Matrix', health: 'OK', lastCall: '10:23', errorRate: 0.2, credential: { kind: 'App service token', set: true, rotated: '12 Dec', scope: 'GSignal bridge' } },
  { id: 'cloudflare', name: 'Cloudflare API', health: 'Errors', lastCall: '09:58', errorRate: 3.1, credential: { kind: 'API token', set: true, rotated: '12 Dec', scope: 'DNS edit only' } },
  { id: 'anthropic', name: 'Anthropic API', health: 'OK', lastCall: '10:24', errorRate: 0.0, credential: { kind: 'API key', set: true, rotated: '12 Dec', scope: 'Key per project' } },
  { id: 'openai', name: 'OpenAI API (Codex)', health: 'OK', lastCall: '10:22', errorRate: 0.0, credential: { kind: 'API key', set: true, rotated: '12 Dec', scope: 'Key per project' } },
  { id: 'gitea', name: 'Gitea mirror', health: 'OK', lastCall: '10:15', errorRate: 0.0, credential: { kind: 'Deploy key', set: true, rotated: '8 Dec', scope: 'Mirror push' } },
  { id: 'sentry', name: 'Sentry', health: 'OK', lastCall: '10:24', errorRate: 0.0, credential: { kind: 'DSN and auth token', set: true, rotated: '12 Dec', scope: 'Project events' } },
  { id: 'otel', name: 'OpenTelemetry collector', health: 'OK', lastCall: '10:24', errorRate: 0.0, credential: { kind: 'Ingest token', set: true, rotated: '12 Dec', scope: 'Traces, logs' } },
  { id: 'push', name: 'Ping push gateway', health: 'OK', lastCall: '10:21', errorRate: 0.4, credential: { kind: 'VAPID key pair', set: true, rotated: '5 Dec', scope: 'Web push' } },
  { id: 'livekit', name: 'LiveKit', health: 'OK', lastCall: '10:02', errorRate: 0.0, credential: { kind: 'API key and secret', set: true, rotated: '12 Dec', scope: 'Rooms' } },
  { id: 's3', name: 'Backup storage', health: 'OK', lastCall: '03:00', errorRate: 0.0, credential: { kind: 'Access key', set: true, rotated: '1 Dec', scope: 'Backup bucket write' } },
  { id: 'stripe', name: 'Stripe (test mode)', health: 'OK', lastCall: '09:12', errorRate: 0.0, credential: { kind: 'Restricted key', set: true, rotated: '12 Dec', scope: 'Test mode, read' } },
]

export interface CallLogLine { time: string; connector: string; method: string; status: number; text: string }

export const callLog: CallLogLine[] = [
  { time: '10:24', connector: 'github', method: 'push', status: 200, text: 'github push 200' },
  { time: '10:24', connector: 'anthropic', method: 'POST', status: 200, text: 'anthropic messages 200' },
  { time: '10:23', connector: 'synapse', method: 'event', status: 200, text: 'synapse event 200' },
  { time: '10:22', connector: 'openai', method: 'POST', status: 200, text: 'openai responses 200' },
  { time: '10:21', connector: 'push', method: 'POST', status: 201, text: 'push send 201' },
  { time: '10:20', connector: 'gcal', method: 'GET', status: 200, text: 'gcal events 200' },
  { time: '09:58', connector: 'cloudflare', method: 'GET', status: 429, text: 'cloudflare GET 429' },
  { time: '09:57', connector: 'cloudflare', method: 'GET', status: 429, text: 'cloudflare GET 429' },
  { time: '09:56', connector: 'cloudflare', method: 'GET', status: 429, text: 'cloudflare GET 429' },
  { time: '09:30', connector: 'cloudflare', method: 'GET', status: 200, text: 'cloudflare GET 200' },
]

export interface Endpoint {
  id: string
  method: 'GET' | 'POST'
  path: string
  summary: string
  body?: string
  response: { status: string; ms: number; body: string }
}

export const endpoints: Endpoint[] = [
  { id: 'post-decisions', method: 'POST', path: '/decisions', summary: 'Record a decision',
    body: '{\n  "scope": "GACT 2.0",\n  "text": "Ping on VPS2",\n  "evidence": ["DEC-17"]\n}',
    response: { status: '201 Created', ms: 184, body: '{\n  "id": "D-0025",\n  "decided_by": "P-001"\n}' } },
  { id: 'get-pipeline', method: 'GET', path: '/builds/{id}/pipeline', summary: 'Pipeline view for a build',
    response: { status: '200 OK', ms: 3120, body: '{\n  "build": "B-7",\n  "stages": 12,\n  "synthetic": true\n}' } },
  { id: 'get-packet', method: 'GET', path: '/packets/{id}', summary: 'One task packet',
    response: { status: '200 OK', ms: 96, body: '{\n  "id": "P-0220",\n  "state": "Failing",\n  "engine": "Claude"\n}' } },
  { id: 'post-tasks', method: 'POST', path: '/tasks', summary: 'Create a task',
    body: '{\n  "title": "Synthetic task",\n  "assignee": "test.user@example.test"\n}',
    response: { status: '201 Created', ms: 142, body: '{\n  "id": "T-0910",\n  "column": "To do"\n}' } },
]
