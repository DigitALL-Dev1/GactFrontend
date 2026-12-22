// Synthetic data for the architecture suite, part 2 (S13 to S17), PRD V3.0 section 4.3.
import type { Tone } from './mock'

/* ---------- S13 Deployment, data and interfaces ---------- */

export type EnvName = 'Production' | 'Test' | 'Development'
export const ENVIRONMENTS: { name: EnvName; host: string; note: string; state: string }[] = [
  { name: 'Production', host: 'VPS1', note: 'VPS1', state: 'Live' },
  { name: 'Test', host: 'VPS2', note: 'VPS2 staging', state: 'Live' },
  { name: 'Development', host: 'VPS2', note: 'VPS2 runners and workspaces', state: 'Live' },
]
export const HOSTS = [
  { id: 'VPS1', label: 'VPS1, production', size: '6 vCPU, 16 GB, 200 GB disk' },
  { id: 'VPS2', label: 'VPS2, development and test', size: '8 vCPU, 32 GB, 320 GB disk' },
]
/** Placement value: a host id, 'Not deployed' (a deliberate choice) or '' (not yet placed). */
export type Placement = 'VPS1' | 'VPS2' | 'Not deployed' | ''
export interface Container { id: string; name: string; purpose: string; place: Record<EnvName, Placement> }
export const containers: Container[] = [
  { id: 'web', name: 'web', purpose: 'React front end', place: { Production: 'VPS1', Test: 'VPS2', Development: 'VPS2' } },
  { id: 'api', name: 'api', purpose: 'GACT API, SSE', place: { Production: 'VPS1', Test: 'VPS2', Development: 'VPS2' } },
  { id: 'workers', name: 'workers', purpose: 'Packet and backup jobs', place: { Production: 'VPS1', Test: 'VPS2', Development: 'VPS2' } },
  { id: 'postgres', name: 'postgres', purpose: 'PostgreSQL 16', place: { Production: 'VPS1', Test: 'VPS2', Development: 'VPS2' } },
  { id: 'redis', name: 'redis', purpose: 'Queue and cache', place: { Production: 'VPS1', Test: 'VPS2', Development: 'VPS2' } },
  { id: 'synapse', name: 'synapse', purpose: 'GCOM Ping server', place: { Production: 'VPS1', Test: 'VPS2', Development: 'Not deployed' } },
  { id: 'otel', name: 'otel', purpose: 'Telemetry collector', place: { Production: 'VPS1', Test: '', Development: 'Not deployed' } },
  { id: 'runners', name: 'runners', purpose: 'Build and test runners', place: { Production: 'Not deployed', Test: 'VPS2', Development: 'VPS2' } },
  { id: 'code-server', name: 'code-server', purpose: 'Agent workspaces', place: { Production: 'Not deployed', Test: 'Not deployed', Development: 'VPS2' } },
  { id: 'ping-test', name: 'ping-test', purpose: 'Outside probes', place: { Production: 'Not deployed', Test: 'VPS2', Development: 'Not deployed' } },
  { id: 'loki', name: 'loki', purpose: 'Log store', place: { Production: '', Test: 'VPS2', Development: 'VPS2' } },
]

export interface DataStore { id: string; store: string; cls: 'D1' | 'D2' | 'D3'; backup: string; rpo: string; retention: string; retentionConfirmed: boolean }
export const dataStores: DataStore[] = [
  { id: 'pg', store: 'PostgreSQL 16', cls: 'D2', backup: 'Nightly, PITR', rpo: '6 h', retention: '7 years', retentionConfirmed: true },
  { id: 'syn-db', store: 'Synapse database', cls: 'D2', backup: 'Nightly', rpo: '24 h', retention: '2 years', retentionConfirmed: true },
  { id: 'syn-media', store: 'Synapse media', cls: 'D2', backup: 'None', rpo: 'None', retention: '2 years', retentionConfirmed: false },
  { id: 'redis', store: 'Redis', cls: 'D1', backup: 'Not needed', rpo: 'None', retention: '24 hours', retentionConfirmed: true },
  { id: 'loki', store: 'Logs, Loki', cls: 'D2', backup: 'Weekly', rpo: '7 d', retention: '90 days', retentionConfirmed: false },
]

