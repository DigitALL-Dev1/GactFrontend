// Synthetic data for S23 Task packet detail, S24 External logs and alerts,
// S25 Developer workspace and S26 Pull request review (PRD V3.0, FR-DEV-03, 04, 05, 10, 11).
import type { Tone } from './mock'

/* ---------------- S23 Task packet detail ---------------- */

export interface PacketRun { id: string; started: string; result: 'Timeout' | 'Ready' | 'Running' | 'Passed' | 'Failed'; cause: string; tokens: number; cost: number; log: string[] }

export const packetDetail = {
  id: 'P-0220',
  title: 'Pipeline view',
  outcome: 'Pipeline stages for one build',
  engine: 'Claude Code',
  reviewer: 'Codex',
  tokenCap: 300,
  moneyCap: 3.0,
  timeLimit: 25,
  maxRuns: 3,
  requirements: ['BR-DEV-001', 'FR-DEV-01'],
  pr: { number: 412, state: 'draft' },
  branch: 'hf/P-0220a',
  filesAllowed: ['app/api/pipeline.py', 'app/web/PipelineView.tsx', 'tests/test_pipeline.py'],
  testCommit: '3f1c0a2',
  testCommittedAt: '16 Dec 13:58',
  codeFirstCommitAt: '16 Dec 14:10',
  acceptanceStart: 120,
  acceptanceTest: [
    'def test_pipeline_view_shape(client, ceo_token):',
    "    r = client.get('/builds/B-7/pipeline', headers=ceo_token)",
    '    assert r.status_code == 200',
    "    st = r.json()['stages']",
    "    assert all('duration_s' in x for x in st)",
    '    assert r.elapsed.total_seconds() < 2',
  ],
}

export const packetRuns: PacketRun[] = [
  {
    id: 'R-9001', started: '16 Dec 14:10', result: 'Timeout', cause: '25 min limit', tokens: 142, cost: 0.98,
    log: ['14:10:02 run started, engine Claude Code, branch hf/P-0220a', '14:12:40 tests written first: test_pipeline_view_shape', '14:31:18 expand() called 200 times in sequence', '14:35:02 time limit 25 min reached, run stopped', '14:35:03 140k tokens spent reading logs'],
  },
  {
    id: 'R-9038', started: '17 Dec 09:40', result: 'Timeout', cause: '25 min limit', tokens: 138, cost: 0.98,
    log: ['09:40:01 retry 2 started', '09:52:44 same sequential expand() path', '10:05:01 time limit 25 min reached, run stopped'],
  },
  {
    id: 'R-9052', started: 'Next', result: 'Ready', cause: 'Fix proposed', tokens: 0, cost: 0,
    log: ['Waiting: concurrency fix proposed by the troubleshooter (asyncio.gather with a semaphore of 10).'],
  },
]

/* ---------------- S24 External logs and alerts ---------------- */

export type Level = 'ERROR' | 'WARN' | 'INFO'
export interface LogSource { id: string; name: string; detail: string; expectedMin: number; lastMin: number; errors: number }
export interface EventLinks { release?: string; packet?: string; commit?: string; trace?: string }
export interface LogEvent { id: string; at: number; time: string; level: Level; source: string; message: string; payload: Record<string, unknown>; links: EventLinks; masked: number }
export interface AlertRule { id: string; name: string; source: string; level: Level; threshold: number; windowMin: number; owner: string; severity: 'S2' | 'S3'; route: string; state: 'Firing' | 'Quiet'; acknowledged: boolean; firedAt?: string; suppressed: number }

export const logSources: LogSource[] = [
  { id: 'cloudflare', name: 'Cloudflare DNS and WAF', detail: '429 errors rising', expectedMin: 1, lastMin: 0, errors: 37 },
  { id: 'github', name: 'GitHub Actions', detail: 'Webhooks, run logs', expectedMin: 10, lastMin: 1, errors: 0 },
  { id: 'gitea', name: 'Gitea mirror', detail: 'Mirror sync', expectedMin: 10, lastMin: 41, errors: 0 },
  { id: 'vps1', name: 'Contabo VPS1', detail: 'syslog, Docker', expectedMin: 5, lastMin: 1, errors: 1 },
  { id: 'vps2', name: 'Contabo VPS2', detail: 'syslog, Docker', expectedMin: 5, lastMin: 2, errors: 0 },
  { id: 'workspace', name: 'Google Workspace audit', detail: 'Sign-in, Drive, Meet', expectedMin: 15, lastMin: 3, errors: 0 },
  { id: 'synapse', name: 'Synapse, GCOM Ping', detail: 'Homeserver, push', expectedMin: 5, lastMin: 1, errors: 4 },
  { id: 'mail', name: 'Mail, IMAP and SMTP', detail: 'GCOM Inbox', expectedMin: 15, lastMin: 4, errors: 2 },
  { id: 'sentry', name: 'Sentry', detail: 'Front and back end', expectedMin: 10, lastMin: 4, errors: 9 },
  { id: 'apis', name: 'Third-party APIs', detail: 'SMS, maps', expectedMin: 30, lastMin: 6, errors: 0 },
  { id: 'client', name: 'Client systems', detail: 'Kerema DDA', expectedMin: 60, lastMin: 12, errors: 0 },
]

