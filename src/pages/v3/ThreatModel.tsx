import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import {
  DFD_ELEMENTS, DFD_FLOWS, STRIDE, STRIDE_SHORT, aiProposedThreats, securityTests, threats as seedThreats,
  type Residual, type Stride, type Threat,
} from '../../data/arch2'
import { useStore } from '../../state/store'
import '../../styles/arch2.css'

const TARGETS: string[] = [...DFD_ELEMENTS, ...DFD_FLOWS]
const cellKey = (target: string, s: Stride) => `${target}|${s}`
/** Cells analysed before this session's AI run: the newest flow has not been analysed yet. */
const initialAnalysed = new Set(TARGETS.filter((t) => t !== 'Gateway to Claude, Codex').flatMap((t) => STRIDE.map((s) => cellKey(t, s))))

const residualTone = (r: Residual | null) => (r === 'High' ? 'red' : r === 'Medium' ? 'amber' : r === 'Low' ? 'green' : 'grey')

interface Node { id: string; x: number; y: number; w: number }
const NODES: Node[] = [
  { id: 'Staff browser', x: 150, y: 20, w: 140 },
  { id: 'Cloudflare', x: 150, y: 100, w: 140 },
  { id: 'API', x: 150, y: 200, w: 140 },
  { id: 'Audit log', x: 305, y: 200, w: 110 },
  { id: 'PostgreSQL', x: 25, y: 310, w: 140 },
  { id: 'Synapse', x: 275, y: 310, w: 140 },
  { id: 'Agents gateway', x: 150, y: 420, w: 140 },
  { id: 'Claude, Codex', x: 150, y: 500, w: 140 },
]
const EDGES: [number, number, number, number][] = [
  [220, 56, 220, 98], [220, 136, 220, 198], [190, 236, 105, 308], [250, 236, 335, 308], [290, 218, 303, 218], [220, 236, 220, 418], [220, 456, 220, 498],
]

