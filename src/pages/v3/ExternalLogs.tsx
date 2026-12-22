import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, BarChart, Field, Modal, Page, Panel, gcomTake, type KeyFigure } from '../../components/ui'
import {
  aiReading, incomingRaw, initialRaw, initialRules, logSources, maskAtIntake, pomTime, similarRca,
  type AlertRule, type Level, type LogEvent, type LogSource,
} from '../../data/develop1'
import { useStore } from '../../state/store'
import '../../styles/develop1.css'

const sourceLabel = (id: string) => logSources.find((s) => s.id === id)?.name.split(/[ ,]/)[0] ?? id
const people = ['Janet James', 'Zain Israr', 'Bernard George']

type LevelFilter = 'all' | 'ERROR' | 'WARN'

function seedEvents(): LogEvent[] {
  const base = Date.now()
  // Oldest first in the seed; shown newest first. The first two are from earlier today (outside the last hour).
  return initialRaw.map((r, i) => maskAtIntake(r, `E-${1000 + i}`, i < 2 ? base - (3 - i) * 3_600_000 : base - (initialRaw.length - i) * 37_000)).reverse()
}

/** S24 External logs and alerts (FR-DEV-10, 11): one verbose stream from external systems, masked at intake, linked, with deduplicated alerts. */
export default function ExternalLogs() {
  const { log, toast, can } = useStore()
  const [sources, setSources] = useState<LogSource[]>(logSources)
  const [events, setEvents] = useState<LogEvent[]>(seedEvents)
  const [rules, setRules] = useState<AlertRule[]>(initialRules)
  const [paused, setPaused] = useState(false)
  const [level, setLevel] = useState<LevelFilter>('all')
  const [source, setSource] = useState<string | null>(null)
  const [lastHour, setLastHour] = useState(true)
  const [open, setOpen] = useState<LogEvent | null>(null)
  const [ruleDraft, setRuleDraft] = useState<Omit<AlertRule, 'id' | 'state' | 'acknowledged' | 'suppressed'> | null>(null)
  const [addingSource, setAddingSource] = useState(false)
  const [newSource, setNewSource] = useState({ name: '', detail: '', expectedMin: 10 })
  const [counters, setCounters] = useState({ events: 48_200, masked: 412 - seedEvents().reduce((s, e) => s + e.masked, 0) })
  const [freshId, setFreshId] = useState<string | null>(null)
  const cursor = useRef(0)
  const seq = useRef(2000)
  const rulesRef = useRef(rules)
  rulesRef.current = rules
  const hits = useRef<Record<string, number[]>>({})

  const maskedTotal = counters.masked + events.reduce((s, e) => s + e.masked, 0)

  // New events arrive every 3 seconds (target: within 30 seconds of the source sending them).
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => {
      const raw = incomingRaw[cursor.current % incomingRaw.length]
      cursor.current++
      const ev = maskAtIntake(raw, `E-${seq.current++}`, Date.now())
      setEvents((list) => [ev, ...list].slice(0, 120))
      setFreshId(ev.id)
      setCounters((c) => ({ ...c, events: c.events + 1 + Math.floor(Math.random() * 40) }))
      setSources((list) => list.map((s) => (s.id === ev.source ? { ...s, lastMin: 0, errors: s.errors + (ev.level === 'ERROR' ? 1 : 0) } : s)))
      evaluateRules(ev)
    }, 3000)
    return () => clearInterval(t)
  }, [paused])

  // FR-DEV-11: a rule counts matching events in its window and raises one alert, not one per event.
  // While it fires, further matches are held back as duplicates.
  function evaluateRules(ev: LogEvent) {
    const raised: AlertRule[] = []
    const next = rulesRef.current.map((r) => {
      if (r.source !== ev.source || r.level !== ev.level) return r
      const windowStart = ev.at - r.windowMin * 60_000
      const list = [...(hits.current[r.id] ?? []), ev.at].filter((t) => t >= windowStart)
      hits.current[r.id] = list
      if (r.state === 'Firing') return { ...r, suppressed: r.suppressed + 1 }
      if (list.length < r.threshold) return r
      const fired: AlertRule = { ...r, state: 'Firing', firedAt: pomTime(new Date(ev.at)).slice(0, 5), acknowledged: false }
      raised.push(fired)
      return fired
    })
    setRules(next)
    raised.forEach((r) => {
      toast(`Alert raised: ${r.name}. Sent once to ${r.owner} through ${r.route}.`, 'red')
      log('Raised alert', `${r.name} to ${r.owner} through ${r.route}`, 'Alert rules')
    })
  }

  const shown = useMemo(() => events.filter((e) =>
    (level === 'all' || e.level === level) && (!source || e.source === source) && (!lastHour || Date.now() - e.at <= 3_600_000)), [events, level, source, lastHour])

  const errorBars = useMemo(() => ['cloudflare', 'synapse', 'mail', 'sentry', 'github', 'vps1'].map((id) => {
    const s = sources.find((x) => x.id === id)!
    return { label: sourceLabel(id), value: s.errors }
  }), [sources])

  const silent = (s: LogSource) => s.lastMin > s.expectedMin
  const sourceState = (s: LogSource): [string, 'red' | 'amber' | 'green'] => silent(s) ? ['Silent', 'amber'] : s.id === 'cloudflare' && s.errors > 20 ? ['Errors', 'red'] : ['OK', 'green']
  const firing = rules.filter((r) => r.state === 'Firing' && !r.acknowledged)
  const errorsHour = sources.reduce((s, x) => s + x.errors, 0) - 16

  function acknowledge(r: AlertRule) {
    setRules((list) => list.map((x) => (x.id === r.id ? { ...x, acknowledged: true } : x)))
    log('Acknowledged alert', r.name)
    toast(`Acknowledged: ${r.name}. Escalation stopped.`, 'green')
  }

  function saveRule() {
    if (!ruleDraft) return
    const rule: AlertRule = { ...ruleDraft, id: `AR-${rules.length + 1}`, state: 'Quiet', acknowledged: false, suppressed: 0 }
    setRules((list) => [...list, rule])
    log('Created alert rule', `${rule.name}, owner ${rule.owner}`)
    toast(`Rule saved. It alerts ${rule.owner} once through ${rule.route}.`, 'green')
    setRuleDraft(null)
  }

  function saveSource() {
    if (!newSource.name.trim()) return
    const s: LogSource = { id: newSource.name.toLowerCase().replace(/\W+/g, '-'), name: newSource.name.trim(), detail: newSource.detail || 'Webhook', expectedMin: newSource.expectedMin, lastMin: 0, errors: 0 }
    setSources((list) => [...list, s])
    log('Added log source', s.name)
    toast(`${s.name} connected. Secrets and personal data are masked at intake.`, 'green')
    setAddingSource(false)
    setNewSource({ name: '', detail: '', expectedMin: 10 })
  }

  const draftFrom = (ev?: LogEvent) => setRuleDraft({
    name: ev ? `${sourceLabel(ev.source)} ${ev.level === 'ERROR' ? 'errors' : 'warnings'} over 5 in 10 min` : '',
    source: ev?.source ?? 'cloudflare', level: ev?.level === 'WARN' ? 'WARN' : 'ERROR', threshold: 5, windowMin: 10,
    owner: 'Janet James', severity: 'S3', route: 'GSignal and Ping',
  })

  const keyFigures: KeyFigure[] = [
    { label: 'Sources', value: sources.length, tone: sources.some(silent) ? 'amber' : 'green', trend: `${sources.filter(silent).length} silent`, why: sources.some(silent) ? { reasons: ['A source sent nothing for longer than its expected interval.'], facts: sources.filter(silent).map((s) => ({ fact: `${s.name}: last event ${s.lastMin} min ago, expected every ${s.expectedMin} min`, source: 'Source health' })), rationale: 'A silent source hides failures; it is shown as silent, not as healthy.', validation: 'Rule "Gitea silent over 30 min" is firing for the same source.' } : undefined },
    { label: 'Events, 1 h', value: `${(counters.events / 1000).toFixed(1)}k`, tone: 'green', trend: paused ? 'Stream paused' : 'Live' },
    { label: 'Errors, 1 h', value: errorsHour, tone: 'red', why: { reasons: ['Cloudflare returns 429 Too Many Requests on the DNS API.'], facts: [{ fact: `Cloudflare ${sources[0].errors} errors in 24 h`, source: 'Errors by source' }, { fact: 'Drift check DC-4471 runs every minute since commit a41e', source: 'Event stream' }], rationale: 'Most errors come from one rate limit, not from many faults.', validation: 'RCA-0011 on 3 Dec fixed the same pattern by restoring a 10 minute interval.' } },
    { label: 'Alerts open', value: firing.length, tone: firing.length ? 'red' : 'green', why: firing.length ? { reasons: firing.map((r) => `${r.name}, owner ${r.owner}`), facts: firing.map((r) => ({ fact: `${r.name} fired at ${r.firedAt}, ${r.suppressed} duplicates held back`, source: 'Alert rules' })), rationale: 'Each rule raises one alert, not one per event. Unacknowledged after 30 minutes it escalates.', validation: 'All open alerts reached their owners through GSignal and Ping.' } : undefined },
    { label: 'Masked', value: maskedTotal, tone: 'green', trend: 'Secrets and personal data, at intake' },
  ]

  return (
    <Page
      code="S24"
      crumbs={[{ label: 'Develop', to: '/dev' }, { label: 'External logs and alerts' }]}
      actions={{
        primary: { label: 'Troubleshoot', to: '/dev/troubleshoot', onClick: () => log('Opened troubleshooter', `${firing.length} open alerts`) },
        secondary: [
          { label: 'Add source', onClick: () => setAddingSource(true), disabled: !can('edit'), reason: 'Your role cannot add sources.' },
          { label: 'New alert rule', onClick: () => draftFrom(), disabled: !can('edit'), reason: 'Your role cannot create rules.' },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'The Cloudflare 429s started with drift check DC-4471 running every minute, not every 10. RCA-0011 fixed the same pattern.',
        'The Gitea mirror is silent. Check the runner before it becomes the failover point.',
      ]}
      tipsBasis="Tips come from the last hour of events, source health and the RCA register."
    >
      <div className="d1-cols-logs">
        <Panel title="Sources" id="sources" sub={source ? `Filtered: ${sourceLabel(source)}` : undefined}>
          <div role="group" aria-label="Sources, select to filter the stream">
            {sources.map((s) => {
              const [label, tone] = sourceState(s)
              return (
                <button key={s.id} className="d1-source" aria-pressed={source === s.id} onClick={() => setSource(source === s.id ? null : s.id)}>
                  <span>
                    <strong>{s.name}</strong>
                    <span className="muted small">{silent(s) ? `Last event ${s.lastMin} min ago` : s.id === 'cloudflare' ? `${s.errors} errors rising` : s.detail}</span>
                  </span>
                  <Badge tone={tone}>{label}</Badge>
                </button>
              )
            })}
          </div>
        </Panel>

        <div className="d1-stack">
          <Panel
            title="Event stream, verbose"
            id="stream"
            badge={<Badge tone={paused ? 'grey' : 'green'}>{paused ? 'Paused' : 'Live'}</Badge>}
            actions={<button className="btn btn-secondary btn-sm" onClick={() => setPaused(!paused)} aria-pressed={paused}>{paused ? 'Resume' : 'Pause'}</button>}
          >
            <div className="d1-filters" role="group" aria-label="Filters">
              <button className="d1-chip" aria-pressed={level === 'all'} onClick={() => setLevel('all')}>All levels</button>
              <button className="d1-chip" aria-pressed={level === 'ERROR'} onClick={() => setLevel('ERROR')}>Errors</button>
              <button className="d1-chip" aria-pressed={level === 'WARN'} onClick={() => setLevel('WARN')}>Warnings</button>
              <button className="d1-chip" aria-pressed={source === 'cloudflare'} onClick={() => setSource(source === 'cloudflare' ? null : 'cloudflare')}>Cloudflare</button>
              <button className="d1-chip" aria-pressed={lastHour} onClick={() => setLastHour(!lastHour)}>{lastHour ? 'Last 1 h' : 'Last 24 h'}</button>
            </div>
            <div className="d1-stream" role="log" aria-label="Event stream, newest first. Select an event to open its payload." aria-live={paused ? 'off' : 'polite'}>
              {shown.length === 0 && <p className="muted small" style={{ padding: '8px 14px', color: '#c9d6cf' }}>No events match these filters.</p>}
              {shown.map((e) => (
                <button key={e.id} className={`d1-ev ${e.id === freshId ? 'new' : ''}`} onClick={() => setOpen(e)} aria-label={`${e.time} ${e.level} ${e.source}: ${e.message}`}>
                  <span className="t">{e.time}</span>
                  <span className={`lv-${e.level}`}>{e.level}</span>
                  <span className="src">{e.source}</span>
                  <span className="msg">{e.message}</span>
                </button>
              ))}
            </div>
            <p className="muted small" style={{ marginTop: 8 }}>Times in Port Moresby time. Tokens, passwords, emails and phone numbers are masked before they are stored. Select an event to see its full payload.</p>
          </Panel>

          <Panel title="Errors by source, last 24 h" id="errors">
            <BarChart data={errorBars} label="Errors by source, last 24 hours" height={210} onDrill={(d) => { const s = sources.find((x) => sourceLabel(x.id) === d.label); if (s) { setSource(s.id); setLevel('ERROR') } }} />
          </Panel>
        </div>

        <Panel title="Alerts and rules" id="rules" sub="One alert per rule, to its owner">
          {rules.map((r) => (
            <div key={r.id} className="list-row" style={{ alignItems: 'flex-start' }}>
              <div>
                <strong>{r.name}</strong>
                <div className="muted small">{r.severity}, {r.owner}, {r.route}</div>
                {r.state === 'Firing' && (
                  <div className="small" style={{ marginTop: 4 }}>
                    Fired {r.firedAt}{r.suppressed > 0 && `, ${r.suppressed} duplicates held back`}.{' '}
                    {r.acknowledged ? <span className="muted">Acknowledged.</span> : <span className="muted">Escalates if not acknowledged in 30 min.</span>}
                  </div>
                )}
                {r.state === 'Firing' && (
                  <div className="btn-row" style={{ gap: 6, marginTop: 4 }}>
                    {!r.acknowledged && <button className="d1-link" onClick={() => acknowledge(r)}>Acknowledge</button>}
                    <Link className="d1-link" to="/dev/troubleshoot" state={{ rule: r.name, events: events.filter((e) => e.source === r.source).slice(0, 10).map((e) => e.id) }} onClick={() => log('Opened troubleshooter', r.name)}>Troubleshoot</Link>
                  </div>
                )}
              </div>
              <Badge tone={r.state === 'Firing' ? (r.acknowledged ? 'amber' : 'red') : 'green'}>{r.state === 'Firing' ? (r.acknowledged ? 'Acknowledged' : 'Firing') : 'Quiet'}</Badge>
            </div>
          ))}
        </Panel>
      </div>

      <Modal open={open !== null} title={open ? `Event ${open.time}, ${sourceLabel(open.source)}, ${open.level}${open.payload.status ? ' ' + String(open.payload.status) : ''}` : ''} onClose={() => setOpen(null)}>
        {open && (
          <div className="d1-wide">
            <pre className="d1-term" style={{ minHeight: 0 }} aria-label="Full payload, masked">{JSON.stringify({ source: open.source, level: open.level.toLowerCase(), ...open.payload }, null, 2)}</pre>
            <p className="muted small" style={{ marginTop: 6 }}>{open.masked > 0 ? `${open.masked} value${open.masked > 1 ? 's' : ''} masked at intake. The clear value was never stored.` : 'Nothing needed masking in this event.'}</p>
            <dl className="d1-kv">
              <dt>Linked to</dt>
              <dd>
                {Object.keys(open.links).length === 0 ? 'No release, packet, commit or trace on this event' : (
                  <>
                    {open.links.release && <><Link to="/release">Release {open.links.release}</Link>, </>}
                    {open.links.packet && <><Link to="/build/packet">{open.links.packet}</Link>, </>}
                    {open.links.commit && <><Link to="/dev">commit {open.links.commit}</Link>, </>}
                    {open.links.trace && <Link to="/dev/traces">trace {open.links.trace}</Link>}
                  </>
                )}
              </dd>
              <dt>Similar</dt>
              <dd>{similarRca[open.source] ? <Link to="/registers/rca">{similarRca[open.source].id}, {similarRca[open.source].date}, {similarRca[open.source].text}</Link> : 'No similar RCA'}</dd>
              <dt>Rule</dt>
              <dd>{(() => { const r = rules.find((x) => x.source === open.source); return r ? `${r.name}, ${r.state === 'Firing' ? 'firing' : 'quiet'}` : 'No rule matches' })()}</dd>
            </dl>
            {aiReading[open.source] && (
              <AiPanel title="AI reading"><p>{aiReading[open.source]}</p><p className="muted small">A reading, not a change. A person decides what to do.</p></AiPanel>
            )}
            <div className="btn-row" style={{ marginTop: 14 }}>
              <Link className="btn btn-primary" to="/dev/troubleshoot" state={{ events: [open.id] }} onClick={() => log('Opened troubleshooter', `Event ${open.id}`)}>Troubleshoot</Link>
              <button className="btn btn-secondary" onClick={() => { const e = open; setOpen(null); draftFrom(e) }} disabled={!can('edit')}>Alert rule from this</button>
              <button className="btn btn-secondary" onClick={() => { gcomTake(`Event ${open.time} ${open.source} ${open.level}: ${open.message}`); log('Sent to GCOM owner', `Event ${open.id}`) }}>GCOM owner</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={ruleDraft !== null} title="New alert rule" onClose={() => setRuleDraft(null)}>
        {ruleDraft && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); saveRule() }}>
            <Field label="Rule name" htmlFor="r-name" error={ruleDraft.name.trim() ? undefined : 'Give the rule a name.'}>
              <input id="r-name" className="input" value={ruleDraft.name} onChange={(e) => setRuleDraft({ ...ruleDraft, name: e.target.value })} />
            </Field>
            <Field label="Source" htmlFor="r-src">
              <select id="r-src" className="input" value={ruleDraft.source} onChange={(e) => setRuleDraft({ ...ruleDraft, source: e.target.value })}>
                {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Level" htmlFor="r-lvl">
              <select id="r-lvl" className="input" value={ruleDraft.level} onChange={(e) => setRuleDraft({ ...ruleDraft, level: e.target.value as Level })}>
                <option value="ERROR">Error</option><option value="WARN">Warning</option>
              </select>
            </Field>
            <div className="grid g-2">
              <Field label="Events" htmlFor="r-n"><input id="r-n" type="number" min={1} className="input" value={ruleDraft.threshold} onChange={(e) => setRuleDraft({ ...ruleDraft, threshold: Math.max(1, Number(e.target.value)) })} /></Field>
              <Field label="Within minutes" htmlFor="r-w"><input id="r-w" type="number" min={1} className="input" value={ruleDraft.windowMin} onChange={(e) => setRuleDraft({ ...ruleDraft, windowMin: Math.max(1, Number(e.target.value)) })} /></Field>
            </div>
            <Field label="Owner" htmlFor="r-own">
              <select id="r-own" className="input" value={ruleDraft.owner} onChange={(e) => setRuleDraft({ ...ruleDraft, owner: e.target.value })}>
                {people.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <p className="muted small">Raises one alert, not one per event, to the owner through GSignal and Ping. Unacknowledged after 30 minutes it escalates.</p>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary" disabled={!ruleDraft.name.trim()}>Save rule</button>
              <button type="button" className="btn btn-secondary" onClick={() => setRuleDraft(null)}>Cancel</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={addingSource} title="Add source" onClose={() => setAddingSource(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); saveSource() }}>
          <Field label="Source name" htmlFor="s-name"><input id="s-name" className="input" value={newSource.name} onChange={(e) => setNewSource({ ...newSource, name: e.target.value })} placeholder="For example, Grafana Loki" /></Field>
          <Field label="What it sends" htmlFor="s-det"><input id="s-det" className="input" value={newSource.detail} onChange={(e) => setNewSource({ ...newSource, detail: e.target.value })} placeholder="Webhook, syslog, API" /></Field>
          <Field label="Expected interval, minutes" htmlFor="s-int"><input id="s-int" type="number" min={1} className="input" value={newSource.expectedMin} onChange={(e) => setNewSource({ ...newSource, expectedMin: Math.max(1, Number(e.target.value)) })} /></Field>
          <p className="muted small">Silent beyond this interval, the source shows as silent. Secrets and personal data are masked at intake.</p>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={!newSource.name.trim()}>Connect source</button>
            <button type="button" className="btn btn-secondary" onClick={() => setAddingSource(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