/** Raw events as a source sends them. Secrets and personal data are still in clear here; maskAtIntake removes them before storing. */
export interface RawEvent { level: Level; source: string; message: string; payload: Record<string, unknown>; links: EventLinks }

export const initialRaw: RawEvent[] = [
  { level: 'ERROR', source: 'mail', message: 'imap login failed for records@green.com.pg, retry ok', payload: { server: 'imap', user: 'records@green.com.pg', password: 'synthetic-pass-0' }, links: {} },
  { level: 'ERROR', source: 'vps1', message: 'container gact-worker exited 137, restarted', payload: { host: 'vps1', container: 'gact-worker', exit: 137 }, links: { release: '2.0.0-rc1' } },
  { level: 'INFO', source: 'vps1', message: 'container gact-api healthy, restarts 0', payload: { host: 'vps1', container: 'gact-api', restarts: 0 }, links: {} },
  { level: 'ERROR', source: 'sentry', message: "TypeError reading 'stages' S45 release=2.0.0-rc2", payload: { project: 'gact-web', error: 'TypeError', screen: 'S45', release: '2.0.0-rc2', user_email: 'zain.israr@green.com.pg' }, links: { release: '2.0.0-rc2', trace: 't-77c1' } },
  { level: 'INFO', source: 'workspace', message: 'sign-in janet.james@green.com.pg 2SV ok', payload: { event: 'login', user: 'janet.james@green.com.pg', twoStep: true, ip: '203.0.113.24' }, links: {} },
  { level: 'WARN', source: 'gitea', message: 'mirror sync not seen for 41 min, expected 10 min', payload: { mirror: 'gact-app', lastSync: '01:48:07', expected: '10 min' }, links: {} },
  { level: 'INFO', source: 'github', message: 'workflow gate-fast passed sha=7f3c pr=#418', payload: { workflow: 'gate-fast', sha: '7f3c9e1', pr: 418, conclusion: 'success', token: 'ghs_synthetic0demo' }, links: { commit: '7f3c9e1' } },
  { level: 'ERROR', source: 'cloudflare', message: 'dns.records.list 429 Too Many Requests', payload: { source: 'cloudflare', level: 'error', status: 429, op: 'dns.records.list', zone: 'green.com.pg', token: 'cf_tok_synthetic0demo' }, links: { release: '2.0.0-rc2', packet: 'P-0231', commit: 'a41e', trace: 't-9b02' } },
  { level: 'WARN', source: 'synapse', message: 'push gateway latency 2.4 s, threshold 2 s', payload: { gateway: 'sygnal', latency_s: 2.4, threshold_s: 2 }, links: {} },
  { level: 'ERROR', source: 'cloudflare', message: 'dns.records.update 429 Too Many Requests', payload: { source: 'cloudflare', level: 'error', status: 429, op: 'dns.records.update', zone: 'green.com.pg', retry_after: 30, token: 'cf_tok_synthetic0demo' }, links: { release: '2.0.0-rc2', packet: 'P-0231', commit: 'a41e', trace: 't-9b05' } },
  { level: 'INFO', source: 'gact.dns', message: 'drift-check run=DC-4471 release=2.0.0-rc2 packet=P-0231', payload: { job: 'drift-check', run: 'DC-4471', interval: '1 min', release: '2.0.0-rc2' }, links: { release: '2.0.0-rc2', packet: 'P-0231', commit: 'a41e' } },
  { level: 'ERROR', source: 'cloudflare', message: 'dns.records.update 429 Too Many Requests zone=green.com.pg retry_after=30 ray=8f3a21c endpoint=/zones/9c1f44e0b2/dns_records', payload: { source: 'cloudflare', level: 'error', status: 429, op: 'dns.records.update', zone: 'green.com.pg', retry_after: 30, ray: '8f3a21c', token: 'cf_tok_synthetic0demo', release: '2.0.0-rc2', packet: 'P-0231', trace: 't-9b07', commit: 'a41e' }, links: { release: '2.0.0-rc2', packet: 'P-0231', commit: 'a41e', trace: 't-9b07' } },
]

