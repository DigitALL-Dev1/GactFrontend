import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, BarChart, DataTable, Field, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import type { Tone } from '../../data/mock'
import { RELEASE, scanners, securityStatus, setTesting, stride, today, useTesting, type Finding, type Severity } from '../../data/testing'
import { useStore } from '../../state/store'
import '../../styles/testing.css'

const sevTone: Record<Severity, Tone> = { High: 'red', Medium: 'amber', Low: 'grey', Information: 'blue' }
const severities: Severity[] = ['High', 'Medium', 'Low', 'Information']
type Env = 'VPS2' | 'VPS1'

/** S35 Security testing (FR-TST-05): scanners on every release candidate, active attacks on VPS2 only, a high finding blocks release. */
export default function SecurityTesting() {
  const { user, log, toast, addTask } = useStore()
  const t = useTesting()
  const sec = securityStatus(t)
  const [env, setEnv] = useState<Env>('VPS2')
  const [running, setRunning] = useState<string[]>([])
  const [lastRun, setLastRun] = useState<string | null>(null)
  const [filter, setFilter] = useState<'Medium+' | 'All'>('Medium+')
  const [threatCat, setThreatCat] = useState<string | null>(null)
  const [draft, setDraft] = useState(false)
  const [form, setForm] = useState({ finding: '', severity: 'Medium' as Severity, owner: 'Zain Israr' })
  const [formError, setFormError] = useState('')
  const [penBooked, setPenBooked] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => { timers.current.forEach((id) => clearTimeout(id)) }, [])

  const openFor = (name: string) => sec.open.filter((f) => f.scanner === name && (f.severity === 'High' || f.severity === 'Medium'))
  const scannerResult = (name: string): { label: string; tone: Tone } => {
    if (running.includes(name)) return { label: 'Running', tone: 'blue' }
    const list = openFor(name)
    const high = list.filter((f) => f.severity === 'High').length
    if (high) return { label: `${high} high`, tone: 'red' }
    if (list.length) return { label: `${list.length} medium`, tone: 'amber' }
    return { label: 'Pass', tone: 'green' }
  }

  function runScans() {
    if (env === 'VPS1') {
      toast('Refused: DAST active is an attack test and runs on VPS2 only. Passive scans ran on VPS1.', 'red')
      log('Refused active attack test on VPS1', 'DAST active', 'Security runner')
    }
    const names = scanners.filter((s) => !(s.active && env === 'VPS1')).map((s) => s.name)
    setRunning(names)
    log('Started security scans', `${RELEASE} on ${env}: ${names.join(', ')}`)
    timers.current.push(window.setTimeout(() => {
      setRunning([])
      const at = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      setLastRun(`${at} on ${env}`)
      log('Finished security scans', `${RELEASE}: ${sec.high} high, ${sec.open.filter((f) => f.severity === 'Medium').length} medium`, 'Security runner')
      toast(sec.high ? `Scans finished: ${sec.high} high finding blocks release.` : 'Scans finished: no high findings.', sec.high ? 'red' : 'green')
    }, 2000))
  }

  function tryActiveOnVps1() {
    toast('Refused by configuration: active attack tests never run against VPS1.', 'red')
    log('Refused active attack test on VPS1', 'DAST active', 'Security runner')
  }

  function saveDefect() {
    if (form.finding.trim().length < 5) { setFormError('Describe the finding in a few words.'); return }
    const n = 32 + t.security.added.length
    const f: Finding = { id: `SEC-0${n}`, finding: form.finding.trim(), severity: form.severity, owner: form.owner, due: form.severity === 'High' ? today() : '29 Dec', scanner: 'Manual review', open: true }
    setTesting((s) => ({ ...s, security: { ...s.security, added: [...s.security.added, f] } }))
    addTask({ title: `${f.id} ${f.finding}`, assignee: f.owner.split(' ').map((p) => p[0]).join(''), due: f.due, column: 'To do', tag: `Security ${f.severity}`, tagTone: sevTone[f.severity] })
    log('Recorded security finding', `${f.id} ${f.severity}: ${f.finding}`)
    toast(f.severity === 'High' ? `${f.id} is high: release is now blocked on S33.` : `${f.id} added to the bug register.`, f.severity === 'High' ? 'red' : 'green')
    setDraft(false)
    setForm({ finding: '', severity: 'Medium', owner: 'Zain Israr' })
  }

  function closeFinding(f: Finding) {
    setTesting((s) => ({ ...s, security: { ...s.security, closed: [...s.security.closed, f.id] } }))
    log('Closed security finding', `${f.id} by ${user.name}, verified by rescan`)
    toast(`${f.id} closed.`)
  }

  const counts = severities.map((s) => ({ label: s, value: sec.open.filter((f) => f.severity === s).length }))
  const bySeverity = (s: Severity) => sec.open.filter((f) => f.severity === s)
  const rows = filter === 'All'
    ? severities.flatMap(bySeverity)
    : [...bySeverity('High'), ...bySeverity('Medium'), ...bySeverity('Low').slice(0, 1)]
  const threatTotal = stride.reduce((s, c) => s + c.threats.length, 0)
  const threatCovered = stride.reduce((s, c) => s + c.threats.filter((x) => x.control && x.test).length, 0)
  const cat = stride.find((c) => c.category === threatCat)

  const keyFigures: KeyFigure[] = [
    {
      label: 'High', value: sec.high, tone: sec.high ? 'red' : 'green', trend: sec.high ? 'Blocks release' : 'Nothing blocks release',
      why: sec.high ? {
        reasons: sec.open.filter((f) => f.severity === 'High').map((f) => `${f.id} ${f.finding}`),
        facts: [{ fact: `${sec.high} open high finding${sec.high > 1 ? 's' : ''}`, source: 'Open findings, S35' }],
        rationale: 'A high finding blocks release until it is fixed and a rescan passes.',
        validation: 'AI confirmed the severity against the scanner rule set.',
      } : undefined,
    },
    { label: 'Medium', value: sec.open.filter((f) => f.severity === 'Medium').length, tone: 'amber', trend: 'Fix before go-live' },
    { label: 'Threats covered', value: `${threatCovered} of ${threatTotal}`, tone: threatCovered === threatTotal ? 'green' : 'red', to: '/architecture/threats' },
    { label: 'SBOM', value: 412, tone: 'blue', trend: 'Components in this release' },
  ]

  return (
    <Page
      code="S35"
      crumbs={[{ label: 'Verify and test', to: '/test' }, { label: 'Security tests' }, { label: RELEASE }]}
      actions={{
        primary: { label: 'Run scans', onClick: runScans, disabled: running.length > 0, reason: 'Scans are running.' },
        secondary: [
          { label: 'Draft defect', onClick: () => { setFormError(''); setDraft(true) } },
          { label: 'Export SBOM', onClick: () => { log('Exported SBOM', `${RELEASE}, 412 components, CycloneDX`); toast('SBOM exported: 412 components, CycloneDX.', 'blue') } },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'SEC-029 and SEC-025 are the same library. One upgrade closes both; the contract tests cover the change.',
        'Book the external penetration test now; it needs 5 working days before go-live.',
      ]}
    >
      <div className="tst-toolbar">
        <label htmlFor="sec-env" className="small muted">Run on</label>
        <select id="sec-env" className="input tst-select" value={env} onChange={(e) => setEnv(e.target.value as Env)}>
          <option value="VPS2">VPS2, test server</option>
          <option value="VPS1">VPS1, live server (passive only)</option>
        </select>
        {lastRun && <span className="muted small">Last run {lastRun}</span>}
        {sec.high > 0
          ? <span className="tst-banner red" style={{ margin: 0 }}>{sec.high} high finding{sec.high > 1 ? 's' : ''} block release. <Link to="/test">See S33</Link></span>
          : <Badge tone="green">No high findings, security does not block release</Badge>}
      </div>

      <div className="grid g-3">
        <Panel title="Scanners" id="scanners">
          <ul className="tst-list">
            {scanners.map((s) => {
              const r = scannerResult(s.name)
              return (
                <li key={s.id} className="tst-item">
                  <div className="tst-item-main"><span className="tst-item-title">{s.name}</span><span className="muted small">{s.sub}</span></div>
                  <div className="tst-item-side">
                    <Badge tone={r.tone}>{r.label}</Badge>
                    {s.active && <button className="btn btn-ghost btn-sm" onClick={tryActiveOnVps1}>Try on VPS1</button>}
                  </div>
                </li>
              )
            })}
            <li className="tst-item">
              <div className="tst-item-main"><span className="tst-item-title">Penetration test</span><span className="muted small">External, before go-live</span></div>
              <div className="tst-item-side">
                <Badge tone={penBooked ? 'blue' : 'grey'}>{penBooked ? 'Booked 22 Dec' : 'Planned'}</Badge>
                {!penBooked && <button className="btn btn-ghost btn-sm" onClick={() => { setPenBooked(true); log('Booked penetration test', `${RELEASE}, external, 22 Dec`); toast('Penetration test booked for 22 Dec.') }}>Book</button>}
              </div>
            </li>
            <li className="tst-item">
              <div className="tst-item-main"><span className="tst-item-title">Threat model</span><span className="muted small">{threatTotal} threats, STRIDE</span></div>
              <Badge tone="green">Covered</Badge>
            </li>
          </ul>
        </Panel>

        <div className="stack">
          <Panel title="Findings by severity" id="severity" sub="open">
            <BarChart label="Open findings by severity" data={counts} color="var(--amber-fg)" height={200}
              onDrill={(d) => setFilter(d.label === 'Information' ? 'All' : 'Medium+')} />
          </Panel>
          <Panel title="Open findings" id="open" actions={
            <select className="input tst-select" aria-label="Severity filter" value={filter} onChange={(e) => setFilter(e.target.value as 'Medium+' | 'All')}>
              <option value="Medium+">Medium and above, top low</option>
              <option value="All">All open</option>
            </select>
          }>
            <DataTable<Finding>
              caption="Open findings"
              rows={rows}
              rowKey={(f) => f.id}
              columns={[
                { key: 'id', header: 'ID', render: (f) => f.id },
                { key: 'f', header: 'Finding', primary: true, render: (f) => f.finding },
                { key: 's', header: 'Severity', render: (f) => <Badge tone={sevTone[f.severity]}>{f.severity}</Badge> },
                { key: 'o', header: 'Owner', render: (f) => f.owner },
                { key: 'd', header: 'Due', render: (f) => f.due },
                { key: 'a', header: 'Action', render: (f) => <button className="btn btn-ghost btn-sm" onClick={() => closeFinding(f)} aria-label={`Close ${f.id} after rescan`}>Close</button> },
              ]}
            />
            <p className="tst-note">{sec.open.length} open in all. Closing a finding records that a rescan passed.</p>
          </Panel>
        </div>

        <Panel title="Threat model coverage" id="threats" actions={<Link className="btn btn-ghost btn-sm" to="/architecture/threats">Open threat model</Link>}>
          <ul className="tst-list">
            {stride.map((c) => {
              const done = c.threats.filter((x) => x.control && x.test).length
              return (
                <li key={c.category} className="tst-item" style={{ display: 'block' }}>
                  <div className="tst-progress-head">
                    <button className="tst-btn-link" onClick={() => setThreatCat(c.category)}>{c.category}</button>
                    <Badge tone={done === c.threats.length ? 'green' : 'red'}>{done} of {c.threats.length}</Badge>
                  </div>
                  <div className="tst-track mt" style={{ marginTop: 8 }} role="progressbar" aria-label={`${c.category} coverage`} aria-valuenow={done} aria-valuemin={0} aria-valuemax={c.threats.length}>
                    <div className="tst-fill" style={{ width: `${(done / c.threats.length) * 100}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="tst-note">Every threat shows its control and the test that proves it. Select a category.</p>
        </Panel>
      </div>

      <Modal open={cat !== undefined} title={`${cat?.category ?? ''}: controls and tests`} onClose={() => setThreatCat(null)}>
        {cat && (
          <DataTable
            caption={`${cat.category} threats`}
            rows={cat.threats}
            rowKey={(x) => x.id}
            columns={[
              { key: 'id', header: 'ID', render: (x) => x.id },
              { key: 't', header: 'Threat', primary: true, render: (x) => x.threat },
              { key: 'c', header: 'Control', render: (x) => x.control },
              { key: 'x', header: 'Test', render: (x) => x.test },
            ]}
          />
        )}
      </Modal>

      <Modal open={draft} title="Draft security defect" onClose={() => setDraft(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); saveDefect() }}>
          <AiPanel title="AI draft from the latest scan">
            <p>Suggested: "Upgrade the shared library behind SEC-029 and SEC-025", medium, Zain Israr. Edit before saving.</p>
            <button type="button" className="btn btn-ai btn-sm mt" onClick={() => setForm({ ...form, finding: 'Upgrade shared library behind SEC-029 and SEC-025' })}>Use this draft</button>
          </AiPanel>
          <Field label="Finding" htmlFor="sec-finding" error={formError}>
            <input id="sec-finding" className="input" value={form.finding} onChange={(e) => { setForm({ ...form, finding: e.target.value }); setFormError('') }} />
          </Field>
          <Field label="Severity" htmlFor="sec-sev">
            <select id="sec-sev" className="input" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as Severity })}>
              {severities.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          {form.severity === 'High' && <p className="disabled-reason">A high finding blocks release until it is closed.</p>}
          <Field label="Owner" htmlFor="sec-owner">
            <select id="sec-owner" className="input" value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })}>
              <option>Zain Israr</option><option>Janet James</option><option>Jahir Hussain</option>
            </select>
          </Field>
          <button type="submit" className="btn btn-primary">Save to bug register</button>
        </form>
      </Modal>
    </Page>
  )
}
