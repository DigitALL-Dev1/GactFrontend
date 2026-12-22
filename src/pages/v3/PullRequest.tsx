import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Field, Modal, Page, Panel, askAi, type KeyFigure } from '../../components/ui'
import { checkTone, prChecks, prComments, prDiff, prInfo, prTrace, type Check, type ReviewComment } from '../../data/develop1'
import { useStore } from '../../state/store'
import '../../styles/develop1.css'

type Review = 'pending' | 'approved' | 'changes'

/** S26 Pull request review (FR-DEV-05): diff, the other engine's review, traceability and checks. People approve the review; only the merge bot merges. */
export default function PullRequest() {
  const { log, toast, can, addTask, user } = useStore()
  const [diff, setDiff] = useState(prDiff)
  const [comments, setComments] = useState<ReviewComment[]>(prComments)
  const [checks, setChecks] = useState<Check[]>(prChecks)
  const [review, setReview] = useState<Review>('pending')
  const [merged, setMerged] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'approve' | 'changes' | null>(null)
  const [note, setNote] = useState('')
  const [replying, setReplying] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  const passCount = checks.filter((c) => c.state === 'Pass').length
  const allGreen = passCount === checks.length
  const othersGreen = checks.every((c) => c.name === 'sign' || c.state === 'Pass')
  const open = comments.filter((c) => !c.resolved)
  const checkOf = (name: string) => checks.find((c) => c.name === name)!
  const canReview = can('edit')

  // Sign runs last, once every other check is green and the review is approved.
  useEffect(() => {
    if (!othersGreen || review !== 'approved' || checkOf('sign').state !== 'Wait') return
    setChecks((cs) => cs.map((c) => (c.name === 'sign' ? { ...c, state: 'Running', detail: 'signing image 2.0.0-rc3' } : c)))
    const t = setTimeout(() => setChecks((cs) => cs.map((c) => (c.name === 'sign' ? { ...c, state: 'Pass', detail: 'cosign, Rekor entry 88213' } : c))), 2000)
    return () => clearTimeout(t)
  }, [othersGreen, review])

  // The merge bot merges when every check is green and the review is approved. A person never merges.
  useEffect(() => {
    if (!allGreen || review !== 'approved' || merged) return
    const t = setTimeout(() => {
      const at = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      setMerged(at)
      log('Merged pull request', `#${prInfo.number} into main, all ${checks.length} checks green`, 'merge-bot')
      toast(`Merge bot merged #${prInfo.number} at ${at}.`, 'green')
    }, 2000)
    return () => clearTimeout(t)
  }, [allGreen, review, merged, log, toast, checks.length])

  function rerunCheck(name: string, after: () => void, detail: string) {
    setChecks((cs) => cs.map((c) => (c.name === name ? { ...c, state: 'Running', detail: 'running' } : c)))
    setTimeout(() => { setChecks((cs) => cs.map((c) => (c.name === name ? { ...c, state: 'Pass', detail } : c))); after() }, 2500)
  }

  function resolve(id: string, answer?: string) {
    setComments((cs) => cs.map((c) => (c.id === id ? { ...c, resolved: true, reply: answer ?? c.reply } : c)))
    log('Resolved review comment', `#${prInfo.number} ${id}`)
  }

  function sendToAuthor(c: ReviewComment) {
    setBusy(c.id)
    log('Sent review comment to author engine', `${c.id} to ${prInfo.author}`)
    toast(`${prInfo.author} is fixing: ${c.file} line ${c.line}.`, 'blue')
    setTimeout(() => {
      setDiff((d) => d.map((l) => (l.n === 4 ? { ...l, text: '    stages = await gather_limited(expand, runs, limit=10)  # semaphore of 10' } : l)))
      setChecks((cs) => cs.map((x) => (x.name === 'unit' ? { ...x, state: 'Running', detail: 'running' } : x)))
      setTimeout(() => setChecks((cs) => cs.map((x) => (x.name === 'unit' ? { ...x, state: 'Pass', detail: '213 passed' } : x))), 1500)
      resolve(c.id, `${prInfo.author}: fixed in b21c, semaphore of 10. ${prInfo.reviewer} re-checked: resolved.`)
      setBusy(null)
    }, 2500)
  }

  function refreshFixture(c: ReviewComment) {
    setBusy(c.id)
    log('Refreshed test fixture', 'tests/fixtures/stages.json')
    rerunCheck('contract', () => { resolve(c.id, 'Fixture refreshed; contract check passes.'); setBusy(null) }, '14 passed')
  }

  function approve() {
    setReview('approved')
    setDialog(null)
    log('Approved review', `#${prInfo.number}${note ? `: ${note}` : ''}`)
    toast(allGreen || othersGreen ? 'Review approved. The merge bot merges when every check is green.' : 'Review approved. The merge bot waits for every check to be green.', 'green')
    setNote('')
  }

  function requestChanges() {
    if (!note.trim()) return
    setReview('changes')
    setDialog(null)
    addTask({ title: `Fix #${prInfo.number}: ${note.trim()}`, assignee: prInfo.author, due: '18 Dec', column: 'To do', tag: 'Review', tagTone: 'red' })
    log('Requested changes', `#${prInfo.number}: ${note.trim()}`)
    toast(`Changes requested. A task went to ${prInfo.author}.`, 'red')
    setNote('')
  }

  const approveBlocked = !canReview ? 'Your role cannot approve reviews.' : review === 'approved' ? 'Review already approved.' : merged ? 'Already merged.' : open.length ? `Resolve or answer the ${open.length} review comment${open.length > 1 ? 's' : ''} first.` : undefined
  const waitingFor = [
    ...checks.filter((c) => c.state !== 'Pass').map((c) => `${c.name} check`),
    ...(review !== 'approved' ? ['review approval'] : []),
  ]
  const traceState = (check: string) => checkOf(check).state

  const keyFigures: KeyFigure[] = [
    {
      label: 'Checks', value: `${passCount} of ${checks.length}`, tone: allGreen ? 'green' : checks.some((c) => c.state === 'Fail') ? 'red' : 'amber',
      why: allGreen ? undefined : {
        reasons: checks.filter((c) => c.state !== 'Pass').map((c) => `${c.name}: ${c.state}, ${c.detail}`),
        facts: [{ fact: 'contract fails on tests/fixtures/stages.json, written before the stage.py fix', source: 'CI run for #412' }, { fact: 'sign runs only after every other check passes', source: 'Merge policy' }],
        rationale: 'The merge bot merges only when every check is green.',
        validation: `${prInfo.reviewer} review agrees the stage.py change is correct and the fixture is stale.`,
      },
    },
    { label: 'Coverage', value: `${prInfo.coverage}%`, tone: 'green', trend: `+${prInfo.coverageDelta} points, QX1 threshold 80%` },
    { label: 'AI review', value: `${comments.length} comments`, tone: open.length ? 'violet' : 'green', trend: `${open.length} open, by ${prInfo.reviewer}` },
    { label: 'Merge', value: merged ? 'Merged' : 'Bot only', tone: merged ? 'green' : 'blue', trend: merged ? `By merge bot at ${merged}` : 'No person can merge' },
  ]

  return (
    <Page
      code="S26"
      crumbs={[{ label: 'Develop', to: '/dev' }, { label: 'Pull requests' }, { label: `#${prInfo.number}` }]}
      actions={{
        primary: { label: review === 'approved' ? 'Review approved' : 'Approve review', onClick: () => setDialog('approve'), disabled: !!approveBlocked, reason: approveBlocked },
        secondary: [{ label: 'Explain diff', onClick: () => askAi(`Explain the diff of pull request #${prInfo.number}: concurrent expand() in pipeline.py and duration_s default in stage.py`) }],
        escalate: { label: 'Request changes', onClick: () => setDialog('changes'), disabled: !canReview || !!merged, reason: merged ? 'Already merged.' : 'Your role cannot review.' },
      }}
      keyFigures={keyFigures}
      tips={[
        'Add the semaphore before approving; the speed test passes on staging only because it has 12 runs.',
        'The contract fix on stage.py is correct; the failing check is the old test fixture. Refresh it.',
      ]}
      tipsBasis={`Tips come from the ${prInfo.reviewer} review, the CI checks and the staging data size.`}
    >
      <div className="d1-cols-pr">
        <Panel
          title={`#${prInfo.number} ${prInfo.title}, files changed 3`}
          id="diff"
          badge={<Badge tone={merged ? 'green' : review === 'changes' ? 'red' : review === 'approved' ? 'blue' : 'grey'}>{merged ? 'Merged' : review === 'changes' ? 'Changes requested' : review === 'approved' ? 'Approved' : 'Draft'}</Badge>}
        >
          <p className="muted small" style={{ marginBottom: 10 }}>
            Branch <span className="d1-mono">{prInfo.branch}</span> · packet <Link to="/build/packet">{prInfo.packet}</Link> · written by {prInfo.author}, reviewed by {prInfo.reviewer}. Each engine reviews the other's code.
          </p>
          <div className="d1-diff" role="region" aria-label="Diff">
            {diff.map((l, i) => {
              const cs = l.kind !== 'hunk' ? comments.filter((c) => c.line === l.n) : []
              return (
                <div key={i}>
                  <div className={`dl ${l.kind} ${cs.length ? 'has-comment' : ''}`}>
                    <span>{l.kind === 'hunk' ? '' : l.n}</span>
                    <span>{l.kind === 'add' ? '+ ' : l.kind === 'del' ? '- ' : ''}{l.text}<span className="sr-only">{l.kind === 'add' ? ', added' : l.kind === 'del' ? ', removed' : ''}</span></span>
                  </div>
                  {cs.map((c) => (
                    <div key={c.id} className="d1-review">
                      <AiPanel title={`${c.engine} review, line ${c.line}${c.resolved ? ', resolved' : ''}`}>
                        <p>{c.text}</p>
                        {c.reply && <p className="small" style={{ marginTop: 6 }}><strong>Reply:</strong> {c.reply}</p>}
                        {!c.resolved && canReview && !merged && (
                          <div className="btn-row" style={{ gap: 8, marginTop: 8 }}>
                            {c.id === 'C1' && <button className="btn btn-ai btn-sm" disabled={busy === c.id} onClick={() => sendToAuthor(c)}>{busy === c.id ? `${prInfo.author} fixing` : `Send to ${prInfo.author} to fix`}</button>}
                            {c.id === 'C2' && <button className="btn btn-ai btn-sm" disabled={busy === c.id} onClick={() => refreshFixture(c)}>{busy === c.id ? 'Contract re-running' : 'Refresh fixture and re-run'}</button>}
                            <button className="d1-link ai" onClick={() => { setReplying(c.id); setReply('') }}>Reply and resolve</button>
                          </div>
                        )}
                        {replying === c.id && (
                          <form className="row" style={{ gap: 8, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); if (reply.trim()) { resolve(c.id, `${user.name}: ${reply.trim()}`); setReplying(null) } }}>
                            <input className="input" aria-label={`Reply to ${c.engine} comment on line ${c.line}`} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Why this is fine, or what will change" />
                            <button type="submit" className="btn btn-secondary btn-sm" disabled={!reply.trim()}>Resolve</button>
                          </form>
                        )}
                      </AiPanel>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>

          <h3 style={{ fontSize: 15, margin: '18px 0 8px' }}>Traceability</h3>
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Requirement to test traceability</caption>
              <thead><tr><th scope="col">Requirement</th><th scope="col">Test</th><th scope="col">State</th></tr></thead>
              <tbody>
                {prTrace.map((t) => {
                  const s = traceState(t.check)
                  const label = s === 'Pass' ? 'Pass' : s === 'Fail' ? 'Failing' : s === 'Running' ? 'Running' : 'Waiting'
                  return (
                    <tr key={t.test}>
                      <td data-label="Requirement" className="primary"><Link to="/define">{t.req}</Link></td>
                      <td data-label="Test" className="d1-mono">{t.test}</td>
                      <td data-label="State"><Badge tone={checkTone[s]}>{label}</Badge></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="muted small" style={{ marginTop: 8 }}>Packet <Link to="/build/packet">{prInfo.packet}</Link>, acceptance test written first. Coverage {prInfo.coverage} per cent, up {prInfo.coverageDelta} points.</p>
        </Panel>

        <div className="d1-stack">
          <Panel title="Checks" id="checks" sub={`${passCount} of ${checks.length} green`}>
            <ul className="list-plain" aria-live="polite">
              {checks.map((c) => (
                <li key={c.name} className="list-row">
                  <span><span className="d1-mono">{c.name}</span> <span className="muted small">{c.detail}</span></span>
                  <Badge tone={checkTone[c.state]}>{c.state}</Badge>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Merge" id="merge" badge={<Badge tone={merged ? 'green' : allGreen && review === 'approved' ? 'blue' : 'grey'}>{merged ? 'Merged' : 'Bot only'}</Badge>}>
            {merged ? (
              <p>Merged into main by the merge bot at {merged}. Every check was green and the review was approved.</p>
            ) : allGreen && review === 'approved' ? (
              <p><strong>Merge is available to the merge bot.</strong> It merges within seconds.</p>
            ) : (
              <>
                <p>The merge bot merges when every check is green and the review is approved.</p>
                <p className="muted small" style={{ marginTop: 6 }}>Waiting for: {waitingFor.join(', ')}.</p>
              </>
            )}
            <div className="d1-merge">People approve the review, not the merge. There is no Merge button for {user.name} or any other person.</div>
          </Panel>
        </div>
      </div>

      <Modal open={dialog === 'approve'} title={`Approve the review of #${prInfo.number}?`} onClose={() => setDialog(null)}>
        <div className="stack">
          <p>You approve the review: the diff, the {prInfo.reviewer} comments and the traceability. You do not merge.</p>
          <p className="muted small">{allGreen || othersGreen ? 'Every check except sign is green; sign runs next, then the merge bot merges.' : `The merge bot waits for: ${checks.filter((c) => c.state !== 'Pass').map((c) => c.name).join(', ')}.`}</p>
          <Field label="Note, optional" htmlFor="pr-note">
            <textarea id="pr-note" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={approve}>Approve review</button>
            <button className="btn btn-secondary" onClick={() => setDialog(null)}>Cancel</button>
          </div>
        </div>
      </Modal>

      <Modal open={dialog === 'changes'} title={`Request changes on #${prInfo.number}`} onClose={() => setDialog(null)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); requestChanges() }}>
          <Field label="What must change" htmlFor="pr-change" error={note.trim() ? undefined : 'Say what must change.'}>
            <textarea id="pr-change" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <p className="muted small">A task goes to {prInfo.author}, the author engine, and the review returns to draft.</p>
          <div className="btn-row">
            <button type="submit" className="btn btn-danger" disabled={!note.trim()}>Request changes</button>
            <button type="button" className="btn btn-secondary" onClick={() => setDialog(null)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