/** Events that arrive while the stream is live, in rotation. */
export const incomingRaw: RawEvent[] = [
  { level: 'ERROR', source: 'cloudflare', message: 'dns.records.update 429 Too Many Requests zone=green.com.pg', payload: { status: 429, op: 'dns.records.update', zone: 'green.com.pg', retry_after: 30, token: 'cf_tok_synthetic0demo' }, links: { release: '2.0.0-rc2', packet: 'P-0231', commit: 'a41e', trace: 't-9b11' } },
  { level: 'INFO', source: 'vps2', message: 'runner build-1 job 1843 started', payload: { host: 'vps2', runner: 'build-1', job: 1843 }, links: { commit: 'c52d' } },
  { level: 'WARN', source: 'mail', message: 'smtp deferral to nmca.gov.pg, retry in 5 min', payload: { to: 'records@nmca.gov.pg', code: 421, password: 'synthetic-pass-0' }, links: {} },
  { level: 'ERROR', source: 'cloudflare', message: 'dns.records.list 429 Too Many Requests', payload: { status: 429, op: 'dns.records.list', zone: 'green.com.pg', authorization: 'Bearer cf_tok_synthetic0demo' }, links: { release: '2.0.0-rc2', packet: 'P-0231', commit: 'a41e', trace: 't-9b14' } },
  { level: 'INFO', source: 'synapse', message: 'push delivered to 14 devices, median 0.8 s', payload: { delivered: 14, median_s: 0.8 }, links: {} },
  { level: 'ERROR', source: 'sentry', message: "TypeError reading 'stages' S45 release=2.0.0-rc2", payload: { error: 'TypeError', screen: 'S45', release: '2.0.0-rc2', phone: '+675 7123 4567' }, links: { release: '2.0.0-rc2', packet: 'P-0220', trace: 't-77d4' } },
  { level: 'INFO', source: 'github', message: 'workflow gate-full queued pr=#412', payload: { workflow: 'gate-full', pr: 412, token: 'ghs_synthetic0demo' }, links: { packet: 'P-0220', commit: 'b19e' } },
  { level: 'INFO', source: 'workspace', message: 'drive share external tiffany.k@example.com view', payload: { event: 'share', email: 'tiffany.k@example.com', access: 'view' }, links: {} },
]

const SECRET_KEYS = /token|password|secret|authorization|api[_-]?key|email|phone|user$/i
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const TOKEN = /\b(cf_tok_|ghs_|Bearer\s+)[A-Za-z0-9_-]+/g
const ZONE_ID = /\/zones\/[0-9a-f]{8,}\//g

function maskText(s: string): [string, number] {
  let n = 0
  const out = s
    .replace(EMAIL, (m) => { n++; return `${m.split('@')[0].split('.')[0]}@[masked]` })
    .replace(TOKEN, () => { n++; return '[masked]' })
    .replace(ZONE_ID, () => { n++; return '/zones/[masked]/' })
  return [out, n]
}

/** FR-DEV-10: a token, password or personal data field is masked before the event is stored. */
/** FR-DEV-10: times are shown in Port Moresby time. */
export const pomTime = (d: Date) => d.toLocaleTimeString('en-GB', { timeZone: 'Pacific/Port_Moresby', hour12: false })

export function maskAtIntake(raw: RawEvent, id: string, at: number): LogEvent {
  let masked = 0
  const payload: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(raw.payload)) {
    if (SECRET_KEYS.test(k)) { payload[k] = '[masked]'; masked++; continue }
    if (typeof v === 'string') { const [t, n] = maskText(v); payload[k] = t; masked += n } else payload[k] = v
  }
  const [message, n] = maskText(raw.message)
  masked += n
  return { id, at, time: pomTime(new Date(at)), level: raw.level, source: raw.source, message, payload, links: raw.links, masked }
}

export const initialRules: AlertRule[] = [
  { id: 'AR-1', name: 'Cloudflare 429 over 5 in 10 min', source: 'cloudflare', level: 'ERROR', threshold: 5, windowMin: 10, owner: 'Janet James', severity: 'S2', route: 'GSignal and Ping', state: 'Firing', acknowledged: false, firedAt: '02:24', suppressed: 31 },
  { id: 'AR-2', name: 'Gitea silent over 30 min', source: 'gitea', level: 'WARN', threshold: 1, windowMin: 30, owner: 'Janet James', severity: 'S3', route: 'GSignal and Ping', state: 'Firing', acknowledged: false, firedAt: '02:18', suppressed: 0 },
  { id: 'AR-3', name: 'Sentry new error in release', source: 'sentry', level: 'ERROR', threshold: 1, windowMin: 60, owner: 'Zain Israr', severity: 'S3', route: 'GSignal and Ping', state: 'Firing', acknowledged: false, firedAt: '02:27', suppressed: 0 },
  { id: 'AR-4', name: 'Synapse push over 2 s', source: 'synapse', level: 'ERROR', threshold: 3, windowMin: 10, owner: 'Janet James', severity: 'S3', route: 'GSignal and Ping', state: 'Quiet', acknowledged: false, suppressed: 0 },
]

