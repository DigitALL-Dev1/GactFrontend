import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Page, Panel, Toggle, type KeyFigure } from '../../components/ui'
import { sentryError, spans, traceLinks, traceLogs, TRACE_TOTAL_MS, type Span } from '../../data/develop2'
import { useStore } from '../../state/store'
import '../../styles/develop2.css'

const TICKS = [0, 5000, 10000, 15000, 20000, 25000]
const AXIS_MS = 25000
const pct = (ms: number) => `${(ms / AXIS_MS) * 100}%`
const secs = (ms: number) => `${(ms / 1000).toFixed(ms < 1000 ? 2 : 1)} s`

/** S28 Logs, traces and errors (FR-DEV-07): one failed request opens its trace waterfall, matching logs and Sentry error together. */
export default function Traces() {
  const { log, toast, addDecision } = useStore()
  const [selected, setSelected] = useState<string>('s-ser')
  const [expanded, setExpanded] = useState(false)
  const [onlySelected, setOnlySelected] = useState(false)
  const [rootCause, setRootCause] = useState<'closed' | 'open' | 'confirmed'>('closed')

  // Spans 3 to 12 fold into one row until expanded.
  const grouped = spans.filter((s) => s.group === 'runs-3-12')
  const folded: Span = {
    id: 'g-runs', name: `expand run 3 ... ${grouped.length + 2}`, service: 'gact-api', depth: 1, status: 'slow',
    startMs: grouped[0].startMs, durationMs: grouped[grouped.length - 1].startMs + grouped[grouped.length - 1].durationMs - grouped[0].startMs,
    attrs: { spans: String(grouped.length), 'logs.fetched': '200 each' },
  }
  const rows: Span[] = expanded ? spans : [...spans.filter((s) => !s.group).slice(0, -1), folded, spans[spans.length - 1]]
  const groupIds = new Set(grouped.map((s) => s.id))
  const matches = (spanId: string) => spanId === selected || (selected === 'g-runs' && groupIds.has(spanId))
  const sel = selected === 'g-runs' ? folded : spans.find((s) => s.id === selected)
  const shownLogs = onlySelected ? traceLogs.filter((l) => matches(l.spanId)) : traceLogs

  function select(id: string) {
    // A log line in a folded run opens the fold so its span can be highlighted.
    if (groupIds.has(id) && !expanded) setExpanded(true)
    setSelected(id)
  }

  const keyFigures: KeyFigure[] = [
    { label: 'Errors, 1 h', value: sentryError.events, tone: 'red', trend: `${sentryError.type} since ${sentryError.firstSeen}`,
      why: {
        reasons: ['KeyError duration_s raised in stage.from_run when a run has empty logs', 'Same request also takes 24.8 s because expand runs one run after another'],
        facts: [
          { fact: `${sentryError.events} events, first seen ${sentryError.firstSeen}`, source: 'Sentry issue, release 2.0.0-rc2' },
          { fact: '12 expand spans with no overlap', source: `Trace ${traceLinks.trace}` },
        ],
        rationale: 'Both problems arrived with commit 7f3c on packet P-0220.',
        validation: 'Checked against the trace, logs and Sentry issue: all three carry release 2.0.0-rc2, packet P-0220 and commit 7f3c.',
      } },
    { label: 'p95', value: '410 ms', tone: 'green', trend: 'All requests, last hour' },
    { label: 'Trace', value: traceLinks.trace, tone: 'blue', trend: `${traceLinks.request}, ${secs(TRACE_TOTAL_MS)}` },
  ]

  return (
    <Page
      code="S28"
      crumbs={[{ label: 'Develop', to: '/dev' }, { label: 'Logs and traces' }]}
      actions={{
        primary: { label: 'Troubleshoot', to: '/dev/troubleshoot', onClick: () => log('Opened troubleshooter from trace', traceLinks.trace) },
        secondary: [{ label: 'Find root cause', onClick: () => setRootCause('open') }],
      }}
      keyFigures={keyFigures}
      tips={[
        'The waterfall shows expand() running one run after another. That is the 24 second gap; make it concurrent.',
        'The error and the slow span share commit 7f3c. Open the troubleshooter for both at once.',
      ]}
    >
      <div className="link-chips" aria-label="Linked records" style={{ marginBottom: 'var(--gap)' }}>
        <Link className="link-chip" to="/release"><span className="k">Release</span>{traceLinks.release}</Link>
        <Link className="link-chip" to="/build/packet"><span className="k">Packet</span>{traceLinks.packet}</Link>
        <Link className="link-chip" to="/dev/pr"><span className="k">Commit</span>{traceLinks.commit}</Link>
        <span className="link-chip"><span className="k">Request</span>{traceLinks.request}, 500</span>
      </div>

      {rootCause !== 'closed' && (
        <AiPanel
          title="Likely root cause"
          className="mt"
          confirmLabel={rootCause === 'confirmed' ? 'Recorded' : 'Confirm and record'}
          onConfirm={rootCause === 'confirmed' ? undefined : () => {
            setRootCause('confirmed')
            addDecision({ decision: 'Root cause for t-8f21: sequential expand and missing duration_s default', options: 'Sequential expand, log size, runner load', review: 'P-0220 fix', source: traceLinks.trace })
            log('Confirmed AI root cause', `${traceLinks.trace}, ${traceLinks.packet}`)
            toast('Root cause recorded against P-0220.', 'violet')
          }}
          onDismiss={() => setRootCause('closed')}
        >
          <p>Commit 7f3c replaced concurrent expansion with a for loop, so 12 runs take 24.1 s back to back. Run R-9 has no logs, so duration_s is never set and serialise raises KeyError.</p>
          <p className="muted small">Evidence: spans s-run-1 to s-run-12, log line 09:41:27 ERROR, Sentry stack stage.py line 41. {rootCause === 'confirmed' && 'Confirmed by you and recorded.'}</p>
        </AiPanel>
      )}

      <div className="grid g-wide-left mt">
        <div className="stack">
          <Panel title={`Trace ${traceLinks.trace}, ${traceLinks.request}`} id="trace" sub="OpenTelemetry"
            badge={<Badge tone="red">{secs(TRACE_TOTAL_MS)}</Badge>}
            actions={<button className="btn btn-secondary btn-sm" onClick={() => {
              if (expanded && groupIds.has(selected)) setSelected('g-runs')
              setExpanded(!expanded)
            }} aria-expanded={expanded}>{expanded ? 'Fold runs' : 'Show all 12 runs'}</button>}>
            <div className="wf" role="list" aria-label="Trace waterfall. Select a span to highlight its logs.">
              <div className="wf-axis" aria-hidden="true">
                <span className="muted small">Span</span>
                <div className="wf-ticks">{TICKS.map((t) => <span key={t} style={{ left: pct(t) }}>{t / 1000} s</span>)}</div>
              </div>
              {rows.map((s) => {
                const on = s.id === selected || (selected === 'g-runs' && groupIds.has(s.id))
                const label = `${s.name}, starts ${secs(s.startMs)}, lasts ${secs(s.durationMs)}, ${s.status === 'error' ? 'error' : s.status === 'slow' ? 'slow' : 'ok'}`
                return (
                  <div key={s.id} role="listitem" className={`wf-row ${on ? 'on' : ''}`}>
                    <button className={`wf-name d${s.depth}`} onClick={() => select(s.id)} aria-pressed={on} title={label}>{s.name}</button>
                    <div className="wf-lane">
                      <button
                        className={`wf-bar ${s.depth === 0 ? 'root' : s.status}`}
                        style={{ left: pct(s.startMs), width: pct(s.durationMs) }}
                        onClick={() => select(s.id)}
                        aria-label={label}
                        title={label}
                        tabIndex={-1}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="cov-legend">
              <span><span className="key" style={{ background: '#2563eb' }} />Request</span>
              <span><span className="key" style={{ background: 'var(--chart-green)' }} />OK</span>
              <span><span className="key" style={{ background: '#d97706' }} />Slow</span>
              <span><span className="key" style={{ background: 'var(--red-fg)' }} />Error</span>
            </div>
            {sel && (
              <div className="mt small" aria-live="polite">
                <strong className="mono">{sel.name}</strong> <span className="muted">{sel.service}, starts {secs(sel.startMs)}, lasts {secs(sel.durationMs)}</span>
                <div className="muted mono">{Object.entries(sel.attrs).map(([k, v]) => `${k}=${v}`).join('  ')}</div>
              </div>
            )}
          </Panel>

          <Panel title="Logs, matching the trace" id="trace-logs" sub={sel ? `Highlighted: ${sel.name}` : undefined}
            actions={<Toggle label="Only selected span" checked={onlySelected} onChange={setOnlySelected} />}>
            <ul className="d2-log mono" aria-label="Log lines for this trace">
              {shownLogs.map((l, i) => {
                const hit = matches(l.spanId)
                return (
                  <li key={i} className={`${l.level} ${hit ? 'hl' : 'dim'}`}>
                    <button className="link-btn mono" style={{ color: 'inherit', textAlign: 'left' }} onClick={() => select(l.spanId)} title="Select this line's span">
                      {l.time} {l.level} {l.text}
                    </button>
                  </li>
                )
              })}
              {shownLogs.length === 0 && <li className="muted">No log lines for this span.</li>}
            </ul>
          </Panel>
        </div>

        <Panel title="Sentry error" id="sentry-error" badge={<Badge tone="red">{sentryError.status}</Badge>}>
          <div className="mono err-title">{sentryError.type}: {sentryError.message}</div>
          <div className="mt">
            {sentryError.frames.map((f) => (
              <div key={f.file} className="stack-frame mono">
                <div>{f.file} line {f.line} in {f.fn}</div>
                <div className="muted small">{f.code}</div>
              </div>
            ))}
          </div>
          <div className="mt small stack" style={{ gap: 6 }}>
            <span>Release <Link to="/release">{traceLinks.release}</Link>, packet <Link to="/build/packet">{traceLinks.packet}</Link>, commit <Link to="/dev/pr">{traceLinks.commit}</Link></span>
            <span>First seen {sentryError.firstSeen}, {sentryError.events} events, {sentryError.users} user</span>
            <span>Trace <button className="link-btn" onClick={() => select(sentryError.spanId)}>{traceLinks.trace}, span serialise</button></span>
          </div>
        </Panel>
      </div>
    </Page>
  )
}
