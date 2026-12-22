import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Field, Modal, Page, Panel, Toggle, type KeyFigure } from '../../components/ui'
import { SecondFactorModal } from '../../components/Decision'
import { FITNESS_RULES, REVIEW_ELEMENTS, approvalRoute as seedRoute, reviewComments as seedComments, type ApprovalStep, type ReviewComment } from '../../data/arch2'
import { people } from '../../data/mock'
import { useStore } from '../../state/store'
import '../../styles/arch2.css'

interface Check { check: string; result: string; pass: boolean; to: string }

const commentTone = (c: ReviewComment) => (c.state === 'Proposal' ? 'violet' : c.state === 'Open' ? (c.kind === 'Blocking' ? 'red' : 'amber') : 'green')
const commentLabel = (c: ReviewComment) => (c.state === 'Open' ? (c.kind === 'Blocking' ? 'Blocking' : 'Open') : c.state)

function time() { return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) }

/** S17 Architecture review and approval at G2 (FR-ARC-04, 05, 11). */
export default function ArchReview() {
  const { user, log, toast, can, addDecision, addTask } = useStore()
  const [comments, setComments] = useState<ReviewComment[]>(seedComments)
  const [route, setRoute] = useState<ApprovalStep[]>(seedRoute)
  const [frozen, setFrozen] = useState(false)
  const [summary, setSummary] = useState(false)
  const [changes, setChanges] = useState(false)
  const [changeNote, setChangeNote] = useState('')
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ element: REVIEW_ELEMENTS[0].element, text: '', blocking: false })
  const [otp, setOtp] = useState(false)
  const [checkedAt, setCheckedAt] = useState('02:10')

  const status = (id: string) => comments.find((c) => c.id === id)?.state
  const checks: Check[] = [
    { check: 'Stack matches DX1 lock', result: 'Pass', pass: true, to: '/architecture/decisions' },
    { check: 'Every FR maps to a component', result: '123 of 123', pass: true, to: '/architecture/canvas' },
    { check: 'Every NFR has a test', result: 'Pass', pass: true, to: '/define/nfr' },
    { check: 'Every interface has a contract', result: '11 of 11', pass: true, to: '/architecture/deployment' },
    { check: 'Every store has backup and class', result: status('C-2') === 'Resolved' ? 'Pass' : 'Synapse media', pass: status('C-2') === 'Resolved', to: '/architecture/deployment' },
    { check: 'Every boundary has controls', result: 'Pass', pass: true, to: '/architecture/threats' },
  ]
  const findings = checks.filter((c) => !c.pass)
  const openBlocking = comments.filter((c) => c.kind === 'Blocking' && c.state === 'Open')
  const proposals = comments.filter((c) => c.state === 'Proposal')
  const current = route.find((s) => s.state === 'Waiting')
  const allowed = current ? (current.need === 'approve' ? can('approve') : can('edit')) : false

  let blocker = ''
  if (frozen) blocker = 'Baseline V1.0 is frozen and G3 is open.'
  else if (findings.length) blocker = `Checks have findings: ${findings.map((f) => `${f.check} (${f.result})`).join(', ')}.`
  else if (openBlocking.length) blocker = `${openBlocking.length} blocking comment${openBlocking.length > 1 ? 's are' : ' is'} open. Approval needs none open.`
  else if (!allowed && current) blocker = `The ${current.role} step needs ${current.need === 'approve' ? 'CEO approval rights' : 'reviewer rights'}. You are signed in as ${user.role}.`

  const number = new Map(comments.filter((c) => c.state === 'Open' || c.state === 'Proposal').map((c, i) => [c.id, i + 1]))

  function setState(id: string, state: ReviewComment['state']) {
    setComments((l) => l.map((c) => (c.id === id ? { ...c, state } : c)))
  }

  function acceptFix(p: ReviewComment) {
    const target = comments.find((c) => c.id === p.fixFor)
    setComments((l) => l.map((c) => (c.id === p.id || c.id === p.fixFor ? { ...c, state: 'Resolved' } : c)))
    log('Accepted AI fix', `${p.title}; resolves "${target?.title}" on ${target?.element}, ${target?.screen}`)
    toast(`Fix applied on ${target?.screen}. "${target?.title}" is resolved.`)
  }

  function assign(c: ReviewComment) {
    const owner = c.screen === 'S12' ? people[2] : people[1]
    setComments((l) => l.map((x) => (x.id === c.id ? { ...x, assignee: owner.name } : x)))
    addTask({ title: `Review comment: ${c.title}`, assignee: owner.initials, due: '18 Dec', column: 'To do', tag: 'Review comment', tagTone: c.kind === 'Blocking' ? 'red' : 'amber' })
    toast(`Assigned to ${owner.name}; a task was created.`, 'blue')
  }

  function approve() {
    if (!current) return
    const last = route.filter((s) => s.state === 'Waiting').length === 1
    setRoute((r) => r.map((s) => (s.id === current.id ? { ...s, state: 'Approved', by: user.name, at: time() } : s)))
    log('Approved architecture step', `${current.role}, baseline V1.0, second factor verified`)
    if (last) {
      setFrozen(true)
      addDecision({ decision: 'Approve GACT 2.0 architecture, freeze baseline V1.0 at G2', options: 'Approve, request changes', review: 'G3', source: 'S17' })
      log('Froze architecture baseline', `V1.0; G3 opened; ${FITNESS_RULES.length} fitness rules generated`)
      toast(`Baseline V1.0 frozen. G3 is open and ${FITNESS_RULES.length} fitness rules now run on every pull request.`)
    } else {
      toast(`${current.role} approved. Next: ${route[route.findIndex((s) => s.id === current.id) + 1]?.role}.`)
    }
  }

  function addComment(e: React.FormEvent) {
    e.preventDefault()
    if (!form.text.trim()) return
    const el = REVIEW_ELEMENTS.find((x) => x.element === form.element)!
    const id = `C-${comments.length + 1 + Math.floor(Math.random() * 1000)}`
    setComments((l) => [{ id, title: form.text.trim(), by: user.name, element: el.element, screen: el.screen, kind: form.blocking ? 'Blocking' : 'Normal', state: 'Open' }, ...l])
    log('Pinned review comment', `${form.blocking ? 'Blocking: ' : ''}${form.text.trim()} on ${el.element}, ${el.screen}`)
    setForm({ element: REVIEW_ELEMENTS[0].element, text: '', blocking: false })
    setAdding(false)
  }

  const stepView = (s: ApprovalStep) => {
    if (s.state === 'Done') return { pct: 100, cls: '', badge: <Badge tone="green">{s.note}</Badge> }
    if (s.state === 'Approved') return { pct: 100, cls: '', badge: <Badge tone="green">Approved</Badge> }
    if (s === current && openBlocking.length) return { pct: 70, cls: 'warn', badge: <Badge tone="amber">{openBlocking.length} blocking</Badge> }
    if (s === current && findings.length) return { pct: 70, cls: 'warn', badge: <Badge tone="amber">{findings.length} finding</Badge> }
    if (s === current) return { pct: 85, cls: '', badge: <Badge tone="blue">Ready</Badge> }
    return { pct: 0, cls: '', badge: <Badge tone="grey">Waiting</Badge> }
  }

  const keyFigures: KeyFigure[] = [
    { label: 'Reviewers', value: route.length - 1, tone: 'blue' },
    { label: 'Comments', value: comments.length, tone: openBlocking.length ? 'amber' : 'green', trend: `${openBlocking.length} blocking open` },
    { label: 'Checks', value: `${checks.length - findings.length} of ${checks.length}`, tone: findings.length ? 'amber' : 'green',
      why: findings.length ? {
        reasons: findings.map((f) => `${f.check}: ${f.result}.`),
        facts: [{ fact: 'Any finding blocks Submit for G2', source: 'FR-ARC-04' }, { fact: 'Synapse media backup: None', source: 'S13 Data stores' }],
        rationale: 'Approvals stay unavailable until every check passes.',
        validation: 'AI drafted a fix (nightly media job); accepting it clears the finding.',
      } : undefined },
    { label: 'Baseline', value: 'V1.0', tone: frozen ? 'green' : 'grey', trend: frozen ? 'Frozen, G3 open' : 'Draft until approval' },
  ]

  const btnLabel = current ? `Approve, ${current.role === 'CEO' ? 'CEO' : current.role.toLowerCase()}` : 'Approved'

  return (
    <Page
      code="S17"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'Review and approval' }, { label: 'Baseline V1.0' }]}
      headerExtra={frozen ? <Badge tone="green">Baseline V1.0 frozen</Badge> : <Badge tone="amber">In review</Badge>}
      actions={{
        primary: { label: btnLabel, disabled: !!blocker, reason: blocker, onClick: () => setOtp(true) },
        secondary: [{ label: 'Summarise open points', onClick: () => setSummary(true) }],
        escalate: { label: 'Request changes', disabled: frozen, reason: 'The baseline is frozen; raise a change request.', onClick: () => setChanges(true) },
      }}
      keyFigures={keyFigures}
      tips={[
        openBlocking.length
          ? `${openBlocking.length === 2 ? 'Two' : openBlocking.length} blocking comment${openBlocking.length > 1 ? 's remain' : ' remains'}; AI has drafted fixes${proposals.length ? '' : ' for some'}. Accepting them lets the technical review pass today.`
          : 'No blocking comment is open. Approvals can run in order now.',
        'Each approval asks for a fresh second factor and is recorded with time and device.',
        'Approval freezes baseline V1.0, opens G3 and turns the design into fitness rules that run on every pull request.',
      ]}
    >
      {blocker && !frozen && <p className="disabled-reason" role="status">Approval is blocked. {blocker}</p>}

      <div className="a2-grid3-wide">
        <div className="stack">
          <Panel title="Checks before review" id="s17-checks" sub={`Run at ${checkedAt}`}
            actions={<button className="btn btn-secondary btn-sm" onClick={() => { setCheckedAt(time()); log('Ran architecture checks', `${checks.length - findings.length} of ${checks.length} pass`); toast('Checks re-run.', 'blue') }}>Run checks</button>}>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Six architecture checks</caption>
                <thead><tr><th scope="col">Check</th><th scope="col">Result</th></tr></thead>
                <tbody>
                  {checks.map((c) => (
                    <tr key={c.check}>
                      <td>{c.check}</td>
                      <td>{c.pass ? <Badge tone="green">{c.result}</Badge> : <Link to={c.to} aria-label={`Finding: ${c.result}, open the screen`}><Badge tone="amber">{c.result}</Badge></Link>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Review pack" id="s17-pack">
            <ul className="a2-list">
              {[
                { t: 'Views, C4 and deployment', s: 'S12, S13', b: 'V0.4', tone: 'blue' as const, to: '/architecture/canvas' },
                { t: 'Threat model', s: 'S14', b: '18 threats', tone: 'green' as const, to: '/architecture/threats' },
                { t: 'Simulation runs', s: 'S15', b: '6 runs', tone: 'green' as const, to: '/architecture/simulation' },
                { t: 'Decision records', s: 'S16', b: '2 open', tone: 'amber' as const, to: '/architecture/decisions' },
                { t: 'NFR traceability', s: 'S08', b: '46 of 46', tone: 'green' as const, to: '/define/nfr' },
              ].map((i) => (
                <li key={i.t}>
                  <div><Link className="t" to={i.to} style={{ color: 'inherit' }}>{i.t}</Link><div className="s">{i.s}</div></div>
                  <Badge tone={i.tone}>{i.b}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <Panel title="Comments" id="s17-comments"
          badge={openBlocking.length ? <Badge tone="amber">{openBlocking.length} blocking</Badge> : <Badge tone="green">None blocking</Badge>}
          actions={!frozen ? <button className="btn btn-secondary btn-sm" onClick={() => setAdding(true)}>Add comment</button> : undefined}>
          <ul className="a2-list">
            {comments.map((c) => {
              const n = number.get(c.id)
              const done = c.state === 'Resolved' || c.state === 'Answered'
              return (
                <li key={c.id}>
                  <div className="a2-comment">
                    <span className={`a2-num ${c.state === 'Proposal' ? 'ai' : done ? 'ok' : ''}`} aria-hidden="true">{c.state === 'Proposal' ? 'AI' : done ? '✓' : n}</span>
                    <div className="body">
                      <span className="t">{c.title}</span>
                      <span className="s">{c.by}, on {c.element}, {c.screen}{c.assignee && c.state === 'Open' ? `; assigned to ${c.assignee}` : ''}</span>
                      <span className="row" style={{ gap: 6 }}>
                        <Badge tone={commentTone(c)}>{commentLabel(c)}</Badge>
                        {!frozen && c.state === 'Proposal' && (
                          <>
                            <button className="btn btn-ai btn-sm" onClick={() => acceptFix(c)}>Accept fix</button>
                            <button className="btn btn-ghost btn-sm" onClick={() => { setState(c.id, 'Resolved'); log('Rejected AI fix', c.title) }}>Reject</button>
                          </>
                        )}
                        {!frozen && c.state === 'Open' && (
                          <>
                            <button className="btn btn-secondary btn-sm" onClick={() => { setState(c.id, 'Resolved'); log('Resolved review comment', `${c.title} on ${c.element}`) }}>Resolve</button>
                            {!c.assignee && <button className="btn btn-ghost btn-sm" onClick={() => assign(c)}>Assign</button>}
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>

        <div className="stack">
          <Panel title="Approval route, G2" id="s17-route">
            {route.map((s) => {
              const v = stepView(s)
              return (
                <div key={s.id} className="a2-step">
                  <div className="row"><strong>{s.role}{s.id === 'technical' ? `, ${s.person}` : ''}</strong>{v.badge}</div>
                  <div className="a2-bar" aria-hidden="true"><span className={v.cls} style={{ width: `${v.pct}%` }} /></div>
                  {s.by && <div className="muted small">Approved by {s.by} at {s.at}, second factor verified</div>}
                </div>
              )
            })}
            <p className="muted small mt">In order, each with a fresh second factor. Approval freezes baseline V1.0; G3 opens.</p>
          </Panel>
          {frozen && (
            <Panel title="Fitness rules from the design" id="s17-fitness" badge={<Badge tone="green">Active</Badge>}>
              <ul className="a2-list">
                {FITNESS_RULES.map((r) => <li key={r.rule}><div><div className="t">{r.rule}</div><div className="s">{r.element}</div></div><Badge tone="green">On every PR</Badge></li>)}
              </ul>
              <p className="muted small mt">A pull request that breaks a rule fails its checks with the rule and the element named.</p>
            </Panel>
          )}
        </div>
      </div>

      <Modal open={summary} title="Summary of open points" onClose={() => setSummary(false)}>
        <AiPanel
          title="AI summary of open points"
          confirmLabel="Post summary to comments"
          onConfirm={() => {
            setComments((l) => [...l, { id: `C-S${Date.now() % 1000}`, title: `AI summary: ${openBlocking.length} blocking, ${proposals.length} fixes drafted, ${findings.length} check finding`, by: 'GACT AI', element: 'Baseline V1.0', screen: 'S17', kind: 'Normal', state: 'Answered' }])
            log('Posted AI summary of open points', `Confirmed by ${user.name}`)
            setSummary(false)
          }}
          onDismiss={() => setSummary(false)}
        >
          {openBlocking.length === 0 && findings.length === 0 && <p>No blocking points remain. The approval route can run.</p>}
          {openBlocking.length > 0 && <p><strong>Blocking.</strong> {openBlocking.map((c) => `${c.title} (${c.element}, ${c.screen})`).join('; ')}.</p>}
          {proposals.length > 0 && <p><strong>Fixes drafted.</strong> {proposals.map((c) => c.title).join('; ')}. Accepting both clears every blocking comment and the backup finding.</p>}
          {findings.length > 0 && <p><strong>Check findings.</strong> {findings.map((f) => `${f.check}: ${f.result}`).join('; ')}.</p>}
          <p><strong>Decisions.</strong> ADR-009 and ADR-010 wait for the CEO on S16; they do not block the technical step.</p>
        </AiPanel>
      </Modal>

      <Modal open={changes} title="Request changes" onClose={() => setChanges(false)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (changeNote.trim().length < 5) return
          setComments((l) => [{ id: `C-R${Date.now() % 1000}`, title: changeNote.trim(), by: user.name, element: 'Baseline V1.0', screen: 'S17', kind: 'Blocking', state: 'Open' }, ...l])
          setRoute((r) => r.map((s) => (s.state === 'Approved' ? { ...s, state: 'Waiting', by: undefined, at: undefined } : s)))
          log('Requested architecture changes', changeNote.trim())
          setChangeNote(''); setChanges(false)
          toast('Changes requested. Earlier approvals are reset and a blocking comment is open.', 'red')
        }}>
          <p>The architecture returns to the architect. Approvals already given on this round are reset.</p>
          <Field label="What needs to change" htmlFor="s17-change"><textarea id="s17-change" className="input" rows={3} value={changeNote} onChange={(e) => setChangeNote(e.target.value)} /></Field>
          <button type="submit" className="btn btn-danger" disabled={changeNote.trim().length < 5}>Request changes</button>
        </form>
      </Modal>

      <Modal open={adding} title="Pin a comment to an element" onClose={() => setAdding(false)}>
        <form className="stack" onSubmit={addComment}>
          <Field label="Element" htmlFor="s17-el">
            <select id="s17-el" className="input" value={form.element} onChange={(e) => setForm({ ...form, element: e.target.value })}>
              {REVIEW_ELEMENTS.map((x) => <option key={x.element} value={x.element}>{x.element}, {x.screen}</option>)}
            </select>
          </Field>
          <Field label="Comment" htmlFor="s17-text"><textarea id="s17-text" className="input" rows={3} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></Field>
          <Toggle label="Blocking: approval waits until resolved" checked={form.blocking} onChange={(v) => setForm({ ...form, blocking: v })} />
          <button type="submit" className="btn btn-primary" disabled={!form.text.trim()}>Pin comment</button>
        </form>
      </Modal>

      <SecondFactorModal open={otp} onClose={() => setOtp(false)} onVerified={() => { setOtp(false); approve() }} action={current ? `Approve the architecture as ${current.role}${route.filter((s) => s.state === 'Waiting').length === 1 ? ' and freeze baseline V1.0' : ''}` : 'Approve'} />
    </Page>
  )
}