export interface Interface { id: string; name: string; fromTo: string; protocol: string; contract: string | null; tests: number; state: 'Pass' | 'Fail' | 'No contract'; spec?: string }
export const interfaces: Interface[] = [
  {
    id: 'gact-api', name: 'GACT API', fromTo: 'Web, API', protocol: 'HTTPS JSON, SSE', contract: 'OpenAPI 3.1, v12', tests: 48, state: 'Pass',
    spec: `openapi: 3.1.0
info:
  title: GACT API
  version: "12.0.0"
paths:
  /packets/{id}:
    get:
      summary: Read one build packet
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string, pattern: "^PK-[0-9]{4}$" }
      responses:
        "200":
          description: Packet
          content:
            application/json:
              schema: { $ref: "#/components/schemas/Packet" }
        "404": { description: Not found }
  /events:
    get:
      summary: Live build events (server-sent events)
      responses:
        "200":
          content: { text/event-stream: {} }
components:
  schemas:
    Packet:
      type: object
      required: [id, state, owner]
      properties:
        id: { type: string }
        state: { enum: [draft, building, review, done] }
        owner: { type: string }`,
  },
  { id: 'sso', name: 'Workspace sign-in', fromTo: 'API, Google', protocol: 'OIDC', contract: 'Provider spec', tests: 6, state: 'Pass' },
  { id: 'ping', name: 'Ping client API', fromTo: 'API, Synapse', protocol: 'Matrix client-server', contract: 'Pinned spec', tests: 14, state: 'Pass' },
  { id: 'events', name: 'Packet events', fromTo: 'API, workers', protocol: 'Queue messages', contract: 'Event schema v4', tests: 9, state: 'Pass' },
  { id: 'agents', name: 'Agents gateway', fromTo: 'Workers, agents gateway', protocol: 'HTTPS JSON', contract: 'OpenAPI 3.1, v3', tests: 22, state: 'Pass' },
  { id: 'llm', name: 'Model providers', fromTo: 'Agents gateway, Claude, Codex', protocol: 'HTTPS JSON', contract: 'Provider spec', tests: 8, state: 'Pass' },
  { id: 'webhooks', name: 'Git webhooks', fromTo: 'GitHub, API', protocol: 'Webhook JSON', contract: 'JSON Schema v2', tests: 11, state: 'Pass' },
  { id: 'mirror', name: 'Gitea mirror', fromTo: 'Workers, Gitea', protocol: 'Git over SSH', contract: 'Pinned spec', tests: 3, state: 'Pass' },
  { id: 'otlp', name: 'Telemetry', fromTo: 'All containers, otel', protocol: 'OTLP gRPC', contract: 'OTLP 1.3', tests: 4, state: 'Pass' },
  { id: 'logs', name: 'Log push', fromTo: 'otel, Loki', protocol: 'Loki push API', contract: 'Pinned spec', tests: 3, state: 'Pass' },
  { id: 'backup', name: 'Off-site backup', fromTo: 'Workers, object storage', protocol: 'S3 API', contract: null, tests: 0, state: 'No contract' },
]

/* ---------- S14 Threat model ---------- */

export const STRIDE = ['Spoofing', 'Tampering', 'Repudiation', 'Information disclosure', 'Denial of service', 'Elevation of privilege'] as const
export type Stride = typeof STRIDE[number]
export const STRIDE_SHORT: Record<Stride, string> = {
  Spoofing: 'Spoofing', Tampering: 'Tampering', Repudiation: 'Repudiation',
  'Information disclosure': 'Disclosure', 'Denial of service': 'Denial', 'Elevation of privilege': 'Elevation',
}
export type Residual = 'Low' | 'Medium' | 'High'
export type ThreatState = 'Proposed' | 'Accepted' | 'Rejected'
export interface Threat { id: string; element: string; stride: Stride; threat: string; control: string; test: string | null; residual: Residual | null; state: ThreatState; by: 'AI' | string }

