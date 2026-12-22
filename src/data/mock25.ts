// Synthetic data for the screens added in PRD V2.5 (S21 to S31).
import type { Tone } from './mock'

export interface Decision { id: string; decision: string; options: string; by: string; date: string; review: string; source?: string }
export const decisions: Decision[] = [
  { id: 'D-012', decision: 'Combine Alpha and Beta', options: 'Separate, combined', by: 'Bernard George', date: '15 Dec', review: '22 Dec' },
  { id: 'D-011', decision: 'Claude builds, Codex reviews', options: '3 options', by: 'Bernard George', date: '15 Dec', review: 'G9' },
  { id: 'D-010', decision: 'GitHub Free primary, Gitea mirror', options: 'GitHub, GitLab', by: 'Bernard George', date: '15 Dec', review: '31 Mar' },
  { id: 'D-009', decision: 'GX1X mobile first', options: 'GX1, GX1X', by: 'Bernard George', date: '15 Dec', review: 'G9' },
  { id: 'D-008', decision: 'Budget open, optimised', options: 'Capped, open', by: 'Bernard George', date: '15 Dec', review: 'G3' },
  { id: 'D-007', decision: 'Janet James key holder', options: 'Janet, XASSIO', by: 'Bernard George', date: '8 Dec', review: 'Quarterly' },
]

export interface Issue { id: string; issue: string; owner: string; due: string; state: 'Open' | 'Closed' | 'Escalated'; tone: Tone }
export const issues: Issue[] = [
  { id: 'I-005', issue: 'git.greendigitall.com down', owner: 'Janet James', due: '16 Dec', state: 'Open', tone: 'red' },
  { id: 'I-004', issue: 'VPS2 size unknown', owner: 'Janet James', due: '16 Dec', state: 'Open', tone: 'amber' },
  { id: 'I-003', issue: 'Rates not set', owner: 'Bernard George', due: '17 Dec', state: 'Open', tone: 'amber' },
  { id: 'I-002', issue: 'Voice option', owner: 'Bernard George', due: '18 Dec', state: 'Open', tone: 'grey' },
  { id: 'I-001', issue: 'Logo file', owner: 'Claude', due: '15 Dec', state: 'Closed', tone: 'green' },
]

export const risks = [
  { id: 'R-006', risk: 'VPS2 memory above 70 per cent during builds', owner: 'Janet James', rating: 'High', tone: 'red' as Tone },
  { id: 'R-005', risk: 'Hourly rates not set before week 1 report', owner: 'Bernard George', rating: 'Medium', tone: 'amber' as Tone },
  { id: 'R-004', risk: 'Agent stalls on code generation', owner: 'Zain Israr', rating: 'Medium', tone: 'amber' as Tone },
  { id: 'R-003', risk: 'Mirror drift between GitHub and Gitea', owner: 'Janet James', rating: 'Low', tone: 'green' as Tone },
  { id: 'R-002', risk: 'Client copies issued unsigned', owner: 'Bernard George', rating: 'Low', tone: 'green' as Tone },
  { id: 'R-001', risk: 'Token spend above envelope', owner: 'Bernard George', rating: 'Low', tone: 'green' as Tone },
]

export const rcas = [
  { id: 'RCA-002', trigger: 'S2 incident T-0142', system: "H'FORCE 1.4.2", state: 'Awaiting proof', tone: 'amber' as Tone },
  { id: 'RCA-001', trigger: 'Failed release GACT-R-0000', system: 'GACT 2.0.0-rc1', state: 'Closed', tone: 'green' as Tone },
]

export const fiveWhys = [
  'Requests failed: database timeout',
  'Timeout: new index missing',
  'Missing: migration ran out of order',
  'Out of order: two releases same day',
  'Root cause: sequence check skipped',
]

