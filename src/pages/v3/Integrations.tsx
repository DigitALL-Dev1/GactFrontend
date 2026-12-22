import { useEffect, useRef, useState } from 'react'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import { callLog, connectors, endpoints, type Connector } from '../../data/develop2'
import { useStore } from '../../state/store'
import '../../styles/develop2.css'

type Env = 'staging' | 'production'
const healthTone = (h: Connector['health']) => (h === 'OK' ? 'green' : h === 'Errors' ? 'amber' : 'red')
/** Credential state only, never the value (FR-DEV-08). */
const credState = (c: Connector) => (c.credential.set ? `Set, rotated ${c.credential.rotated}` : 'Not set')

/** Values that look real rather than synthetic: an email outside example or .test domains, or a key-like string. */
function realLooking(body: string): string | null {
  const emails = body.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) ?? []
  const real = emails.find((e) => !/@(example\.(com|org|test)|[\w-]+\.test)$/i.test(e))
  if (real) return 'The body holds an email address that is not synthetic. Use an example.test address.'
  if (/(sk-|ghp_|xox[bp]-|AKIA)[A-Za-z0-9]{6,}/.test(body)) return 'The body holds something that looks like a key or token. Keys are never sent from the console.'
  return null
}

/** S30 Integrations and API console (FR-DEV-08): connector health, credential state without values, call log, OpenAPI explorer on staging. */
export default function Integrations() {
  const { log, toast, addTask, user } = useStore()
  const [selected, setSelected] = useState<string>('cloudflare')
  const [showAll, setShowAll] = useState(false)
  const [endpointId, setEndpointId] = useState(endpoints[0].id)
  const [env, setEnv] = useState<Env>('staging')
  const [body, setBody] = useState(endpoints[0].body ?? '')
  const [pathId, setPathId] = useState('B-7')
  const [busy, setBusy] = useState(false)
  const [response, setResponse] = useState<{ status: string; ms: number; body: string; error?: boolean } | null>(null)
  const [explain, setExplain] = useState(false)
  const [rotate, setRotate] = useState<Connector | null>(null)
  const [testing, setTesting] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const testTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(testTimer.current) }, [])

  const ep = endpoints.find((e) => e.id === endpointId)!
  const conn = connectors.find((c) => c.id === selected)!
  const listed = showAll ? connectors : connectors.slice(0, 6)
  const errors24h = callLog.filter((l) => l.status >= 400).length + 3
  const connLog = callLog.filter((l) => l.connector === selected)

  function pickEndpoint(id: string) {
    const e = endpoints.find((x) => x.id === id)!
    setEndpointId(id)
    setBody(e.body ?? '')
    setResponse(null)
  }

  function tryIt() {
    if (env === 'production') {
      setResponse({ status: 'Refused', ms: 0, body: 'Try it calls staging only. Production is never called from the console.', error: true })
      log('Refused API console call to production', `${ep.method} ${ep.path}`)
      toast('Refused: Try it calls staging only.', 'red')
      return
    }
    if (ep.method === 'POST') {
      try { JSON.parse(body) } catch {
        setResponse({ status: '400 Bad request', ms: 0, body: 'The body is not valid JSON.', error: true })
        return
      }
      const bad = realLooking(body)
      if (bad) { setResponse({ status: 'Refused', ms: 0, body: bad, error: true }); return }
    }
    setBusy(true)
    setResponse(null)
    const path = ep.path.replace('{id}', pathId || 'B-7')
    log('Called staging API with synthetic data', `${ep.method} ${path}`)
    timer.current = window.setTimeout(() => {
      setResponse({ ...ep.response })
      setBusy(false)
    }, Math.min(1200, 300 + ep.response.ms / 4))
  }

  function testConnection(c: Connector) {
    setTesting(c.id)
    testTimer.current = window.setTimeout(() => {
      setTesting(null)
      const ok = c.health === 'OK'
      toast(ok ? `${c.name}: connection OK.` : `${c.name}: 429 rate limit, retry after 60 s.`, ok ? 'green' : 'red')
      log('Tested connector', c.name)
    }, 1000)
  }

  const keyFigures: KeyFigure[] = [
    { label: 'Connectors', value: connectors.length, tone: connectors.some((c) => c.health !== 'OK') ? 'amber' : 'green', trend: `${connectors.filter((c) => c.health !== 'OK').length} with errors` },
    { label: 'Errors, 24 h', value: errors24h, tone: 'amber', trend: 'Mostly Cloudflare 429',
      why: {
        reasons: ['Cloudflare returns 429 rate limits to the DNS drift check', 'The drift check runs every minute'],
        facts: [
          { fact: '3 Cloudflare 429s between 09:56 and 09:58', source: 'Call log' },
          { fact: 'Cloudflare error rate 3.1 per cent', source: 'Connector health' },
        ],
        rationale: 'Polling every minute exceeds the token\'s rate limit when other DNS jobs run.',
        validation: 'Every error in the log is a 429 from Cloudflare GET. Consistent with the records.',
      } },
    { label: 'Credentials', value: 'On server', tone: 'blue', trend: 'Never displayed in GACT' },
  ]

  return (
    <Page
      code="S30"
      crumbs={[{ label: 'Develop', to: '/dev' }, { label: 'Integrations' }]}
      actions={{
        primary: { label: busy ? 'Calling staging…' : 'Try on staging', onClick: tryIt, disabled: busy, reason: 'A call is running' },
        secondary: [{ label: 'Explain error', onClick: () => setExplain(true) }],
      }}
      keyFigures={keyFigures}
      tips={[
        'Cloudflare errors are 429 rate limits from the drift check every minute. Move it to every 10 minutes.',
        'The API token is scoped to DNS edit only, as required. No change needed there.',
      ]}
    >
      <div className="grid g-wide-left">
        <div className="stack">
          <Panel title="Connectors" id="connectors" sub={`${listed.length} of ${connectors.length}`}
            actions={<button className="btn btn-secondary btn-sm" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${connectors.length}`}</button>}>
            <DataTable
              caption="Connectors. Select one to see its detail and call log."
              rows={listed}
              rowKey={(c) => c.id}
              selectedKey={selected}
              onRowClick={(c) => setSelected(c.id)}
              columns={[
                { key: 'n', header: 'Connector', primary: true, render: (c) => c.name },
                { key: 'h', header: 'Health', render: (c) => <Badge tone={healthTone(c.health)}>{c.health}</Badge> },
                { key: 'l', header: 'Last call', render: (c) => c.lastCall },
                { key: 'e', header: 'Error rate', render: (c) => `${c.errorRate.toFixed(1)}%` },
                { key: 'c', header: 'Credential', render: (c) => <span>{credState(c)}<br /><span className="muted small">{c.credential.scope}</span></span> },
              ]}
            />
          </Panel>

          <Panel title="OpenAPI explorer" id="openapi" badge={<Badge tone={env === 'staging' ? 'blue' : 'red'}>{env === 'staging' ? 'Staging, synthetic data' : 'Production: refused'}</Badge>}>
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <Field label="Endpoint" htmlFor="api-endpoint">
                <select id="api-endpoint" className="input" value={endpointId} onChange={(e) => pickEndpoint(e.target.value)}>
                  {endpoints.map((e) => <option key={e.id} value={e.id}>{e.method} {e.path}, {e.summary}</option>)}
                </select>
              </Field>
              <Field label="Environment" htmlFor="api-env">
                <select id="api-env" className="input" value={env} onChange={(e) => { setEnv(e.target.value as Env); setResponse(null) }}>
                  <option value="staging">Staging (synthetic)</option>
                  <option value="production">Production</option>
                </select>
              </Field>
              {ep.path.includes('{id}') && (
                <Field label="id" htmlFor="api-id">
                  <input id="api-id" className="input" value={pathId} onChange={(e) => setPathId(e.target.value)} style={{ width: 120 }} />
                </Field>
              )}
            </div>
            {env === 'production' && <p className="disabled-reason mt" role="alert">Try it calls staging only. A call to production will be refused.</p>}
            <div className="row mt">
              <span className={`method ${ep.method}`}>{ep.method}</span>
              <span className="mono">{ep.path.replace('{id}', pathId || '{id}')}</span>
            </div>
            <div className="api-pane mt">
              <div>
                <label htmlFor="api-body" className="muted small">Request body</label>
                {ep.method === 'POST'
                  ? <textarea id="api-body" className="api-body" value={body} onChange={(e) => setBody(e.target.value)} spellCheck={false} />
                  : <pre className="code-view" id="api-body">{'// GET request, no body'}</pre>}
              </div>
              <div>
                <span className="muted small">Response</span>
                <pre className="code-view" aria-live="polite" style={response?.error ? { color: '#ffb4a8' } : undefined}>
                  {busy ? 'Calling staging…' : response ? `${response.status}${response.ms ? ` ${response.ms} ms` : ''}\n${response.body}` : 'Press Try on staging to send this request with synthetic data.'}
                </pre>
              </div>
            </div>
          </Panel>
        </div>

        <div className="stack">
          <Panel title={conn.name} id="connector-detail" badge={<Badge tone={healthTone(conn.health)}>{conn.health}</Badge>}>
            <div className="kv"><span className="k">Last call</span><span className="v">{conn.lastCall}</span></div>
            <div className="kv"><span className="k">Error rate</span><span className="v">{conn.errorRate.toFixed(1)}%</span></div>
            <div className="kv"><span className="k">Credential</span><span className="v">{conn.credential.kind}: {credState(conn)}</span></div>
            <div className="kv"><span className="k">Scope</span><span className="v" style={{ fontSize: 16 }}>{conn.credential.scope}</span></div>
            <p className="secret-note">The value stays on the server and is never displayed, copied or sent to the browser.</p>
            <div className="btn-row">
              <button className="btn btn-secondary btn-sm" disabled={testing === conn.id} onClick={() => testConnection(conn)}>{testing === conn.id ? 'Testing…' : 'Test connection'}</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setRotate(conn)}>Request rotation</button>
              <button className="btn btn-secondary btn-sm" disabled title="Credentials are never displayed">Show value</button>
            </div>
            <p className="muted small">Show value is not available: credentials are never displayed.</p>
          </Panel>

          <Panel title="Webhook and call log" id="call-log" sub={`${conn.name}: ${connLog.length} calls`}>
            <ul className="list-plain mono call-log" aria-label="Webhook and call log">
              {callLog.map((l, i) => (
                <li key={i} className={`${l.status >= 400 ? 'err' : ''}`} style={{ fontWeight: l.connector === selected ? 700 : 400, opacity: l.connector === selected ? 1 : 0.6 }}>
                  {l.time} {l.text}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Modal open={explain} title="Explain error: Cloudflare 429" onClose={() => setExplain(false)}>
        <AiPanel
          title="AI explanation"
          confirmLabel="Create task to change the schedule"
          onConfirm={() => {
            addTask({ title: 'Move Cloudflare DNS drift check from every minute to every 10 minutes', assignee: user.initials, due: '18 Dec', column: 'To do', tag: 'Integration', tagTone: 'amber' })
            log('Created task from AI explanation', 'Cloudflare 429')
            toast('Task created.', 'violet')
            setExplain(false)
          }}
          onDismiss={() => setExplain(false)}
        >
          <p>Cloudflare returned 429 Too Many Requests three times between 09:56 and 09:58. The DNS drift check calls GET /zones every minute and shares the token's rate limit with other DNS jobs.</p>
          <p>Run the drift check every 10 minutes. The token scope, DNS edit only, is correct and needs no change.</p>
          <p className="muted small">Evidence: call log 09:56 to 09:58, error rate 3.1 per cent. A person confirms before a task is created.</p>
        </AiPanel>
      </Modal>

      <Modal open={rotate !== null} title={`Request rotation: ${rotate?.name ?? ''}`} onClose={() => setRotate(null)}>
        {rotate && (
          <div className="stack">
            <p>The key holder rotates the {rotate.credential.kind.toLowerCase()} on the server. GACT records the date; the new value is never shown here.</p>
            <p className="muted small">Current state: {credState(rotate)}.</p>
            <div className="btn-row">
              <button className="btn btn-primary" onClick={() => {
                addTask({ title: `Rotate ${rotate.credential.kind} for ${rotate.name}`, assignee: 'JJ', due: '19 Dec', column: 'To do', tag: 'Key holder', tagTone: 'grey' })
                log('Requested credential rotation', rotate.name)
                toast('Rotation requested from the key holder.', 'blue')
                setRotate(null)
              }}>Send request</button>
              <button className="btn btn-secondary" onClick={() => setRotate(null)}>Cancel</button>
            </div>
          </div>
        )}
      </Modal>
    </Page>
  )
}
