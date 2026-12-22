import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import { NFR_TOTAL, RELEASE, readiness, setTesting, today, useTesting, type Cell, type TypeRow } from '../../data/testing'
import { useStore } from '../../state/store'
import '../../styles/testing.css'

const cell = (c: Cell) => <Badge tone={c.tone}>{c.label}</Badge>
const tagTone = { Blocks: 'red', Fix: 'amber', 'In progress': 'blue' } as const

/** S33 System test centre: test matrix by type and cycle, readiness by area and what blocks release (FR-TST-01, 02, 08, 10). */
export default function TestCentre() {
  const { user, can, log, toast, addTask, addDecision } = useStore()
  const t = useTesting()
  const r = readiness(t)
  const [detail, setDetail] = useState<TypeRow | null>(null)
  const [planOpen, setPlanOpen] = useState(false)
  const [waiverOpen, setWaiverOpen] = useState(false)
  const [retestOpen, setRetestOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [covers, setCovers] = useState<string[]>([])
  const isCeo = can('approve')

  const failingTypes = r.rows.filter((row) => r.blockers.some((b) => b.key === `type:${row.type}`))

  function openWaiver() {
    setCovers(r.open.map((b) => b.key))
    setReason('')
    setReasonError('')
    setWaiverOpen(true)
  }

  function writeWaiver() {
    if (reason.trim().length < 20) { setReasonError('Write the reason in at least 20 characters: what is accepted, why, and until when.'); return }
    if (!covers.length) { setReasonError('Choose at least one blocker the waiver covers.'); return }
    const keep = t.waiver?.covers ?? []
    setTesting((s) => ({ ...s, waiver: { by: user.name, reason: reason.trim(), date: today(), covers: Array.from(new Set([...keep, ...covers])) } }))
    log('Wrote CEO waiver', `${RELEASE}: ${covers.join(', ')}. Reason: ${reason.trim()}`)
    addDecision({ decision: `Waive ${covers.length} release blocker${covers.length > 1 ? 's' : ''} for ${RELEASE}`, options: 'Waive, hold release', review: 'Before go-live', source: reason.trim() })
    toast('Waiver written. It goes to the release record with the evidence.', 'green')
    setWaiverOpen(false)
  }

  function requestWaiver() {
    addTask({ title: `Waiver request for ${RELEASE}: ${r.open.length} blockers`, assignee: 'BG', due: today(), column: 'To do', tag: 'Waiver', tagTone: 'red' })
    log('Requested CEO waiver', `${RELEASE}, from ${user.name}`)
    toast('Request sent to Bernard George. Only the CEO can write a waiver.', 'blue')
    setWaiverOpen(false)
  }

  function planRetest() {
    failingTypes.forEach((row) => addTask({ title: `Retest ${row.type}, ${RELEASE}`, assignee: row.owner.split(' ').map((p) => p[0]).join(''), due: '19 Dec', column: 'To do', tag: 'Retest', tagTone: 'amber' }))
    log('Planned retest', failingTypes.map((x) => x.type).join(', '))
    toast(`${failingTypes.length} retests planned for 19 Dec.`)
    setRetestOpen(false)
  }

  function attachEvidence() {
    const stamp = `${today()}, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    setTesting((s) => ({ ...s, evidenceAttached: stamp }))
    log('Attached test evidence', `GACT-R-0001: ${NFR_TOTAL} NFR measurements, ${r.rows.length} test types${t.waiver ? ', CEO waiver' : ''}`)
  }

  const blockReason = r.ready ? undefined : `${r.open.length} item${r.open.length > 1 ? 's' : ''} block release: ${r.open.map((b) => b.title).join('; ')}. Fix them or ask the CEO for a waiver.`

  const keyFigures: KeyFigure[] = [
    { label: 'Readiness', value: `${r.overall}%`, tone: r.overall >= 90 ? 'green' : 'amber', trend: 'Average of NFRs, test types and UAT' },
    { label: 'Test types', value: `${r.typesPassed} of ${r.rows.length}`, tone: r.typesPassed === r.rows.length ? 'green' : 'amber', trend: 'Passed in both cycles' },
    {
      label: 'Blocking', value: r.open.length, tone: r.open.length ? 'red' : 'green',
      why: r.open.length ? {
        reasons: r.open.map((b) => `${b.title} (${b.sub})`),
        facts: [{ fact: `${r.nfrMiss.length} of ${NFR_TOTAL} NFRs outside target`, source: 'NFR measurements, S34 to S39' }, { fact: `${r.rows.length - r.typesPassed} test types not passed in both cycles`, source: 'Test matrix' }],
        rationale: 'Release stays unavailable until every NFR is within target and every test type has passed, unless the CEO writes a waiver.',
        validation: 'AI checked each blocker against its source screen; the counts match the matrix and NFR list.',
      } : undefined,
    },
    { label: 'Waivers', value: t.waiver ? 1 : 0, tone: t.waiver ? 'amber' : 'green', trend: t.waiver ? `By ${t.waiver.by}, ${t.waiver.date}` : 'None written' },
  ]

  const tips = [
    r.nfrMiss.some((n) => n.id === 'NFR-014')
      ? 'The DR drill missed the 4 hour target by 1.2 hours, mostly restoring Ping media. A parallel restore should bring it under.'
      : 'Recovery time is now inside the 4 hour target. Keep the quarterly drill on the schedule.',
    r.nfrMiss.some((n) => n.id === 'NFR-022')
      ? 'Both accessibility issues are contrast in the dark theme; one token change fixes both.'
      : 'Accessibility has no open issues. Finish the manual checklist on S39 to pass cycle 2.',
    'UAT cannot reach 100 per cent before go-live while Julie Emerald is on leave. Plan her ledger sign-off or ask for a waiver early.',
  ]

  return (
    <Page
      code="S33"
      crumbs={[{ label: 'Verify and test' }, { label: 'System test centre', to: '/test' }, { label: RELEASE }]}
      actions={{
        primary: { label: 'Open release record', to: '/release', disabled: !r.ready, reason: blockReason, onClick: attachEvidence },
        secondary: [{ label: 'Plan retest', onClick: () => setRetestOpen(true), disabled: failingTypes.length === 0, reason: 'Nothing to retest.' }],
        escalate: { label: 'Ask CEO waiver', onClick: openWaiver, disabled: r.open.length === 0, reason: 'Nothing blocks release, so no waiver is needed.' },
      }}
      keyFigures={keyFigures}
      tips={tips.slice(0, 3)}
    >
      <div className="grid g-wide-left">
        <Panel
          title={`Test matrix, release ${RELEASE}`}
          id="matrix"
          badge={<button className="badge badge-violet chip" onClick={() => setPlanOpen(!planOpen)} aria-expanded={planOpen}>Plan from NFRs and architecture</button>}
        >
          {planOpen && (
            <AiPanel
              title="Test plan drafted from 40 NFRs, 212 FRs and the architecture"
              confirmLabel="Confirm plan"
              onConfirm={() => { log('Confirmed test plan', `${RELEASE}: ${r.rows.length} types by environment, gate and owner`); toast('Test plan confirmed.'); setPlanOpen(false) }}
              onDismiss={() => setPlanOpen(false)}
            >
              <p>{r.rows.length} test types, each with an environment, a gate and an owner. 14 interfaces each get a contract test that runs in both cycles. No data migration in this release, so migration checks are not needed. Select a row to see its environment and gate.</p>
            </AiPanel>
          )}
          <DataTable<TypeRow>
            caption="Test matrix by type and cycle"
            rows={r.rows}
            rowKey={(x) => x.type}
            onRowClick={setDetail}
            columns={[
              { key: 'type', header: 'Test type', primary: true, render: (x) => x.type },
              { key: 'c1', header: 'Cycle 1', render: (x) => cell(x.c1) },
              { key: 'c2', header: 'Cycle 2', render: (x) => cell(x.c2) },
              { key: 'v1', header: 'VPS1 after release', render: (x) => cell(x.vps1) },
              { key: 's', header: 'Screen', render: (x) => <Link to={x.to} onClick={(e) => e.stopPropagation()}>{x.screen}</Link> },
              { key: 'o', header: 'Owner', render: (x) => x.owner },
            ]}
          />
        </Panel>

        <div className="stack">
          <Panel title="Blocking release" id="blocking" badge={r.ready ? <Badge tone="green">Ready</Badge> : <Badge tone="red">{r.open.length} open</Badge>}>
            <ul className="tst-list">
              {r.blockers.map((b) => (
                <li key={b.key} className="tst-item">
                  <div className="tst-item-main">
                    <Link className="tst-item-title" to={b.to}>{b.title}</Link>
                    <span className="muted small">{b.sub}</span>
                  </div>
                  <div className="tst-item-side">{r.covered(b) ? <Badge tone="violet">Waived</Badge> : <Badge tone={tagTone[b.tag]}>{b.tag}</Badge>}</div>
                </li>
              ))}
              {r.blockers.length === 0 && <li className="tst-item">Nothing blocks release. Every NFR is within target and every test type has passed.</li>}
            </ul>
            {r.ready
              ? <p className="tst-banner green mt">Release is available.{r.blockers.length > 0 && ' Remaining items are covered by the CEO waiver.'}</p>
              : <p className="disabled-reason mt">Release stays unavailable until every item is fixed or covered by a CEO waiver.</p>}
          </Panel>

          <Panel title="Evidence for the release record" id="evidence" badge={t.evidenceAttached ? <Badge tone="green">Attached</Badge> : <Badge tone="grey">Not attached</Badge>}>
            <ul className="tst-list">
              <li className="tst-item"><span>NFR measurements</span><span className="muted small">{NFR_TOTAL - r.nfrMiss.length} of {NFR_TOTAL} within target</span></li>
              <li className="tst-item"><span>Test results, both cycles</span><span className="muted small">{r.rows.length} types</span></li>
              <li className="tst-item"><span>CEO waiver</span><span className="muted small">{t.waiver ? `${t.waiver.by}, ${t.waiver.date}` : 'None'}</span></li>
            </ul>
            {t.waiver && <p className="tst-note">Waiver reason: {t.waiver.reason}</p>}
            <p className="tst-note">
              {t.evidenceAttached ? <>Attached to <Link to="/release">GACT-R-0001</Link> on {t.evidenceAttached}.</> : 'Attached to the release record GACT-R-0001 when you open it with release available.'}
            </p>
          </Panel>
        </div>
      </div>

      <div className="grid g-wide-left">
        <Panel title="Readiness by area" id="readiness">
          <div className="tst-progress">
            {[
              { label: 'NFRs within target', v: r.nfrPct, c: 'amber' },
              { label: 'Test types passed', v: r.typesPct, c: 'amber' },
              { label: 'UAT accepted', v: r.uatPct, c: 'blue' },
            ].map((p) => (
              <div key={p.label} className="tst-progress-item">
                <div className="tst-progress-head"><span>{p.label}</span><span>{p.v}%</span></div>
                <div className="tst-track" role="progressbar" aria-label={p.label} aria-valuenow={p.v} aria-valuemin={0} aria-valuemax={100}>
                  <div className={`tst-fill ${p.v === 100 ? '' : p.c}`} style={{ width: `${p.v}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="NFRs that gate release" id="nfrs" sub={`${NFR_TOTAL - r.nfrs.length} more within target`}>
          <ul className="tst-list">
            {r.nfrs.map((n) => (
              <li key={n.id} className="tst-item">
                <div className="tst-item-main"><Link className="tst-item-title" to={n.to}>{n.name}</Link><span className="muted small">{n.id}, target {n.target}</span></div>
                <div className="tst-item-side"><span className="small">{n.measured}</span><Badge tone={n.ok ? 'green' : 'red'}>{n.ok ? 'Within' : 'Outside'}</Badge></div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Modal open={detail !== null} title={detail?.type ?? ''} onClose={() => setDetail(null)}>
        {detail && (
          <div className="stack">
            <div className="kv"><span className="k">Environment</span><span className="v">{detail.env}</span></div>
            <div className="kv"><span className="k">Gate</span><span className="v">{detail.gate}</span></div>
            <div className="kv"><span className="k">Owner</span><span className="v">{detail.owner}</span></div>
            <div className="row">Cycle 1 {cell(detail.c1)} Cycle 2 {cell(detail.c2)}</div>
            {detail.detail && <ul>{detail.detail.map((d) => <li key={d}>{d}</li>)}</ul>}
            <Link className="btn btn-secondary" to={detail.to}>Open {detail.screen}</Link>
          </div>
        )}
      </Modal>

      <Modal open={retestOpen} title="Plan retest" onClose={() => setRetestOpen(false)}>
        <div className="stack">
          <p>A retest task goes to each owner for 19 Dec:</p>
          <ul>{failingTypes.map((x) => <li key={x.type}>{x.type}, {x.owner}</li>)}</ul>
          <button className="btn btn-primary" onClick={planRetest}>Create {failingTypes.length} retest tasks</button>
        </div>
      </Modal>

      <Modal open={waiverOpen} title="CEO waiver" onClose={() => setWaiverOpen(false)}>
        {isCeo ? (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); writeWaiver() }}>
            <p>A waiver lets release go ahead with the items below. It is recorded in the decision register and attached to the release record.</p>
            <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="small muted">Blockers this waiver covers</legend>
              {r.open.map((b) => (
                <label key={b.key} className="tst-check">
                  <input type="checkbox" checked={covers.includes(b.key)} onChange={(e) => setCovers(e.target.checked ? [...covers, b.key] : covers.filter((k) => k !== b.key))} />
                  <span>{b.title} <span className="muted small">{b.sub}</span></span>
                </label>
              ))}
            </fieldset>
            <Field label="Reason (required)" htmlFor="waiver-reason" error={reasonError}>
              <textarea id="waiver-reason" className="input" rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setReasonError('') }} placeholder="Accept 5.2 h recovery until the parallel restore lands on 19 Dec; retest before go-live." />
            </Field>
            <button type="submit" className="btn btn-primary">Write waiver</button>
            {t.waiver && (
              <button type="button" className="btn btn-secondary" onClick={() => { setTesting((s) => ({ ...s, waiver: null })); log('Withdrew CEO waiver', RELEASE); toast('Waiver withdrawn.', 'blue'); setWaiverOpen(false) }}>Withdraw current waiver</button>
            )}
          </form>
        ) : (
          <div className="stack">
            <p className="disabled-reason">Only the CEO can write a waiver. You are signed in as {user.name}, {user.role}.</p>
            <p>You can ask Bernard George to consider one. The request lists the {r.open.length} open blockers.</p>
            <button className="btn btn-primary" onClick={requestWaiver}>Ask the CEO</button>
          </div>
        )}
      </Modal>
    </Page>
  )
}