export interface RcaAction { action: string; type: 'Preventive' | 'Corrective' | 'Detective'; owner: string; due: string; proof: string | null }
export const rcaActions: RcaAction[] = [
  { action: 'Enforce release sequence', type: 'Preventive', owner: 'Janet James', due: '18 Dec', proof: 'Test added' },
  { action: 'Add index, re-run', type: 'Corrective', owner: 'Zain Israr', due: '16 Dec', proof: 'Done' },
  { action: 'Probe for leave flow', type: 'Detective', owner: 'Janet James', due: '20 Dec', proof: null },
  { action: 'Runbook update', type: 'Preventive', owner: 'Claude', due: '17 Dec', proof: null },
]

export const repos = [
  { repo: 'gact-app', branch: 'main', commit: 'a41f2e3, 10:31', pipeline: 'Green', run: 1842 },
  { repo: 'gact-infra', branch: 'main', commit: '77ab019, 09:15', pipeline: 'Green', run: 611 },
  { repo: 'gact-pipeline', branch: 'main', commit: '0c9d771, 08:50', pipeline: 'Green', run: 233 },
  { repo: 'hforce-app', branch: 'main', commit: '21fd715, 8 Dec', pipeline: 'Failed', run: 907 },
]

export const runners = [
  { runner: 'build-1', host: 'VPS2', use: 'Build, test', state: 'Busy' },
  { runner: 'build-2', host: 'VPS2', use: 'Build, test', state: 'Idle' },
  { runner: 'agent-1', host: 'VPS2', use: 'Agents', state: 'Busy' },
  { runner: 'deploy-1', host: 'VPS1', use: 'Deploy only', state: 'Idle' },
]

export const pipelineStages = [
  { stage: 'Lint and types', time: '42 s' },
  { stage: 'Unit tests', time: '1 m 50 s' },
  { stage: 'Contract tests', time: '58 s' },
  { stage: 'Security scan', time: '1 m 12 s' },
  { stage: 'Build and sign image', time: '2 m 05 s' },
  { stage: 'Deploy to VPS2 staging', time: '' },
  { stage: 'Black box and widths', time: '' },
]

export const agentRuns = [
  { agent: 'Builder', engine: 'Claude Code', model: 'Pinned', packet: 'P-0219', tokens: '212 k', cost: 1.32, result: 'Verified', tone: 'green' as Tone },
  { agent: 'Reviewer', engine: 'Codex', model: 'Pinned', packet: 'P-0219', tokens: '61 k', cost: 0.38, result: 'Approved', tone: 'green' as Tone },
  { agent: 'Builder', engine: 'Claude Code', model: 'Pinned', packet: 'P-0220', tokens: '340 k', cost: 2.1, result: 'Tests fail', tone: 'amber' as Tone },
  { agent: 'Black box', engine: 'Codex', model: 'Pinned', packet: 'S12', tokens: '98 k', cost: 0.61, result: '4 tests', tone: 'green' as Tone },
  { agent: 'Programme Director', engine: 'Claude', model: 'Pinned', packet: 'Daily', tokens: '45 k', cost: 0.28, result: 'Report sent', tone: 'green' as Tone },
  { agent: 'Screen designer', engine: 'Claude Code', model: 'Pinned', packet: 'S24', tokens: '150 k', cost: 0.95, result: 'Draft', tone: 'blue' as Tone },
  { agent: 'Release manager', engine: 'Claude', model: 'Pinned', packet: 'R-0001', tokens: '30 k', cost: 0.19, result: 'Record ready', tone: 'green' as Tone },
]

export const hardSteps = [
  { step: 'Code generation', timeout: '45 min', state: 'P-0220 retry 2', tone: 'amber' as Tone, retries: 2 },
  { step: 'Deploy', timeout: '15 min', state: 'Clear', tone: 'green' as Tone, retries: 0 },
  { step: 'Mirror sync', timeout: '30 min', state: 'Clear', tone: 'green' as Tone, retries: 0 },
  { step: 'DNS change', timeout: '10 min', state: 'Clear', tone: 'green' as Tone, retries: 0 },
]