/** S14 Threat model (FR-ARC-17). */
export default function ThreatModel() {
  const { log, toast, can } = useStore()
  const [threats, setThreats] = useState<Threat[]>(seedThreats)
  const [analysed, setAnalysed] = useState<Set<string>>(initialAnalysed)
  const [filter, setFilter] = useState<string>('')
  const [editing, setEditing] = useState<Threat | null>(null)
  const [draft, setDraft] = useState<Threat | null>(null)
  const [aiTests, setAiTests] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [reject, setReject] = useState<Threat | null>(null)
  const [reason, setReason] = useState('')

  const live = threats.filter((t) => t.state !== 'Rejected')
  const acc = threats.filter((t) => t.state === 'Accepted')
  const proposed = threats.filter((t) => t.state === 'Proposed')
  const controlled = acc.filter((t) => t.control.trim())
  const tested = acc.filter((t) => t.test)
  const highs = acc.filter((t) => t.residual === 'High')
  const incomplete = acc.filter((t) => !t.control.trim() || !t.test || !t.residual)
  const notAnalysed = TARGETS.flatMap((t) => STRIDE.filter((s) => !analysed.has(cellKey(t, s))).map((s) => ({ t, s })))
  const usedTests = new Set(threats.map((t) => t.test).filter(Boolean))

  let blocker = ''
  if (notAnalysed.length) blocker = `${notAnalysed.length} element and category pairs are not analysed yet. Run AI find threats.`
  else if (proposed.length) blocker = `${proposed.length} proposed threats need accepting or rejecting.`
  else if (highs.length) blocker = `Approval is not possible with a high residual risk: ${highs.map((t) => t.id).join(', ')}.`
  else if (incomplete.length) blocker = `${incomplete.length} accepted threats lack a control, a linked test or a residual risk: ${incomplete.map((t) => t.id).join(', ')}.`
  else if (!can('edit')) blocker = 'Your role cannot accept the threat model.'
  if (accepted) blocker = 'The threat model is accepted. A change reopens it.'

  const attention = (el: string) => threats.filter((t) => t.element === el && (t.state === 'Proposed' || (t.state === 'Accepted' && (!t.test || t.residual === 'High')))).length
  const rows = filter ? threats.filter((t) => t.element === filter) : threats

  function update(id: string, patch: Partial<Threat>) {
    setThreats((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    setAccepted(false)
  }

  function findThreats() {
    const fresh = aiProposedThreats.filter((p) => !threats.some((t) => t.id === p.id))
    setThreats((list) => [...list, ...fresh])
    setAnalysed(new Set(TARGETS.flatMap((t) => STRIDE.map((s) => cellKey(t, s)))))
    setAccepted(false)
    log('AI proposed threats', `${fresh.length} new, all ${TARGETS.length} elements and flows analysed under STRIDE`)
    toast(fresh.length ? `AI proposed ${fresh.length} threats. Accept or reject each one.` : 'AI re-ran the analysis. No new threats.', 'violet')
  }

  const missingTests = acc.filter((t) => !t.test)
  const freeTests = securityTests.filter((s) => !usedTests.has(s))
  function linkDraftedTests() {
    const map = new Map(missingTests.map((t, i) => [t.id, freeTests[i] ?? `SEC-${40 + i}`]))
    setThreats((list) => list.map((t) => (map.has(t.id) ? { ...t, test: map.get(t.id)! } : t)))
    log('Linked security tests', [...map].map(([k, v]) => `${k} to ${v}`).join(', '))
    toast(`${map.size} security tests drafted on S35 and linked.`)
    setAiTests(false)
    setAccepted(false)
  }

  function openEdit(t: Threat) { setEditing(t); setDraft({ ...t }) }
  function saveDraft(acceptIt: boolean) {
    if (!draft || !editing) return
    if (acceptIt && (!draft.control.trim() || !draft.residual)) { toast('An accepted threat needs a control and a residual risk.', 'red'); return }
    const state = acceptIt ? 'Accepted' : draft.state
    update(draft.id, { ...draft, state })
    log(acceptIt ? 'Accepted threat' : 'Edited threat', `${draft.id} ${draft.stride}, residual ${draft.residual ?? 'not set'}`)
    setEditing(null)
  }

  const keyFigures: KeyFigure[] = [
    { label: 'Threats', value: live.length, tone: 'blue', trend: `${proposed.length} proposed, ${threats.length - live.length} rejected` },
    { label: 'Controlled', value: `${controlled.length} of ${acc.length}`, tone: controlled.length === acc.length ? 'green' : 'amber' },
    { label: 'Tests linked', value: `${tested.length} of ${acc.length}`, tone: tested.length === acc.length ? 'green' : 'amber',
      why: tested.length < acc.length ? {
        reasons: missingTests.map((t) => `${t.id} ${t.element}, ${STRIDE_SHORT[t.stride]}: control "${t.control}" has no test.`),
        facts: [{ fact: 'Each accepted threat has a linked security test', source: 'FR-ARC-17' }, { fact: 'Denial tests run as load tests on VPS2 only', source: 'S35 policy' }],
        rationale: 'Without a test the control is a promise, not evidence; S35 cannot show coverage for it.',
        validation: 'AI matched every accepted threat with the S35 test catalogue.',
      } : undefined },
    { label: 'Residual high', value: highs.length, tone: highs.length ? 'red' : 'green',
      why: highs.length ? {
        reasons: highs.map((t) => `${t.id}: ${t.threat}.`),
        facts: [{ fact: 'No high residual risk is allowed at approval', source: 'FR-ARC-17' }],
        rationale: 'Strengthen the control until the residual risk is medium or low, or redesign the flow.',
        validation: 'AI rated the residual risk from likelihood after the control and impact on D2 data.',
      } : undefined },
  ]

  return (
    <Page
      code="S14"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'Threat model' }, { label: 'GACT 2.0' }]}
      headerExtra={accepted ? <Badge tone="green">Accepted</Badge> : undefined}
      actions={{
        primary: {
          label: 'Accept model', disabled: !!blocker, reason: blocker,
          onClick: () => {
            setAccepted(true)
            log('Accepted threat model', `GACT 2.0, ${acc.length} threats, ${tested.length} tests linked, no high residual`)
            toast('Threat model accepted. It joins the review pack on S17.')
          },
        },
        secondary: [
          { label: 'AI find threats', onClick: findThreats },
          { label: 'Link test', onClick: () => (missingTests.length ? setAiTests(true) : toast('Every accepted threat already has a linked test.', 'blue')) },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        missingTests.length ? `${missingTests.map((t) => t.id).join(' and ')} have controls but no test. GACT can draft them as load tests on VPS2.` : 'Every accepted threat has a linked test on S35.',
        notAnalysed.length ? 'The flow from the agents gateway to Claude and Codex has not been analysed. Run AI find threats.' : 'All elements and flows are analysed under the six STRIDE categories.',
        'A high residual risk blocks approval. Tighten the control or change the flow before accepting.',
      ]}
    >
      {blocker && !accepted && <p className="disabled-reason" role="status">Accept model is blocked. {blocker}</p>}

      <div className="a2-grid-lr">
        <Panel title="Data flow view with trust boundaries" id="s14-dfd" sub={filter ? `Showing ${filter}` : 'Select an element to filter threats'}>
          <svg className="a2-dfd" viewBox="0 0 440 560" role="group" aria-label="Data flow diagram with the production trust zone">
            <defs>
              <marker id="a2-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
              </marker>
            </defs>
            <rect className="zone" x="12" y="172" width="416" height="196" rx="6" />
            <text className="zone-label" x="20" y="188">Production trust zone</text>
            {EDGES.map(([x1, y1, x2, y2], i) => <line key={i} className="edge" x1={x1} y1={y1} x2={x2} y2={y2} markerEnd="url(#a2-arrow)" />)}
            {NODES.map((n) => {
              const count = attention(n.id)
              const accent = n.id === 'API' || n.id === 'Audit log' ? 'var(--chart-green)' : n.id === 'Agents gateway' ? 'var(--violet)' : n.id === 'Claude, Codex' || n.id === 'Staff browser' ? 'var(--muted)' : 'var(--blue-fg)'
              return (
                <g
                  key={n.id}
                  className={`node ${filter === n.id ? 'sel' : ''}`}
                  tabIndex={0}
                  role="button"
                  aria-pressed={filter === n.id}
                  aria-label={`${n.id}, ${threats.filter((t) => t.element === n.id).length} threats${count ? `, ${count} need attention` : ''}`}
                  onClick={() => setFilter(filter === n.id ? '' : n.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFilter(filter === n.id ? '' : n.id) } }}
                >
                  <rect x={n.x} y={n.y} width={n.w} height={36} rx="3" />
                  <rect x={n.x} y={n.y} width={4} height={36} fill={accent} stroke="none" />
                  <text x={n.x + 12} y={n.y + 23}>{n.id}</text>
                  {count > 0 && (
                    <g className="count" aria-hidden="true">
                      <circle cx={n.x + n.w} cy={n.y} r="10" />
                      <text x={n.x + n.w} y={n.y + 4} textAnchor="middle">{count}</text>
                    </g>
                  )}
                </g>
              )
            })}
          </svg>
          <label className="small muted" htmlFor="s14-filter">Filter by element or flow</label>
          <select id="s14-filter" className="input" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All elements and flows</option>
            {TARGETS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Panel>

        <Panel title="Threats" id="s14-threats" sub={`${rows.length} shown`}>
          <DataTable<Threat>
            caption="Threats under STRIDE with controls, linked tests and residual risk"
            rows={rows}
            rowKey={(t) => t.id}
            onRowClick={openEdit}
            columns={[
              { key: 'id', header: 'ID', primary: true, render: (t) => t.id },
              { key: 'e', header: 'Element', render: (t) => t.element },
              { key: 's', header: 'STRIDE', render: (t) => STRIDE_SHORT[t.stride] },
              { key: 'c', header: 'Control', render: (t) => t.control || <Badge tone="amber">Missing</Badge> },
              { key: 't', header: 'Test', render: (t) => (t.state === 'Rejected' ? '' : t.test ? <Badge tone="green">{t.test}</Badge> : <Badge tone="amber">Missing</Badge>) },
              { key: 'r', header: 'Residual', render: (t) => (t.state === 'Rejected' ? '' : <Badge tone={residualTone(t.residual)}>{t.residual ?? 'Not set'}</Badge>) },
              {
                key: 'st', header: 'State', render: (t) => t.state === 'Proposed' ? (
                  <span className="row" style={{ gap: 6 }} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                    <Badge tone="violet">AI proposed</Badge>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(t)}>Review</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setReject(t)}>Reject</button>
                  </span>
                ) : <Badge tone={t.state === 'Accepted' ? 'green' : 'grey'}>{t.state}</Badge>,
              },
            ]}
          />
        </Panel>

        <div className="stack">
          <Panel title="STRIDE coverage" id="s14-coverage" sub="Accepted threats with a linked test">
            {STRIDE.map((s) => {
              const inCat = acc.filter((t) => t.stride === s)
              const ok = inCat.filter((t) => t.test).length
              const pct = inCat.length ? (ok / inCat.length) * 100 : 100
              const full = ok === inCat.length
              return (
                <div key={s} className="a2-cov">
                  <div className="row">
                    <strong>{s}</strong>
                    <Badge tone={full ? 'green' : 'amber'}>{full ? `${ok} of ${inCat.length}` : `${ok} of ${inCat.length} tested`}</Badge>
                  </div>
                  <div className="a2-bar" role="progressbar" aria-label={`${s} coverage`} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                    <span className={full ? '' : 'warn'} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
            <p className="muted small mt">Coverage also shows on <Link to="/test/security">S35 Security testing</Link>.</p>
          </Panel>
        </div>
      </div>

      <div className="a2-section">
        <Panel title="Analysis under all six STRIDE categories" id="s14-matrix" sub="Threat count per element and flow; amber cells are not analysed">
          <div className="table-wrap">
            <table className="a2-stride-grid">
              <caption className="sr-only">Threats per element and flow under each STRIDE category</caption>
              <thead><tr><th scope="col">Element or flow</th>{STRIDE.map((s) => <th key={s} scope="col">{STRIDE_SHORT[s]}</th>)}</tr></thead>
              <tbody>
                {TARGETS.map((t) => (
                  <tr key={t}>
                    <th scope="row" style={{ fontWeight: 600 }}>{t}</th>
                    {STRIDE.map((s) => {
                      const done = analysed.has(cellKey(t, s))
                      const n = live.filter((x) => x.element === t && x.stride === s).length
                      return <td key={s} className={done ? '' : 'na'} aria-label={done ? `${n} threats` : 'Not analysed'}>{done ? (n || '·') : 'Not yet'}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <Modal open={editing !== null} title={`${draft?.id ?? ''} ${draft?.element ?? ''}`} onClose={() => setEditing(null)}>
        {draft && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); saveDraft(draft.state === 'Proposed') }}>
            {draft.state === 'Proposed' && <AiPanel title="Proposed by AI"><p>{draft.threat}. Category: {draft.stride}. Suggested control and residual risk below; a person decides.</p></AiPanel>}
            {draft.state !== 'Proposed' && <p>{draft.threat}. Category: {draft.stride}. Raised by {draft.by}.</p>}
            <Field label="SX1 control" htmlFor="th-control">
              <input id="th-control" className="input" value={draft.control} onChange={(e) => setDraft({ ...draft, control: e.target.value })} />
            </Field>
            <Field label="Linked security test on S35" htmlFor="th-test">
              <select id="th-test" className="input" value={draft.test ?? ''} onChange={(e) => setDraft({ ...draft, test: e.target.value || null })}>
                <option value="">No test linked</option>
                {securityTests.map((s) => <option key={s} value={s}>{s}{usedTests.has(s) && s !== editing?.test ? ' (in use)' : ''}</option>)}
              </select>
            </Field>
            <Field label="Residual risk" htmlFor="th-res" error={draft.residual === 'High' ? 'High residual risk blocks approval of the model.' : undefined}>
              <select id="th-res" className="input" value={draft.residual ?? ''} onChange={(e) => setDraft({ ...draft, residual: (e.target.value || null) as Residual | null })}>
                <option value="">Not set</option>
                <option>Low</option><option>Medium</option><option>High</option>
              </select>
            </Field>
            <div className="btn-row">
              {draft.state === 'Proposed'
                ? <button type="submit" className="btn btn-primary">Accept threat</button>
                : <button type="button" className="btn btn-primary" onClick={() => saveDraft(false)}>Save</button>}
              {draft.state !== 'Rejected' && <button type="button" className="btn btn-secondary" onClick={() => { setEditing(null); setReject(threats.find((t) => t.id === draft.id) ?? null) }}>Reject</button>}
            </div>
          </form>
        )}
      </Modal>

      <Modal open={reject !== null} title={`Reject ${reject?.id ?? ''}`} onClose={() => setReject(null)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!reject || reason.trim().length < 5) return
          update(reject.id, { state: 'Rejected' })
          log('Rejected threat', `${reject.id}: ${reason.trim()}`)
          setReason(''); setReject(null)
        }}>
          <p>{reject?.threat}</p>
          <Field label="Why this threat does not apply" htmlFor="th-reason" error={reason && reason.trim().length < 5 ? 'Give a short reason.' : undefined}>
            <textarea id="th-reason" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-primary" disabled={reason.trim().length < 5}>Reject threat</button>
        </form>
      </Modal>

      <Modal open={aiTests} title="Link security tests" onClose={() => setAiTests(false)}>
        <AiPanel title="AI drafted security tests" confirmLabel="Create on S35 and link" onConfirm={linkDraftedTests} onDismiss={() => setAiTests(false)}>
          <ul>
            {missingTests.map((t, i) => (
              <li key={t.id}>{t.id} {t.element}, {STRIDE_SHORT[t.stride]}: {freeTests[i] ?? `SEC-${40 + i}`}, {t.stride === 'Denial of service' ? 'load test on VPS2 against the control' : 'scripted test of the control'} "{t.control}".</li>
            ))}
          </ul>
          <p className="small">Active attack tests run on VPS2 only and are refused on VPS1.</p>
        </AiPanel>
      </Modal>
    </Page>
  )
}
