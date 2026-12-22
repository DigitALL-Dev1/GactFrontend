import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, gcomTake, type KeyFigure } from '../../components/ui'
import { branches, causes, diagSteps, fixes, leads, type DiagStep, type Fix } from '../../data/develop2'
import { useStore } from '../../state/store'
import '../../styles/develop2.css'

const confTone = (c: Fix['confidence']) => (c === 'High' ? 'green' : c === 'Medium' ? 'amber' : 'grey')

/** S29 Troubleshooter (FR-DEV-09): ranked causes with evidence and AI validation, leads, runnable steps, candidate fixes. Never on main. */
export default function Troubleshooter() {
  const { log, toast, addTask, user } = useStore()
  const [openCause, setOpenCause] = useState<string | null>('c1')
  const [steps, setSteps] = useState<DiagStep[]>(diagSteps)
  const [runningStep, setRunningStep] = useState<string | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set(['f1', 'f2']))
  const [applyOpen, setApplyOpen] = useState(false)
  const [branch, setBranch] = useState(branches[0])
  const [branchError, setBranchError] = useState('')
  const [applied, setApplied] = useState<{ branch: string; fixes: string[] } | null>(null)
  const [packet, setPacket] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const chosenFixes = fixes.filter((f) => chosen.has(f.id))
  const noneChosen = chosenFixes.length === 0

  function toggleFix(id: string) {
    setChosen((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id); else n.add(id)
      return n
    })
  }

  function runStep(s: DiagStep) {
    if (runningStep) return
    setRunningStep(s.id)
    log('Ran diagnostic step', `${s.label}, P-0220`)
    timer.current = window.setTimeout(() => {
      setSteps((ss) => ss.map((x) => (x.id === s.id ? { ...x, done: true, result: x.simulated } : x)))
      setRunningStep(null)
      toast('Diagnostic step finished on staging.', 'green')
    }, 1800)
  }

  function openApply() {
    setBranchError('')
    setApplyOpen(true)
  }

  function apply() {
    if (branch === 'main' || branch.startsWith('main')) {
      setBranchError('Fixes are never applied to main. Pick your own branch; main changes only through a reviewed pull request merged by the merge bot.')
      log('Refused fix on main', 'P-0220')
      return
    }
    setApplied({ branch, fixes: chosenFixes.map((f) => f.title) })
    log('Applied AI fix on own branch', `${chosenFixes.map((f) => f.id).join(', ')} on ${branch}`)
    toast(`${chosenFixes.length} fix${chosenFixes.length === 1 ? '' : 'es'} applied on ${branch}. Tests are running.`, 'green')
    setApplyOpen(false)
  }

  function openAsPacket() {
    if (noneChosen) return
    const id = 'P-0231'
    setPacket(id)
    addTask({ title: `${id}: ${chosenFixes.map((f) => f.title).join('; ')}`, assignee: user.initials, due: '18 Dec', column: 'To do', tag: 'Packet from S29', tagTone: 'blue' })
    log('Opened fix as packet', `${id} from P-0220 (${chosenFixes.map((f) => f.id).join(', ')})`)
    toast(`${id} created with ${chosenFixes.length} fix${chosenFixes.length === 1 ? '' : 'es'}.`, 'blue')
  }

  const top = causes[0]
  const keyFigures: KeyFigure[] = [
    { label: 'Symptom', value: 'Timeout', tone: 'red', trend: 'GET /builds/B-7/pipeline, 24.8 s, then 500',
      why: {
        reasons: ['expand() runs sequentially over 12 runs', 'Empty logs on run R-9 leave duration_s unset'],
        facts: [{ fact: '24.8 s request, 500 at serialise', source: 'Trace t-8f21' }, { fact: 'KeyError duration_s, 3 events', source: 'Sentry, release 2.0.0-rc2' }],
        rationale: 'The packet P-0220 run failed its acceptance test because the view timed out.',
        validation: 'Reproduced on staging (step 1). Consistent with the trace and the error.',
      } },
    { label: 'Confidence', value: `${top.confidence}%`, tone: 'green', trend: `Top cause: ${top.title}` },
    { label: 'Similar', value: '2 past', tone: 'blue', trend: 'INC-0031 and RCA-0012', to: '/registers/rca' },
    { label: 'Time saved', value: 'about 3 h', tone: 'blue', trend: 'Against the median for timeouts' },
  ]

  return (
    <Page
      code="S29"
      crumbs={[{ label: 'Develop', to: '/dev' }, { label: 'Troubleshooter' }, { label: 'P-0220' }]}
      actions={{
        primary: { label: 'Apply on my branch', onClick: openApply, disabled: noneChosen, reason: 'Pick at least one candidate fix' },
        secondary: [
          { label: 'GCOM the owner', onClick: () => gcomTake('P-0220 timeout: expand() sequential, KeyError duration_s. Owner please review fixes f1 and f2.') },
          { label: packet ? `Packet ${packet} open` : 'Open as packet', onClick: openAsPacket, disabled: noneChosen || !!packet, reason: packet ? 'Already opened' : 'Pick at least one candidate fix' },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'Apply the first two fixes together on hf/P-0220a; they clear both the timeout and the contract test.',
        "RCA-0012 fixed the same pattern in H'FORCE payroll; reuse its semaphore helper.",
      ]}
    >
      <p className="muted" style={{ marginTop: 0 }}>Subject: failed run of packet <Link to="/build/packet">P-0220</Link>, request <Link to="/dev/traces">t-8f21</Link>, commit 7f3c.</p>

      {applied && (
        <AiPanel title={`Applied on ${applied.branch}`} className="mt" onDismiss={() => setApplied(null)}>
          <p>{applied.fixes.join('; ')}. A pull request will be opened from {applied.branch} for review; main is untouched.</p>
        </AiPanel>
      )}

      <div className="grid g-wide-left mt">
        <div className="stack">
          <Panel title="Likely causes, ranked with evidence" id="causes" badge={<Badge tone="green">AI validated</Badge>}>
            {causes.map((c, i) => {
              const open = openCause === c.id
              return (
                <div key={c.id} className="cause">
                  <div className="cause-head">
                    <strong>{i + 1}. {c.title}</strong>
                    <span style={{ textAlign: 'right', fontWeight: 700 }}>{c.confidence}%</span>
                  </div>
                  <div className={`cause-track ${c.confidence < 50 ? 'amber' : ''}`} role="meter" aria-valuenow={c.confidence} aria-valuemin={0} aria-valuemax={100} aria-label={`Confidence for cause ${i + 1}`}>
                    <span style={{ width: `${c.confidence}%` }} />
                  </div>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="muted small">{c.evidence}</span>
                    <button className="link-btn" aria-expanded={open} onClick={() => setOpenCause(open ? null : c.id)}>{open ? 'Hide evidence' : 'Evidence and validation'}</button>
                  </div>
                  {open && (
                    <div className="mt stack" style={{ gap: 10 }}>
                      <ul className="list-plain">
                        {c.sources.map((s) => (
                          <li key={s.fact} className="list-row small">
                            <span>{s.fact}</span>
                            {s.to ? <Link to={s.to} className="muted">{s.source}</Link> : <span className="muted">{s.source}</span>}
                          </li>
                        ))}
                      </ul>
                      <AiPanel title="AI validation against records"><p className="small">{c.validation}</p></AiPanel>
                    </div>
                  )}
                </div>
              )
            })}
          </Panel>

          <Panel title="Diagnostic steps and candidate fixes" id="steps-fixes">
            <ul className="step-list" aria-label="Diagnostic steps">
              {steps.map((s) => (
                <li key={s.id}>
                  <span className={`step-dot ${s.done ? 'done' : runningStep === s.id ? 'running' : ''}`} aria-hidden="true" />
                  <div style={{ flex: 1 }}>
                    <div className={s.done ? '' : 'muted'}>{s.label}{s.done && <span className="sr-only"> (done)</span>}</div>
                    {s.result && <div className="muted small">{s.result}</div>}
                  </div>
                  {!s.done && (
                    <button className="btn btn-secondary btn-sm" disabled={!!runningStep} onClick={() => runStep(s)}>
                      {runningStep === s.id ? 'Running on staging…' : 'Run'}
                    </button>
                  )}
                </li>
              ))}
            </ul>

            <DataTable
              caption="Candidate fixes. Select one or more to apply or open as a packet."
              rows={fixes}
              rowKey={(f) => f.id}
              onRowClick={(f) => toggleFix(f.id)}
              columns={[
                { key: 'pick', header: 'Pick', render: (f) => <input type="checkbox" checked={chosen.has(f.id)} onChange={() => toggleFix(f.id)} onClick={(e) => e.stopPropagation()} aria-label={`Pick ${f.title}`} /> },
                { key: 't', header: 'Candidate fix', primary: true, render: (f) => <span>{f.title}<br /><span className="muted small">{f.files.join(', ')} · {f.answers}</span></span> },
                { key: 'c', header: 'Confidence', render: (f) => <Badge tone={confTone(f.confidence)}>{f.confidence}</Badge> },
                { key: 'e', header: 'Effort', render: (f) => f.effort },
                { key: 'r', header: 'Risk', render: (f) => f.risk },
              ]}
            />
            <p className="muted small mt">{chosenFixes.length} picked. Fixes apply only on your own branch or open as a new packet. Nothing is applied to main.</p>
          </Panel>
        </div>

        <Panel title="Leads to follow" id="leads">
          <ul className="list-plain">
            {leads.map((l) => (
              <li key={l.id} className="list-row">
                <div>
                  <div style={{ fontWeight: 600 }}>{l.title}</div>
                  <div className="muted small">{l.detail}</div>
                </div>
                <Link to={l.to} className={`badge badge-${l.tone}`} onClick={() => log('Followed lead', l.title)} aria-label={`${l.action}: ${l.title}`}>{l.action}</Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Modal open={applyOpen} title="Apply on my branch" onClose={() => setApplyOpen(false)}>
        <div className="stack">
          <Field label="Branch" htmlFor="ts-branch" error={branchError || undefined}>
            <select id="ts-branch" className="input" value={branch} onChange={(e) => { setBranch(e.target.value); setBranchError('') }}>
              {branches.map((b) => <option key={b} value={b}>{b}{b === 'main' ? ' (protected)' : ''}</option>)}
            </select>
          </Field>
          <AiPanel title="AI-proposed change, confirm to apply" confirmLabel={`Apply ${chosenFixes.length} on ${branch}`} onConfirm={apply} onDismiss={() => setApplyOpen(false)}>
            <ul className="small">
              {chosenFixes.map((f) => <li key={f.id}>{f.title} <span className="muted">({f.files.join(', ')}, confidence {f.confidence.toLowerCase()})</span></li>)}
            </ul>
            <p className="muted small">You confirm the change. It is committed to your branch, tests run, and a pull request is opened for review.</p>
          </AiPanel>
        </div>
      </Modal>
    </Page>
  )
}