export const servers = [
  { name: 'VPS1, Production', cpu: 12, mem: 34, disk: 28, version: '2.0.0-rc2 not live', tone: 'grey' as Tone },
  { name: 'VPS2, Dev, test, Gitea, runners', cpu: 38, mem: 71, disk: 54, version: '2.0.0-rc2 staging', tone: 'green' as Tone },
]

export const dnsRecords = [
  { record: 'gact', target: 'VPS1', proxy: 'On', state: 'Planned', tone: 'grey' as Tone },
  { record: 'gact-staging', target: 'VPS2', proxy: 'On', state: 'Live', tone: 'green' as Tone },
  { record: 'hforce-staging', target: 'VPS2', proxy: 'On', state: 'Live', tone: 'green' as Tone },
  { record: 'gitea', target: 'VPN only', proxy: 'Off', state: 'Private', tone: 'blue' as Tone },
]

export const logLines = [
  '10:42:01 INFO deploy rc2 pulled sha 9f2c',
  '10:42:04 INFO migration 0042 applied',
  '10:42:09 INFO health check passed',
  '10:42:10 INFO smoke test 12 of 12',
  '10:42:31 WARN slow query 840 ms /api/v2/cost',
  '10:43:02 INFO suite started: nmap testssl',
  '10:43:40 INFO zap passive: 0 high',
  '10:44:05 INFO nuclei safe: 0 high',
]

export const moreLogLines = [
  'INFO probe /health 200 41 ms',
  'INFO runner build-1 job 1843 started',
  'INFO mirror sync gitea ok',
  'WARN memory 71 per cent on vps2',
  'INFO cache hit ratio 0.93',
  'INFO probe /api/v2/portfolio 200 120 ms',
]

export interface LivePacket { id: string; title: string; engine: string; progress: number; state: string; tone: Tone; file: string; code: string[]; tests: string[] }
export const livePackets: LivePacket[] = [
  {
    id: 'P-0221', title: 'decisions API', engine: 'Claude Code', progress: 72, state: 'Writing tests', tone: 'blue',
    file: 'backend/app/registers/decisions.py',
    code: [
      "@router.post('/decisions', status_code=201)",
      'async def record_decision(body: DecisionIn, user=Depends(person)):',
      '    if user.is_agent:',
      "        raise HTTPException(403, 'agents cannot record decisions')",
      '    entry = await repo.add(body, decided_by=user.id)',
      "    await audit.write('decision.recorded', entry.id, user.id)",
      '    return entry',
      '',
      'def test_agent_cannot_record_decision(client, agent_token):',
      "    r = client.post('/decisions', headers=agent_token, json=SAMPLE)",
      '    assert r.status_code == 403',
      '',
      'def test_decision_needs_evidence(client, ceo_token):',
      "    r = client.post('/decisions', headers=ceo_token, json={**SAMPLE, 'evidence': []})",
      '    assert r.status_code == 422',
    ],
    tests: ['test_record_decision_ok', 'test_agent_cannot_record_decision', 'test_decision_needs_evidence', 'test_decision_written_to_audit'],
  },
  {
    id: 'P-0222', title: 'GDOC minutes', engine: 'Claude Code', progress: 35, state: 'Writing code', tone: 'blue',
    file: 'backend/app/gdoc/minutes.py',
    code: [
      'async def file_minutes(meeting: Meeting, approved_by: Person) -> Document:',
      '    doc = Document.new(meeting.title, standard="GIDCV2")',
      '    doc.link(meeting.transcript_url, meeting.recording_url)',
      '    for pointer in meeting.action_pointers:',
      '        await board.create_task(pointer, source=doc.id)',
      '    return await register.issue(doc, approved_by)',
    ],
    tests: ['test_minutes_filed', 'test_one_task_per_pointer'],
  },
  {
    id: 'P-0223', title: 'S26 screen', engine: 'Codex', progress: 90, state: 'Reviewing', tone: 'violet',
    file: 'frontend/src/pages/Meetings.tsx',
    code: [
      'export default function Meetings() {',
      '  const { meetings } = useGcom()',
      '  const canStart = meeting.agenda.length > 0',
      '  return <Button disabled={!canStart}>Start in Google Meet</Button>',
      '}',
    ],
    tests: ['start_disabled_without_agenda', 'renders_at_360'],
  },
  {
    id: 'P-0220', title: 'pipeline view', engine: 'Claude Code', progress: 50, state: 'Retry 2', tone: 'amber',
    file: 'frontend/src/pages/Pipelines.tsx',
    code: ['// Retry 2 after timeout in code generation.', 'export function PipelineStages({ run }: Props) {', '  return run.stages.map(renderStage)', '}'],
    tests: ['test_stage_order'],
  },
]

