import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, DataTable, Field, Modal, Page, Panel, Toggle, type KeyFigure } from '../../components/ui'
import type { Tone } from '../../data/mock'
import { JOURNEYS_TOTAL, RELEASE, e2eStatus, setTesting, today, useTesting, visualChanges, type DevResult, type Journey, type VisualChange } from '../../data/testing'
import { useStore } from '../../state/store'
import '../../styles/testing.css'

const resTone: Record<DevResult, Tone> = { Pass: 'green', Fail: 'red', Flaky: 'amber', 'Not built': 'grey' }

function Result({ r, cause }: { r: DevResult; cause?: string }) {
  return <span title={r === 'Flaky' || r === 'Fail' ? cause : undefined}><Badge tone={resTone[r]}>{r}</Badge></span>
}

/** Simple wireframe of S45 so a person can see where the build differs from the approved baseline. */
function Wireframe({ build, decided, selected }: { build: boolean; decided: Record<string, 'accepted' | 'rejected'>; selected: string }) {
  return (
    <div className="tst-wf" aria-hidden="true">
      <div className="bar-top"><i /><i /></div>
      <div className="ttl" />
      <div className="body">
        <div className="chart">
          <svg viewBox="0 0 100 50" preserveAspectRatio="none">
            <polyline points="6,44 40,32 70,22 94,10" fill="none" stroke="var(--chart-green)" strokeWidth="1.5" />
            {build && <polyline points="70,22 94,12" fill="none" stroke="var(--chart-green)" strokeWidth="1" strokeDasharray="2 2" />}
            {build && <text x="74" y="9" fontSize="5" fill="var(--muted)">Plan 70%</text>}
          </svg>
          {build && <span className={`diff ${decided.v1 ?? ''}`} style={{ inset: -3, outline: selected === 'v1' ? '2px solid var(--focus)' : undefined }} />}
        </div>
        <div className="side">
          <div className="stacked" style={build ? { width: '82%' } : undefined}><i /><i /><i /><i /></div>
          {build && <span className={`diff ${decided.v2 ?? ''}`} style={{ top: -3, bottom: -3, right: -3, width: '24%', outline: selected === 'v2' ? '2px solid var(--focus)' : undefined }} />}
        </div>
      </div>
      <div className="foot"><i style={{ width: '40%' }} /><i style={{ width: '90%' }} /><i style={{ width: '70%' }} /></div>
    </div>
  )
}