/** Elements and flows in the data flow view. */
export const DFD_ELEMENTS = ['Staff browser', 'Cloudflare', 'API', 'PostgreSQL', 'Synapse', 'Agents gateway', 'Claude, Codex', 'Audit log'] as const
export const DFD_FLOWS = ['Browser to Cloudflare', 'Cloudflare to API', 'API to PostgreSQL', 'API to Synapse', 'API to Agents gateway', 'Gateway to Claude, Codex'] as const

export const threats: Threat[] = [
  { id: 'T-01', element: 'API', stride: 'Spoofing', threat: 'Stolen session used to act as a staff member', control: 'OIDC, second factor', test: 'SEC-11', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-02', element: 'Staff browser', stride: 'Spoofing', threat: 'Phishing page captures sign-in', control: 'Workspace passkeys, HSTS', test: 'SEC-12', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-03', element: 'Synapse', stride: 'Spoofing', threat: 'Forged Ping device joins a room', control: 'Device verification', test: 'SEC-13', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-04', element: 'API', stride: 'Tampering', threat: 'Packet changed between agent and API', control: 'Signed packets', test: 'SEC-14', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-05', element: 'Cloudflare to API', stride: 'Spoofing', threat: 'Direct calls to VPS1 bypass the edge', control: 'Origin locked to Cloudflare IPs, mTLS', test: 'SEC-15', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-06', element: 'Agents gateway', stride: 'Elevation of privilege', threat: 'Agent escapes its branch and writes to main', control: 'No secrets, own branch', test: 'SEC-19', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-07', element: 'Agents gateway', stride: 'Information disclosure', threat: 'Client data sent to a model provider', control: 'Synthetic data only', test: 'SEC-20', residual: 'Medium', state: 'Accepted', by: 'AI' },
  { id: 'T-08', element: 'API to PostgreSQL', stride: 'Information disclosure', threat: 'Database traffic read on the host network', control: 'TLS inside the Docker network', test: 'SEC-21', residual: 'Low', state: 'Accepted', by: 'Janet James' },
  { id: 'T-09', element: 'Synapse', stride: 'Information disclosure', threat: 'Media files read from disk', control: 'Encryption at rest', test: 'SEC-22', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-10', element: 'API', stride: 'Elevation of privilege', threat: 'Client viewer calls an approver endpoint', control: 'Role check on every route', test: 'SEC-23', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-11', element: 'PostgreSQL', stride: 'Tampering', threat: 'Audit rows edited after the fact', control: 'Audit chain nightly', test: 'SEC-24', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-12', element: 'PostgreSQL', stride: 'Tampering', threat: 'SQL injection through search', control: 'Parameterised queries only', test: 'SEC-25', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-13', element: 'Cloudflare', stride: 'Denial of service', threat: 'Request flood takes the API down', control: 'Rate limits, WAF', test: null, residual: 'Medium', state: 'Accepted', by: 'AI' },
  { id: 'T-14', element: 'Synapse', stride: 'Tampering', threat: 'Message edited in transit', control: 'End-to-end encryption', test: 'SEC-26', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-15', element: 'Audit log', stride: 'Repudiation', threat: 'Approver denies an approval', control: 'Append-only chain', test: 'SEC-27', residual: 'Low', state: 'Accepted', by: 'AI' },
  { id: 'T-16', element: 'Agents gateway', stride: 'Repudiation', threat: 'Agent action cannot be traced to a run', control: 'Run id on every commit', test: 'SEC-28', residual: 'Low', state: 'Accepted', by: 'Janet James' },
  { id: 'T-17', element: 'Synapse', stride: 'Denial of service', threat: 'Large uploads fill the disk', control: 'Resource limits', test: null, residual: 'Medium', state: 'Accepted', by: 'AI' },
  { id: 'T-18', element: 'API', stride: 'Denial of service', threat: 'Slow SSE clients hold connections', control: 'Idle timeout, connection cap', test: 'SEC-29', residual: 'Low', state: 'Accepted', by: 'AI' },
]

/** Threats AI proposes on a fresh "AI find threats" run. */
export const aiProposedThreats: Threat[] = [
  { id: 'T-19', element: 'Gateway to Claude, Codex', stride: 'Elevation of privilege', threat: 'Prompt injection in a repository file makes the agent run tools it should not', control: 'Tool allow-list per packet', test: null, residual: 'High', state: 'Proposed', by: 'AI' },
  { id: 'T-20', element: 'Gateway to Claude, Codex', stride: 'Repudiation', threat: 'Model answer cannot be tied to the prompt that produced it', control: 'Prompt and answer hashes in the run log', test: null, residual: 'Low', state: 'Proposed', by: 'AI' },
  { id: 'T-21', element: 'Browser to Cloudflare', stride: 'Tampering', threat: 'Script injected through a third-party package', control: 'Content security policy, pinned packages', test: null, residual: 'Medium', state: 'Proposed', by: 'AI' },
]

/** Security tests available on S35. */
export const securityTests = ['SEC-11', 'SEC-12', 'SEC-13', 'SEC-14', 'SEC-15', 'SEC-19', 'SEC-20', 'SEC-21', 'SEC-22', 'SEC-23', 'SEC-24', 'SEC-25', 'SEC-26', 'SEC-27', 'SEC-28', 'SEC-29', 'SEC-30', 'SEC-31', 'SEC-32', 'SEC-33']

/* ---------- S15 Simulation lab ---------- */

export const SERVER_SIZES = [
  { label: '4 vCPU, 8 GB', vcpu: 4, diskGb: 160, usd: 24 },
  { label: '6 vCPU, 16 GB', vcpu: 6, diskGb: 200, usd: 38 },
  { label: '8 vCPU, 32 GB', vcpu: 8, diskGb: 320, usd: 62 },
  { label: '12 vCPU, 48 GB', vcpu: 12, diskGb: 480, usd: 96 },
]
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const NFR = { p95: 1, cpu: 80, disk: 80, recoveryH: 4, budget: 60 }

/* ---------- S16 Decision records ---------- */

export type AdrState = 'Draft' | 'Waiting for CEO' | 'For decision' | 'Decided' | 'Superseded'
export interface AdrHistory { what: string; who: string; when: string; tone?: Tone; note?: string }
export interface Adr {
  id: string
  title: string
  short: string
  sub: string
  state: AdrState
  ceoReason?: 'Outside DX1 stack lock' | 'Cost above build budget'
  context: string
  optionCols: string[]
  options: { option: string; values: string[] }[]
  recommendation: string
  basis: string
  consequences: string
  links: string[]
  chosen?: string
  supersededBy?: string
  supersedes?: string
  history: AdrHistory[]
}

export const adrs: Adr[] = [
  {
    id: 'ADR-010', title: 'Warm standby for VPS1', short: 'Standby for VPS1', sub: 'Availability, cost', state: 'Waiting for CEO', ceoReason: 'Cost above build budget',
    context: 'GCOM Ping carries staff messages. With one production host, recovery takes about 4 hours (S15). Some managers want under 1 hour.',
    optionCols: ['Recovery', 'USD a month', 'Effort'],
    options: [
      { option: 'Keep one host, drill quarterly', values: ['4 h', '0', 'Low'] },
      { option: 'Warm standby, nightly sync', values: ['30 min', '40', 'Medium'] },
      { option: 'Ping on its own server', values: ['4 h, Ping 1 h', '25', 'Medium'] },
    ],
    recommendation: 'Keep one host now, with pre-built images to bring recovery under 4 hours; revisit when users pass 50.',
    basis: 'S15 run 6, NFR-012 and NFR-014.',
    consequences: 'No extra cost; recovery stays at about 3.6 hours; ADR revisited at 50 users or after any outage over 2 hours.',
    links: ['NFR-012', 'NFR-014', 'S15 run 6', 'S38 drill of 15 Dec', 'CR none'],
    history: [
      { what: 'Drafted by AI', who: 'For Janet James', when: '16 Dec' },
      { what: 'Edited', who: 'Janet James added option 3', when: '16 Dec' },
      { what: 'Sent to CEO', who: 'Janet James', when: '17 Dec 02:40', tone: 'amber', note: 'Waiting' },
    ],
  },
  {
    id: 'ADR-009', title: 'Log store', short: 'Log store', sub: 'Outside stack lock', state: 'Waiting for CEO', ceoReason: 'Outside DX1 stack lock',
    context: 'Logs from every container need a searchable store for 90 days. Loki is not in the DX1 stack lock; the lock lists PostgreSQL only.',
    optionCols: ['Search', 'USD a month', 'In stack lock'],
    options: [
      { option: 'Loki on VPS2', values: ['Labels, fast', '0', 'No'] },
      { option: 'PostgreSQL log table', values: ['SQL, slower', '0', 'Yes'] },
      { option: 'Hosted log service', values: ['Full text', '29', 'No'] },
    ],
    recommendation: 'Loki on VPS2, added to the stack lock for logs only.',
    basis: 'S15 run 5 disk forecast; S35 log retention test.',
    consequences: 'Adds one container to VPS2 and a weekly backup; no packet may use Loki until the CEO decides.',
    links: ['NFR-021', 'S15 run 5', 'S13 Logs, Loki'],
    history: [
      { what: 'Drafted by AI', who: 'For Janet James', when: '15 Dec' },
      { what: 'Sent to CEO', who: 'Janet James', when: '15 Dec 18:10', tone: 'amber', note: 'Waiting' },
    ],
  },
  {
    id: 'ADR-008', title: 'Offline read', short: 'Offline read', sub: 'PWA cache, 7 days', state: 'Decided', chosen: 'PWA cache, 7 days',
    context: 'Field staff open approvals on phones with weak signal.',
    optionCols: ['Offline', 'Effort'],
    options: [{ option: 'PWA cache, 7 days', values: ['Read only', 'Low'] }, { option: 'Native app', values: ['Read and write', 'High'] }],
    recommendation: 'PWA cache for 7 days, read only.', basis: 'NFR-031, S39 phone checks.',
    consequences: 'No offline approvals; cached data clears after 7 days.', links: ['NFR-031', 'S39'],
    history: [{ what: 'Drafted by AI', who: 'For Zain Israr', when: '10 Dec' }, { what: 'Decided', who: 'Janet James', when: '11 Dec', tone: 'green' }],
  },
  {
    id: 'ADR-007', title: 'Ping on Synapse', short: 'Ping on Synapse', sub: 'Third-party engine', state: 'Decided', chosen: 'Synapse', supersedes: 'ADR-002',
    context: 'GCOM Ping needs chat with end-to-end encryption on our own host.',
    optionCols: ['Encryption', 'Effort'],
    options: [{ option: 'Synapse', values: ['End to end', 'Medium'] }, { option: 'Build our own', values: ['Transport only', 'High'] }],
    recommendation: 'Synapse, pinned version, on VPS1.', basis: 'S35 scan, NFR-040.',
    consequences: 'Synapse database and media become D2 stores with backups.', links: ['NFR-040', 'S13 Synapse'],
    history: [{ what: 'Drafted by AI', who: 'For Janet James', when: '6 Dec' }, { what: 'Decided', who: 'Bernard George', when: '8 Dec', tone: 'green' }],
  },
  {
    id: 'ADR-006', title: 'Git failover', short: 'Git failover', sub: 'Gitea mirror', state: 'Decided', chosen: 'Gitea mirror',
    context: 'Builds stop when GitHub is down.', optionCols: ['Switch time'],
    options: [{ option: 'Gitea mirror', values: ['20 min'] }, { option: 'Wait for GitHub', values: ['Unknown'] }],
    recommendation: 'Mirror every push to Gitea.', basis: 'S15 failure: GitHub down.', consequences: 'Runners can switch remotes in 20 minutes.', links: ['D-010'],
    history: [{ what: 'Decided', who: 'Bernard George', when: '5 Dec', tone: 'green' }],
  },
  {
    id: 'ADR-005', title: 'One database', short: 'One database', sub: 'PostgreSQL 16', state: 'Decided', chosen: 'PostgreSQL 16',
    context: 'Several services need storage.', optionCols: ['Stores'],
    options: [{ option: 'PostgreSQL 16', values: ['1'] }, { option: 'One per service', values: ['4'] }],
    recommendation: 'One PostgreSQL 16 with schemas per service.', basis: 'DX1 stack lock.', consequences: 'One backup job, one recovery drill.', links: ['NFR-012'],
    history: [{ what: 'Decided', who: 'Janet James', when: '3 Dec', tone: 'green' }],
  },
  {
    id: 'ADR-004', title: 'Worker queue', short: 'Worker queue', sub: 'Redis, RQ', state: 'Decided', chosen: 'Redis, RQ',
    context: 'Packets and backups run in the background.', optionCols: ['Fit'],
    options: [{ option: 'Redis, RQ', values: ['In stack lock'] }, { option: 'RabbitMQ', values: ['Outside lock'] }],
    recommendation: 'Redis with RQ.', basis: 'DX1 stack lock.', consequences: 'Redis is D1; no backup needed.', links: ['S13 Redis'],
    history: [{ what: 'Decided', who: 'Janet James', when: '2 Dec', tone: 'green' }],
  },
  {
    id: 'ADR-003', title: 'Edge on Cloudflare', short: 'Edge on Cloudflare', sub: 'DNS, TLS, WAF', state: 'Decided', chosen: 'Cloudflare',
    context: 'Public traffic needs TLS and protection.', optionCols: ['WAF'],
    options: [{ option: 'Cloudflare', values: ['Yes'] }, { option: 'Nginx only', values: ['No'] }],
    recommendation: 'Cloudflare in front of both hosts.', basis: 'S14 T-13.', consequences: 'Origin accepts Cloudflare addresses only.', links: ['T-05', 'T-13'],
    history: [{ what: 'Decided', who: 'Janet James', when: '1 Dec', tone: 'green' }],
  },
  {
    id: 'ADR-002', title: 'Hosting', short: 'Hosting', sub: 'Superseded by ADR-007', state: 'Superseded', supersededBy: 'ADR-007', chosen: 'Hosted chat service',
    context: 'First choice for GCOM chat was a hosted service.', optionCols: ['USD a month'],
    options: [{ option: 'Hosted chat service', values: ['120'] }, { option: 'Self-host', values: ['0'] }],
    recommendation: 'Hosted chat service.', basis: 'Early cost estimate.', consequences: 'Messages held by a third party.', links: ['ADR-007'],
    history: [{ what: 'Decided', who: 'Bernard George', when: '20 Nov', tone: 'green' }, { what: 'Superseded by ADR-007', who: 'Bernard George', when: '8 Dec', tone: 'grey' }],
  },
  {
    id: 'ADR-001', title: 'One repository', short: 'One repository', sub: 'Monorepo', state: 'Decided', chosen: 'Monorepo',
    context: 'Front end, API and workers change together.', optionCols: ['Repos'],
    options: [{ option: 'Monorepo', values: ['1'] }, { option: 'Repo per service', values: ['4'] }],
    recommendation: 'One repository.', basis: 'D-010.', consequences: 'One pipeline; packets touch one repo.', links: ['D-010'],
    history: [{ what: 'Decided', who: 'Janet James', when: '18 Nov', tone: 'green' }],
  },
]

/** An ADR AI drafts from the latest simulation and checks. */
export const aiDraftAdr: Adr = {
  id: 'ADR-011', title: 'Media retention rule', short: 'Media retention', sub: 'Disk headroom', state: 'Draft',
  context: 'S15 run 6 shows VPS1 disk reaching 80 per cent in November at 12 GB of Ping media a month.',
  optionCols: ['Disk in Dec', 'USD a month', 'Effort'],
  options: [
    { option: 'Delete media after 2 years', values: ['85%', '0', 'Low'] },
    { option: 'Move media older than 90 days to object storage', values: ['52%', '6', 'Medium'] },
    { option: 'Larger VPS1 disk', values: ['56%', '24', 'Low'] },
  ],
  recommendation: 'Move media older than 90 days to object storage; it keeps headroom for 18 months at the lowest cost.',
  basis: 'S15 run 6, NFR-018, S13 Synapse media.',
  consequences: 'Adds one worker job and one interface with a generated contract; old media loads in about 2 seconds.',
  links: ['S15 run 6', 'NFR-018', 'S13 Synapse media'],
  history: [{ what: 'Drafted by AI', who: 'For Janet James', when: 'Today' }],
}

/* ---------- S17 Architecture review and approval ---------- */

export interface ReviewComment {
  id: string; title: string; by: string; element: string; screen: string
  kind: 'Blocking' | 'Normal' | 'Proposal'
  state: 'Open' | 'Resolved' | 'Answered' | 'Proposal'
  fixFor?: string; assignee?: string
}
export const reviewComments: ReviewComment[] = [
  { id: 'C-1', title: 'Worker needs a memory limit', by: 'Janet James', element: 'Workers', screen: 'S12', kind: 'Blocking', state: 'Open', assignee: 'Zain Israr' },
  { id: 'C-2', title: 'Synapse media has no backup', by: 'Security reviewer', element: 'Synapse media', screen: 'S13', kind: 'Blocking', state: 'Open', assignee: 'Janet James' },
  { id: 'C-3', title: 'Fix drafted for 2: nightly media job', by: 'GACT AI', element: 'Synapse media', screen: 'S13', kind: 'Proposal', state: 'Proposal', fixFor: 'C-2' },
  { id: 'C-6', title: 'Fix drafted for 1: 2 GB memory limit on workers', by: 'GACT AI', element: 'Workers', screen: 'S12', kind: 'Proposal', state: 'Proposal', fixFor: 'C-1' },
  { id: 'C-4', title: 'Workers and API share Redis', by: 'Zain Israr', element: 'Redis', screen: 'S12', kind: 'Normal', state: 'Resolved' },
  { id: 'C-5', title: 'Why not the standby now?', by: 'Bernard George', element: 'ADR-010', screen: 'S16', kind: 'Normal', state: 'Answered' },
  { id: 'C-7', title: 'Label the trust zone on the network view', by: 'Security reviewer', element: 'Production trust zone', screen: 'S14', kind: 'Normal', state: 'Resolved' },
]

export const REVIEW_ELEMENTS = [
  { element: 'Workers', screen: 'S12' }, { element: 'API', screen: 'S12' }, { element: 'Redis', screen: 'S12' }, { element: 'Web', screen: 'S12' },
  { element: 'Synapse media', screen: 'S13' }, { element: 'PostgreSQL 16', screen: 'S13' }, { element: 'GACT API contract', screen: 'S13' },
  { element: 'Production trust zone', screen: 'S14' }, { element: 'Agents gateway', screen: 'S14' },
  { element: 'Recovery, VPS1 lost', screen: 'S15' }, { element: 'ADR-009', screen: 'S16' }, { element: 'ADR-010', screen: 'S16' },
]

export interface ApprovalStep { id: string; role: string; person: string; need: 'edit' | 'approve'; state: 'Done' | 'Waiting' | 'Approved'; note?: string; at?: string; by?: string }
export const approvalRoute: ApprovalStep[] = [
  { id: 'challenger', role: 'Challenger, AI', person: 'Codex', need: 'edit', state: 'Done', note: '4 closed' },
  { id: 'technical', role: 'Technical', person: 'Janet James', need: 'edit', state: 'Waiting' },
  { id: 'security', role: 'Security reviewer', person: 'Security reviewer', need: 'edit', state: 'Waiting' },
  { id: 'owner', role: 'Business owner', person: 'Business owner', need: 'edit', state: 'Waiting' },
  { id: 'ceo', role: 'CEO', person: 'Bernard George', need: 'approve', state: 'Waiting' },
]

export const FITNESS_RULES = [
  { rule: 'Every container declares a memory limit', element: 'All containers' },
  { rule: 'Only packages in the DX1 stack lock', element: 'All repositories' },
  { rule: 'API never reads the Synapse database directly', element: 'API, Synapse' },
  { rule: 'Every interface keeps its generated contract', element: '11 interfaces' },
  { rule: 'Every D2 store has a backup job', element: '5 data stores' },
  { rule: 'Agents gateway holds no secrets', element: 'Agents gateway' },
]