export interface Meeting {
  id: string; title: string; when: string; agenda: string[]; attendees: string[]; minutes: string[]
  recorded: boolean; transcribed: boolean; minutesApproved: boolean; past: boolean
  items: { item: string; type: 'Action' | 'Decision' | 'Issue'; owner: string; due: string }[]
}
export const meetings: Meeting[] = [
  {
    id: 'm1', title: 'GACT daily stand-up', when: 'Thu 17 Dec, 08:30', agenda: ['Yesterday', 'Today', 'Blockers'], attendees: ['Bernard George', 'Janet James', 'Zain Israr'],
    minutes: [], recorded: false, transcribed: false, minutesApproved: false, past: false, items: [],
  },
  {
    id: 'm2', title: 'Foundation checkpoint', when: 'Thu 17 Dec, 16:00', agenda: [], attendees: ['Bernard George', 'Janet James'],
    minutes: [], recorded: false, transcribed: false, minutesApproved: false, past: false, items: [],
  },
  {
    id: 'm3', title: 'GACT daily stand-up', when: 'Wed 16 Dec, 08:30', agenda: ['Git platform', 'Zain flow', 'VPS2 capacity'], attendees: ['Bernard George', 'Janet James', 'Zain Israr'],
    minutes: ['GitHub Free primary, Gitea failover confirmed.', 'GitLab to be imported, then read-only 30 days.', 'Zain flow reviewed; voice intake added.', 'VPS2 capacity check due Thu 12:00.'],
    recorded: true, transcribed: true, minutesApproved: true, past: true,
    items: [
      { item: 'Import GitLab repos', type: 'Action', owner: 'Janet James', due: '17 Dec' },
      { item: 'Voice intake on S03', type: 'Action', owner: 'Zain Israr', due: '18 Dec' },
      { item: 'Gitea behind VPN', type: 'Decision', owner: 'Bernard George', due: '16 Dec' },
      { item: 'VPS2 capacity', type: 'Issue', owner: 'Janet James', due: '17 Dec' },
    ],
  },
  {
    id: 'm4', title: 'Git platform decision', when: 'Wed 16 Dec, 14:00', agenda: ['Options', 'Cost', 'Decision'], attendees: ['Bernard George', 'Janet James'],
    minutes: ['GitHub Free as primary.', 'Gitea on VPS2 as mirror and failover.', 'Actions spend limit set to USD 0.'],
    recorded: true, transcribed: true, minutesApproved: false, past: true,
    items: [
      { item: 'Set Actions limit to USD 0', type: 'Action', owner: 'Janet James', due: '17 Dec' },
      { item: 'Register mirror for every repo', type: 'Action', owner: 'Janet James', due: '18 Dec' },
    ],
  },
]

export const objectives = [
  { trace: 'AO1', objective: 'Financial control and liquidity', programmes: 'Cost ledger', spend: 40, status: 'On track', tone: 'green' as Tone },
  { trace: 'AO4', objective: 'Growth, ten must-wins', programmes: 'TEA, GINFINA', spend: 210, status: 'Watch', tone: 'amber' as Tone },
  { trace: 'AO5', objective: 'Capability, AI-first', programmes: "GACT 2.0, H'FORCE", spend: 640, status: 'On track', tone: 'green' as Tone },
  { trace: 'BO2', objective: 'Recurring service engine', programmes: 'Monitoring', spend: 0, status: 'Not started', tone: 'grey' as Tone },
  { trace: 'BO4', objective: 'Energy AI business', programmes: 'GINFINA, GACT', spend: 260, status: 'Watch', tone: 'amber' as Tone },
]
export const unplanned = [
  { item: 'Ples SMS', spend: 25 },
  { item: 'Logo refresh', spend: 10 },
]