/** S36 End-to-end and regression (FR-TST-03): journeys per FR on desktop and phone; visual changes accepted or rejected by a person. */
export default function EndToEnd() {
  const { user, log, toast, addTask } = useStore()
  const t = useTesting()
  const e2e = e2eStatus(t)
  const [withFix, setWithFix] = useState(t.e2e.withFix)
  const [running, setRunning] = useState(false)
  const [selected, setSelected] = useState(visualChanges.find((v) => !t.e2e.decided[v.id])?.id ?? 'v1')
  const [defectOpen, setDefectOpen] = useState(false)
  const [defectFor, setDefectFor] = useState('')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const failing = e2e.rows.filter((j) => j.desktop === 'Fail' || j.phone === 'Fail')
  const notBuilt = e2e.rows.filter((j) => j.desktop === 'Not built').length
  const flaky = e2e.rows.filter((j) => j.desktop === 'Flaky' || j.phone === 'Flaky')
  const passedCount = JOURNEYS_TOTAL - failing.length - notBuilt
  const sel = visualChanges.find((v) => v.id === selected)!
  const pending = visualChanges.filter((v) => !t.e2e.decided[v.id])

  function rerun() {
    setRunning(true)
    log('Reran failing journeys', `${failing.map((j) => j.journey).join(', ')} on ${withFix ? 'commit with P-0220' : 'same commit'}`)
    timer.current = window.setTimeout(() => {
      setTesting((s) => ({ ...s, e2e: { ...s.e2e, reruns: s.e2e.reruns + 1, withFix } }))
      setRunning(false)
      toast(withFix ? 'Rerun finished. Pipeline view passes with P-0220; Restore panel marked flaky and still counted.' : 'Rerun finished. Restore panel marked flaky; Pipeline view still fails until P-0220 merges.', 'blue')
    }, 1800)
  }

  function decide(v: VisualChange, d: 'accepted' | 'rejected') {
    setTesting((s) => ({ ...s, e2e: { ...s.e2e, decided: { ...s.e2e.decided, [v.id]: d } } }))
    log(d === 'accepted' ? 'Accepted visual change' : 'Rejected visual change', `${v.screen}, ${v.area}: ${v.detail}. By ${user.name}`)
    if (d === 'rejected') {
      addTask({ title: `Visual defect: ${v.screen}, ${v.area}`, assignee: 'ZI', due: '19 Dec', column: 'To do', tag: 'Regression', tagTone: 'red' })
      toast('Rejected. A defect went to the bug register; the baseline stays as approved.', 'red')
    } else {
      toast('Accepted. The regression reference now uses this build.', 'green')
    }
    const next = visualChanges.find((x) => x.id !== v.id && !t.e2e.decided[x.id])
    if (next) setSelected(next.id)
  }

  function undoDecision(v: VisualChange) {
    setTesting((s) => {
      const decided = { ...s.e2e.decided }
      delete decided[v.id]
      return { ...s, e2e: { ...s.e2e, decided } }
    })
    log('Reopened visual change', `${v.screen}, ${v.area}`)
  }

  function saveDefect() {
    const j = e2e.rows.find((x) => x.id === defectFor)
    if (!j) return
    addTask({ title: `E2E defect: ${j.journey} (${j.fr})`, assignee: 'ZI', due: today(), column: 'To do', tag: 'Bug', tagTone: 'red' })
    log('Drafted defect', `${j.journey}, ${j.fr}: ${j.cause ?? 'failing'}`)
    toast('Defect added to the bug register.')
    setDefectOpen(false)
  }

  const keyFigures: KeyFigure[] = [
    { label: 'Journeys', value: JOURNEYS_TOTAL, tone: 'blue', trend: 'One per FR, desktop and phone' },
    {
      label: 'Passed', value: passedCount, tone: failing.length ? 'amber' : 'green', trend: 'Flaky tests count, none skipped',
      why: failing.length ? {
        reasons: failing.map((j) => `${j.journey}: ${j.cause ?? 'failing'}`),
        facts: [{ fact: `${failing.length} failing, ${notBuilt} not built, ${flaky.length} flaky`, source: 'Cycle 2 run, VPS2' }],
        rationale: 'A failing journey blocks the end-to-end test type on S33.',
        validation: 'AI matched each failure to its cause in the run log.',
      } : undefined,
    },
    { label: 'Visual changes', value: pending.length, tone: pending.length ? 'amber' : 'green', trend: 'Waiting for a person' },
    { label: 'Flaky', value: flaky.length, tone: flaky.length ? 'amber' : 'green', trend: 'Marked and still counted' },
  ]

  return (
    <Page
      code="S36"
      crumbs={[{ label: 'Verify and test', to: '/test' }, { label: 'End-to-end' }, { label: RELEASE }]}
      actions={{
        primary: { label: running ? 'Rerunning' : 'Rerun failing', onClick: rerun, disabled: running || failing.length === 0, reason: running ? 'Rerun in progress.' : 'No failing journeys.' },
        secondary: [
          { label: 'Accept visual change', onClick: () => decide(sel, 'accepted'), disabled: !!t.e2e.decided[sel.id], reason: 'This change is already decided.' },
          { label: 'Draft defect', onClick: () => { setDefectFor(failing[0]?.id ?? e2e.rows[0].id); setDefectOpen(true) } },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'Pipeline view fails on both devices from the same timeout as P-0220; it will pass once that fix merges.',
        'The S45 plan label matches the approved R4 baseline. Accept it to update the regression reference.',
      ]}
    >
      {e2e.pass
        ? <p className="tst-banner green">End-to-end and regression pass in cycle 2. <Link to="/test">Back to S33</Link></p>
        : <p className="tst-banner amber">End-to-end does not pass yet: {failing.length} failing journey{failing.length === 1 ? '' : 's'}, {pending.length} visual change{pending.length === 1 ? '' : 's'} waiting{e2e.rejected ? `, ${e2e.rejected} rejected` : ''}.</p>}

      <div className="grid g-wide-left">
        <Panel title="Journeys, cycle 2" id="journeys" actions={<Toggle label="Rerun on commit with P-0220" checked={withFix} onChange={setWithFix} />}>
          <DataTable<Journey>
            caption="Journeys per FR on desktop and phone"
            rows={e2e.rows}
            rowKey={(j) => j.id}
            columns={[
              { key: 'j', header: 'Journey', primary: true, render: (j) => j.journey },
              { key: 'fr', header: 'FR', render: (j) => j.fr },
              { key: 'd', header: 'Desktop', render: (j) => <Result r={j.desktop} cause={j.cause} /> },
              { key: 'p', header: 'Phone', render: (j) => <Result r={j.phone} cause={j.cause} /> },
              { key: 't', header: 'Time', render: (j) => (running && (j.desktop === 'Fail' || j.phone === 'Fail') ? <Badge tone="blue">Running</Badge> : j.time) },
              { key: 'n', header: 'Note', render: (j) => <span className="muted small">{j.cause ?? ''}</span> },
            ]}
          />
          <p className="tst-note">Showing 11 of {JOURNEYS_TOTAL} journeys. A test that passes and fails on one commit is marked flaky and still counts. No test is skipped.</p>
        </Panel>

        <Panel title="Visual regression, S45 against approved baseline" id="visual" badge={<Badge tone={pending.length ? 'amber' : 'green'}>{pending.length ? `${pending.length} changes` : 'All decided'}</Badge>}>
          <div className="tst-visual">
            <figure><Wireframe build={false} decided={t.e2e.decided} selected={selected} /><figcaption className="mt">Approved baseline, R4</figcaption></figure>
            <figure><Wireframe build decided={t.e2e.decided} selected={selected} /><figcaption className="mt">This build</figcaption></figure>
          </div>
          <ul className="tst-list mt">
            {visualChanges.map((v) => {
              const d = t.e2e.decided[v.id]
              return (
                <li key={v.id} className="tst-item" style={selected === v.id ? { background: 'var(--surface-2)', borderRadius: 8, paddingInline: 8 } : undefined}>
                  <div className="tst-item-main">
                    <button className="tst-btn-link tst-item-title" onClick={() => setSelected(v.id)} aria-pressed={selected === v.id}>{v.area}</button>
                    <span className="muted small">{v.detail}</span>
                    <span className="muted small">{v.matchesBaseline ? 'Matches the approved S18 design' : 'Not in the approved S18 design'}</span>
                  </div>
                  <div className="tst-item-side">
                    {d ? (
                      <>
                        <Badge tone={d === 'accepted' ? 'green' : 'red'}>{d === 'accepted' ? 'Accepted' : 'Rejected'}</Badge>
                        <button className="btn btn-ghost btn-sm" onClick={() => undoDecision(v)}>Reopen</button>
                      </>
                    ) : (
                      <>
                        <button className="btn btn-secondary btn-sm" onClick={() => decide(v, 'accepted')}>Accept</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => decide(v, 'rejected')}>Reject</button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="tst-note">Baselines are the screens approved on <Link to="/define/screens">S18 Screen designer</Link>. A person accepts or rejects each change; AI never does.</p>
        </Panel>
      </div>

      <Modal open={defectOpen} title="Draft defect" onClose={() => setDefectOpen(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); saveDefect() }}>
          <Field label="Journey" htmlFor="e2e-j">
            <select id="e2e-j" className="input" value={defectFor} onChange={(e) => setDefectFor(e.target.value)}>
              {e2e.rows.map((j) => <option key={j.id} value={j.id}>{j.journey}, {j.fr} ({j.desktop} / {j.phone})</option>)}
            </select>
          </Field>
          <p className="muted small">The defect goes to the bug register for this build with the run log and screenshots attached.</p>
          <button type="submit" className="btn btn-primary">Save to bug register</button>
        </form>
      </Modal>
    </Page>
  )
}