export const similarRca: Record<string, { id: string; date: string; text: string }> = {
  cloudflare: { id: 'RCA-0011', date: '3 Dec', text: 'same 429 pattern: a drift check polled the DNS API every minute' },
  sentry: { id: 'RCA-0009', date: '28 Nov', text: 'TypeError on a missing list after a contract change' },
  gitea: { id: 'RCA-0006', date: '14 Nov', text: 'mirror runner stopped after a disk-full event' },
  synapse: { id: 'RCA-0008', date: '22 Nov', text: 'push gateway slowed by a full outbound queue' },
  mail: { id: 'RCA-0004', date: '6 Nov', text: 'SMTP deferral from a greylisting receiver' },
}

export const aiReading: Record<string, string> = {
  cloudflare: 'Drift check DC-4471 runs every minute after commit a41e changed its interval; Cloudflare limits the zone. Restore the 10 minute interval.',
  sentry: "Screen S45 reads 'stages' before the pipeline call returns in release 2.0.0-rc2. Guard the empty state or wait for packet P-0220.",
  gitea: 'The mirror runner has not reported for 41 minutes. Check the runner on VPS2 before it becomes the failover point.',
  synapse: 'Push latency rises with the outbound queue. One slow device token is retried; clear it and watch the next 10 minutes.',
  mail: 'The receiving server greylists first contact. The retry in 5 minutes normally succeeds; no action needed unless it repeats.',
}

/* ---------------- S25 Developer workspace ---------------- */

export interface WsFile { path: string; name: string; depth: number; lang: string; startLine: number; content: string }
export interface WsFolder { folder: string; depth: number }
export type TreeItem = WsFile | WsFolder

export const workspaceTree: TreeItem[] = [
  { folder: 'app', depth: 0 },
  { folder: 'api', depth: 1 },
  {
    path: 'app/api/pipeline.py', name: 'pipeline.py', depth: 2, lang: 'Python 3.12', startLine: 120,
    content: [
      'async def pipeline_view(build_id: str, user=Depends(member)):',
      '    runs = await repo.runs(build_id)',
      '    stages = [await expand(r) for r in runs]',
      '    return PipelineOut(build_id=build_id, stages=stages)',
      '',
      'async def expand(run):',
      '    logs = await store.logs(run.id, limit=200)',
      '    return Stage.from_run(run, logs)',
      '',
    ].join('\n'),
  },
  {
    path: 'app/api/decisions.py', name: 'decisions.py', depth: 2, lang: 'Python 3.12', startLine: 1,
    content: ['from fastapi import APIRouter', '', 'router = APIRouter()', '', '@router.get("/decisions")', 'async def list_decisions(user=Depends(member)):', '    return await repo.decisions(user.project)', ''].join('\n'),
  },
  {
    path: 'app/api/stage.py', name: 'stage.py', depth: 2, lang: 'Python 3.12', startLine: 1,
    content: ['class Stage(BaseModel):', '    name: str', '    duration_s: float | None', '', '    @classmethod', '    def from_run(cls, run, logs):', '        return cls(name=run.name,', '                   duration_s=run.duration if logs else None)', ''].join('\n'),
  },
  { folder: 'web', depth: 1 },
  {
    path: 'app/web/PipelineView.tsx', name: 'PipelineView.tsx', depth: 2, lang: 'TypeScript', startLine: 1,
    content: ["export function PipelineView({ build }: Props) {", '  const { data } = usePipeline(build)', '  return <Stages items={data?.stages ?? []} />', '}', ''].join('\n'),
  },
  { folder: 'tests', depth: 0 },
  {
    path: 'tests/test_pipeline.py', name: 'test_pipeline.py', depth: 1, lang: 'Python 3.12', startLine: 120,
    content: packetDetail.acceptanceTest.join('\n') + '\n',
  },
  { path: 'CLAUDE.md', name: 'CLAUDE.md', depth: 0, lang: 'Markdown', startLine: 1, content: '# Rules for agents and builders\n- Tests first, then code.\n- Work only on your own branch.\n- Never read production secrets.\n- Same rule source as AGENTS.md, synced on every commit.\n' },
  { path: 'AGENTS.md', name: 'AGENTS.md', depth: 0, lang: 'Markdown', startLine: 1, content: '# Rules for agents and builders\n- Tests first, then code.\n- Work only on your own branch.\n- Never read production secrets.\n- Same rule source as CLAUDE.md, synced on every commit.\n' },
]