export const boardMeasures = [
  { measure: '13 DigitALL paying clients', target: '10 by Mar', actual: '0' },
  { measure: 'Agents live, Wave 1 and 2', target: 'All', actual: 'Wave 1 part' },
  { measure: 'Systems with value report', target: '100 per cent', actual: '1 of 4' },
]

export interface Email {
  id: string; from: string; subject: string; project: string | null; proposed?: string; when: string; box: 'Inbox' | 'Sent' | 'Drafts'
  summary: string; actions: { text: string; owner: string }[]; draft: string
}
export const emails: Email[] = [
  {
    id: 'e1', from: 'Zain Israr', subject: 'GACT flow for confirmation', project: 'GACT 2.0', when: 'Wed 16 Dec, 18:29', box: 'Inbox',
    summary: 'Zain mapped the GACT flow to modules M01 to M16 and asks for confirmation before giving a time estimate.',
    actions: [{ text: 'Confirm or correct the GACT flow', owner: 'Bernard George' }, { text: 'Send time estimate per module', owner: 'Zain Israr' }],
    draft: 'Zain,\n\nYour flow is confirmed with two changes:\n1. Code generation builds the full app, not HTML screens only.\n2. CEO approval comes after acceptance.\n\nPlease send the estimate by 12:00.',
  },
  {
    id: 'e2', from: 'Janet James', subject: 'VPS2 capacity and Gitea', project: 'GACT 2.0', when: 'Wed 16 Dec, 16:02', box: 'Inbox',
    summary: 'Janet reports VPS2 memory at 71 per cent with runners and Gitea, and proposes 16 GB.',
    actions: [{ text: 'Approve VPS2 upgrade to 16 GB', owner: 'Bernard George' }],
    draft: 'Janet,\n\nAgreed. Please raise a change request for the 16 GB upgrade so it reaches the decision register.',
  },
  {
    id: 'e3', from: 'XASSIO', subject: 'VPN choice: NetBird', project: 'GACT 2.0', when: 'Wed 16 Dec, 11:40', box: 'Inbox',
    summary: 'XASSIO recommends NetBird for the Gitea VPN and asks for a go-ahead.',
    actions: [{ text: 'Decide VPN product', owner: 'Janet James' }],
    draft: 'Thanks. Janet James will confirm the VPN choice by Friday.',
  },
  {
    id: 'e4', from: 'Saymaa Felix', subject: 'Leave flow test result', project: "H'FORCE", when: 'Tue 15 Dec, 15:10', box: 'Inbox',
    summary: 'Leave flow passed 11 of 12 checks; the payslip link fails on Android.',
    actions: [{ text: 'Raise bug for payslip link on Android', owner: 'Zain Israr' }],
    draft: 'Saymaa,\n\nThank you. A bug is raised for the payslip link and will be fixed in 1.4.3.',
  },
  {
    id: 'e5', from: 'Unknown sender', subject: 'Partnership enquiry', project: null, proposed: 'GINFINA', when: 'Tue 15 Dec, 09:05', box: 'Inbox',
    summary: 'An outside firm asks about a partnership on energy analytics.',
    actions: [],
    draft: 'Thank you for your enquiry. Our team will reply within five working days.',
  },
]

export interface PingMessage { id: string; who: string; when: string; text: string; kind?: 'voice' | 'system' | 'instruction'; ack?: string[]; mine?: boolean }
export const pingRooms = [
  { id: 'gact', name: 'GACT 2.0', group: 'Projects', unread: 5, members: 6, guests: 1, trace: 'AO3' },
  { id: 'hforce', name: "H'FORCE", group: 'Projects', unread: 2, members: 5, guests: 0, trace: 'AO5' },
  { id: 'ples', name: 'Ples SMS', group: 'Projects', unread: 0, members: 4, guests: 0, trace: 'None' },
  { id: 'builders', name: 'DigitALL builders', group: 'Teams', unread: 1, members: 8, guests: 0, trace: '' },
  { id: 'lae', name: 'Field Ops Lae', group: 'Teams', unread: 0, members: 12, guests: 0, trace: '' },
  { id: 'dm-jj', name: 'Janet James', group: 'Direct', unread: 0, members: 2, guests: 0, trace: '' },
  { id: 'dm-zi', name: 'Zain Israr', group: 'Direct', unread: 2, members: 2, guests: 0, trace: '' },
  { id: 'dm-xa', name: 'XASSIO, guest', group: 'Direct', unread: 0, members: 2, guests: 1, trace: '' },
]

export const pingMessages: Record<string, PingMessage[]> = {
  gact: [
    { id: 'p1', who: 'Janet James', when: '09:12', text: 'VPS2 runners are up. Gitea mirror synced 4 minutes ago.' },
    { id: 'p2', who: 'GSignal', when: '09:15', text: 'GSignal: Gate G4 Foundation passed for GACT 2.0', kind: 'system' },
    { id: 'p3', who: 'Zain Israr', when: '09:20', text: 'Inbox screen done. Starting the Ping rooms and the message-to-task action next.', kind: 'voice' },
    { id: 'p4', who: 'Bernard George', when: '09:31', text: 'Please freeze the Ping scope today and confirm by 12:00.', kind: 'instruction', ack: ['Bernard George', 'Janet James'], mine: true },
  ],
  hforce: [
    { id: 'h1', who: 'Saymaa Felix', when: '08:40', text: 'Leave flow test passed 11 of 12.' },
    { id: 'h2', who: 'Zain Israr', when: '08:55', text: 'Payslip link fix in progress.' },
  ],
}

export interface GdocItem { id: string; item: string; type: 'Document' | 'Artifact'; version: string; standard: string; status: string; tone: Tone; owner: string; reviewDue?: boolean }
export const gdocItems: GdocItem[] = [
  { id: 'g1', item: 'GACT 2.0 Framework', type: 'Document', version: 'V2.3', standard: 'GTD', status: 'Issued', tone: 'green', owner: 'Bernard George' },
  { id: 'g2', item: 'GACT 2.0 Framework', type: 'Document', version: 'V2.2', standard: 'GTD', status: 'Superseded', tone: 'grey', owner: 'Bernard George' },
  { id: 'g3', item: 'Git Platform Decision', type: 'Document', version: 'V0.2', standard: 'GTD', status: 'Pre-final', tone: 'amber', owner: 'Bernard George', reviewDue: true },
  { id: 'g4', item: 'Stand-up minutes, 16 Dec', type: 'Document', version: 'V1.0', standard: 'GIDCV2', status: 'Approved', tone: 'green', owner: 'Bernard George' },
  { id: 'g5', item: 'GACT 2.0 PRD', type: 'Document', version: 'V2.5', standard: 'GTD', status: 'For review', tone: 'blue', owner: 'Bernard George', reviewDue: true },
  { id: 'g6', item: 'Training video 04', type: 'Artifact', version: '2.0.0', standard: 'GX1X', status: 'For review', tone: 'blue', owner: 'Claude' },
  { id: 'g7', item: 'Screen set S01 to S31', type: 'Artifact', version: '2.0.0', standard: 'GX1X', status: 'Issued', tone: 'green', owner: 'Zain Israr' },
  { id: 'g8', item: 'Evidence pack R-0001', type: 'Artifact', version: '2.0.0', standard: 'QX1', status: 'Complete', tone: 'green', owner: 'Release manager' },
  { id: 'g9', item: 'Stand-up recording, 16 Dec', type: 'Artifact', version: 'None', standard: 'GCOM', status: 'Restricted', tone: 'amber', owner: 'Bernard George' },
]