export const ownBranch = 'hf/P-0220a'
export const otherBranches = ['main', 'release/2.0', 'hf/P-0221b']

/* ---------------- S26 Pull request review ---------------- */

export type DiffKind = 'hunk' | 'ctx' | 'add' | 'del'
export interface DiffLine { n: number; kind: DiffKind; text: string }
export interface ReviewComment { id: string; line: number; file: string; engine: string; text: string; resolved: boolean; reply?: string }
export interface Check { name: string; state: 'Pass' | 'Fail' | 'Wait' | 'Running'; detail: string }

export const prInfo = { number: 412, title: 'Pipeline view', packet: 'P-0220', branch: 'hf/P-0220a', author: 'Claude Code', reviewer: 'Codex', coverage: 86, coverageDelta: 1.2 }

export const prDiff: DiffLine[] = [
  { n: 0, kind: 'hunk', text: '@@ app/api/pipeline.py' },
  { n: 1, kind: 'ctx', text: 'async def pipeline_view(build_id, user=Depends(member)):' },
  { n: 2, kind: 'ctx', text: '    runs = await repo.runs(build_id)' },
  { n: 3, kind: 'del', text: '    stages = [await expand(r) for r in runs]' },
  { n: 4, kind: 'add', text: '    stages = await asyncio.gather(*(expand(r) for r in runs))' },
  { n: 5, kind: 'ctx', text: '    return PipelineOut(build_id=build_id, stages=stages)' },
  { n: 0, kind: 'hunk', text: '@@ app/api/stage.py' },
  { n: 6, kind: 'del', text: '    duration_s=run.duration if logs else None,' },
  { n: 7, kind: 'add', text: '    duration_s=run.duration or 0,' },
  { n: 0, kind: 'hunk', text: '@@ tests/test_pipeline.py' },
  { n: 8, kind: 'add', text: 'def test_stage_without_logs_has_duration(client, ceo_token):' },
  { n: 9, kind: 'add', text: "    st = client.get('/builds/B-9/pipeline', headers=ceo_token).json()['stages']" },
  { n: 10, kind: 'add', text: "    assert st[0]['duration_s'] == 0" },
]

export const prComments: ReviewComment[] = [
  { id: 'C1', line: 4, file: 'app/api/pipeline.py', engine: 'Codex', text: 'gather() runs every expand at once. With 200 runs this opens 200 store connections; cap it with a semaphore of 10.', resolved: false },
  { id: 'C2', line: 7, file: 'app/api/stage.py', engine: 'Codex', text: 'Correct for the contract. The failing contract check is the old fixture in tests/fixtures/stages.json; refresh it.', resolved: false },
]

export const prChecks: Check[] = [
  { name: 'lint', state: 'Pass', detail: 'ruff, eslint' },
  { name: 'types', state: 'Pass', detail: 'mypy, tsc' },
  { name: 'unit', state: 'Pass', detail: '212 passed' },
  { name: 'contract', state: 'Fail', detail: 'old fixture stages.json' },
  { name: 'security', state: 'Pass', detail: 'semgrep, 0 high' },
  { name: 'secrets', state: 'Pass', detail: 'gitleaks, 0 found' },
  { name: 'coverage', state: 'Pass', detail: '86 per cent, QX1 80' },
  { name: 'responsive', state: 'Pass', detail: '6 widths' },
  { name: 'accessibility', state: 'Pass', detail: 'axe, 0 serious' },
  { name: 'licence', state: 'Pass', detail: 'no new copyleft' },
  { name: 'build', state: 'Pass', detail: 'image 2.0.0-rc3' },
  { name: 'sign', state: 'Wait', detail: 'signs after every other check' },
]

export const prTrace = [
  { req: 'FR-DEV-01 pipeline view', test: 'test_pipeline_view_shape', check: 'contract' },
  { req: 'FR-DEV-01 under 2 seconds', test: 'test_pipeline_view_speed', check: 'unit' },
  { req: 'FR-DEV-01 stage without logs', test: 'test_stage_without_logs_has_duration', check: 'unit' },
]

export const checkTone: Record<Check['state'], Tone> = { Pass: 'green', Fail: 'red', Wait: 'grey', Running: 'blue' }
