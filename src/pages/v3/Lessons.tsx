import { useEffect, useMemo, useState } from 'react'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import {
  AI_LESSON_DRAFTS, CURRENT, MENTIONABLE, SCOPES, SEED_LESSONS, SEED_RCA_ISSUES, SEED_SOLUTIONS, inScope,
  type Lesson, type RcaIssue, type ScopeLevel, type Solution,
} from '../../data/design'
import { useStore } from '../../state/store'
import '../../styles/design.css'

function usePersisted<T>(key: string, seed: T): [T, (v: T | ((p: T) => T)) => void] {
  const [v, setV] = useState<T>(() => { try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : seed } catch { return seed } })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage unavailable */ } }, [key, v])
  return [v, setV]
}

type Draft = Omit<Lesson, 'id' | 'state'> & { key: string }
const stateTone = (s: RcaIssue['state']) => (s === 'Closed' ? 'green' : s === 'Closing' ? 'blue' : 'amber')

/** S55 Solutions and lessons learnt (FR-REG-03, 04): records at every level, solutions library, AI-proposed lessons a person confirms. */
export default function Lessons() {
  const { log, toast, issues, updateIssue } = useStore()
  const [scope, setScope] = useState<ScopeLevel>('project')
  const [lessons, setLessons] = usePersisted<Lesson[]>('gact.lessons', SEED_LESSONS)
  const [solutions, setSolutions] = usePersisted<Solution[]>('gact.solutions', SEED_SOLUTIONS)
  const [records, setRecords] = usePersisted<RcaIssue[]>('gact.rcaIssues', SEED_RCA_ISSUES)
  const [selected, setSelected] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [confirming, setConfirming] = useState<Lesson | null>(null)
  const [cAction, setCAction] = useState('')
  const [cOwner, setCOwner] = useState('')
  const [closing, setClosing] = useState<RcaIssue | null>(null)
  const [solText, setSolText] = useState('')
  const [evidence, setEvidence] = useState('')
  const [closeError, setCloseError] = useState('')
  const [query, setQuery] = useState('')

  // Register issues from the store belong to the current build and roll up with it.
  const storeRecords: RcaIssue[] = issues.map((i) => ({
    id: i.id, title: i.issue, detail: `Owner ${i.owner}, ${i.due}`, kind: 'Issue', state: i.state === 'Closed' ? 'Closed' : 'Open', owner: i.owner, project: CURRENT.project, build: CURRENT.build,
  }))
  const allRecords = [...records, ...storeRecords]
  const sLessons = inScope(lessons, scope)
  const sSolutions = inScope(solutions, scope)
  const sRecords = inScope(allRecords, scope)
  const toConfirm = sLessons.filter((l) => l.state === 'To confirm')
  const selectedLesson = lessons.find((l) => l.id === selected && l.state === 'To confirm') ?? null
  const scopeName = scope === 'programme' ? 'GREEN DigitALL' : scope === 'project' ? CURRENT.project : CURRENT.build

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return sSolutions
    return sSolutions.filter((s) => `${s.problem} ${s.solution} ${s.evidence} ${s.builds}`.toLowerCase().includes(q))
  }, [query, sSolutions])
  const lessonHits = query.trim() ? lessons.filter((l) => l.state === 'Confirmed' && `${l.lesson} ${l.pattern} ${l.action}`.toLowerCase().includes(query.trim().toLowerCase())) : []

  function propose() {
    const existing = new Set([...lessons.map((l) => l.lesson), ...drafts.map((d) => d.lesson)])
    const fresh = AI_LESSON_DRAFTS.filter((d) => !existing.has(d.lesson)).map((d, i) => ({ ...d, key: `d${Date.now()}${i}` }))
    if (!fresh.length) { toast('AI has no new lessons from the records in this scope.', 'violet'); return }
    setDrafts((list) => [...list, ...fresh])
    log('AI proposed lessons', `${fresh.length} from gates, RCAs and issues in ${scopeName}`)
    toast(`AI proposed ${fresh.length} lessons. A person confirms each one.`, 'violet')
  }
  function acceptDraft(d: Draft) {
    const id = `L-${String(Math.max(...lessons.map((l) => Number(l.id.slice(2)) || 0)) + 1).padStart(3, '0')}`
    const { key: _key, ...rest } = d
    void _key
    const lesson: Lesson = { ...rest, id, state: 'To confirm' }
    setLessons((list) => [lesson, ...list])
    setDrafts((list) => list.filter((x) => x.key !== d.key))
    setSelected(id)
    log('Added AI lesson for confirmation', `${id} ${d.lesson}`)
    openConfirm(lesson)
  }
  function openConfirm(l: Lesson) {
    setConfirming(l)
    setCAction(l.action)
    setCOwner(l.owner)
  }
  function confirm() {
    if (!confirming || !cAction.trim() || !cOwner) return
    setLessons((list) => list.map((l) => (l.id === confirming.id ? { ...l, action: cAction.trim(), owner: cOwner, state: 'Confirmed' } : l)))
    log('Confirmed lesson', `${confirming.id} ${confirming.lesson}, action owner ${cOwner}`)
    toast(`${confirming.id} confirmed. It now returns as an AI tip on later builds that show "${confirming.pattern}".`)
    setConfirming(null)
    setSelected(null)
  }
  function openClose(r: RcaIssue) {
    setClosing(r)
    setSolText('')
    setEvidence('')
    setCloseError('')
  }
  function closeRecord() {
    if (!closing) return
    if (solText.trim().length < 5 || evidence.trim().length < 3) { setCloseError('Closing needs a solution and the evidence that it worked.'); return }
    const sol: Solution = {
      id: `SOL-${String(Math.max(...solutions.map((s) => Number(s.id.slice(4)) || 0)) + 1).padStart(3, '0')}`,
      problem: closing.title, solution: solText.trim(), evidence: evidence.trim(), builds: closing.project.split(' ')[0], reused: 0, project: closing.project, build: closing.build,
    }
    setSolutions((list) => [sol, ...list])
    if (records.some((r) => r.id === closing.id)) setRecords((list) => list.map((r) => (r.id === closing.id ? { ...r, state: 'Closed', detail: `Closed with ${sol.id}` } : r)))
    else updateIssue(closing.id, { state: 'Closed', tone: 'green' })
    log(`Closed ${closing.kind}`, `${closing.id} with ${sol.id}`)
    // FR-REG-04: closing an RCA or issue makes AI propose a lesson from it.
    setDrafts((list) => [...list, { key: `d${Date.now()}`, lesson: `Prevent: ${closing.title.toLowerCase()}`, from: closing.id, action: solText.trim(), owner: closing.owner, project: closing.project, build: closing.build, pattern: closing.title.toLowerCase() }])
    toast(`${closing.id} closed. ${sol.id} added to the solutions library; AI proposed a lesson from it.`)
    setClosing(null)
  }
  function promote(s: Solution) {
    log('Promoted solution to build template', `${s.id} ${s.problem}`)
    toast(`${s.id} added to the build template. New builds start with it.`)
  }

  const openRecords = sRecords.filter((r) => r.state !== 'Closed')
  const rcas = sRecords.filter((r) => r.kind === 'RCA')
  const iss = sRecords.filter((r) => r.kind === 'Issue')
  const topSol = [...sSolutions].sort((a, b) => b.reused - a.reused)[0]
  const keyFigures: KeyFigure[] = [
    { label: 'RCAs', value: rcas.length, tone: rcas.some((r) => r.state !== 'Closed') ? 'amber' : 'green', trend: `${rcas.filter((r) => r.state !== 'Closed').length} not closed` },
    { label: 'Issues', value: iss.length, tone: iss.some((r) => r.state === 'Open') ? 'amber' : 'green', trend: `${iss.filter((r) => r.state === 'Open').length} open`, ...(iss.some((r) => r.state === 'Open') ? { why: { reasons: iss.filter((r) => r.state === 'Open').map((r) => `${r.id} ${r.title}`), facts: [{ fact: `${iss.filter((r) => r.state === 'Open').length} open issues in ${scopeName}`, source: 'Issue tracker, S55' }], rationale: 'Open issues close only with a solution and evidence.', validation: 'Counted from the issue records in this scope.' } } : {}) },
    { label: 'Solutions', value: sSolutions.length, tone: 'green', trend: `${sSolutions.reduce((s, x) => s + x.reused, 0)} reuses` },
    { label: 'Lessons', value: sLessons.length, tone: toConfirm.length ? 'amber' : 'blue', trend: `${toConfirm.length} to confirm` },
  ]
  const tips = [
    toConfirm.length
      ? `${toConfirm.length} lesson${toConfirm.length > 1 ? 's wait' : ' waits'} for confirmation. AI drafted ${toConfirm.length > 1 ? 'them' : 'it'} from ${toConfirm.map((l) => l.from).join(' and ')}; confirm or edit ${toConfirm.length > 1 ? 'them' : 'it'}.`
      : 'Every lesson in this scope is confirmed. Propose lessons drafts new ones from gates, RCAs and releases.',
    topSol ? `The ${topSol.problem.toLowerCase()} solution was reused ${topSol.reused} times. Promote it to the build template so new builds start with it.` : 'Close an issue with a solution and evidence to start the library.',
  ]

  return (
    <Page
      code="S55"
      title="Solutions and lessons learnt"
      crumbs={[{ label: 'Control', to: '/registers' }, { label: 'Solutions and lessons' }]}
      actions={{
        primary: { label: 'Confirm lesson', onClick: () => selectedLesson && openConfirm(selectedLesson), disabled: !selectedLesson, reason: 'Select a lesson marked To confirm first.' },
        secondary: [{ label: 'Propose lessons', onClick: propose }],
      }}
      keyFigures={keyFigures}
      tips={tips}
      tipsBasis="Tips come from the lessons waiting for confirmation and how often each solution was reused."
    >
      <div className="v3-scope">
        <div className="row" role="radiogroup" aria-label="Scope">
          {(Object.keys(SCOPES) as ScopeLevel[]).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={scope === s} className={`v3-tool ${scope === s ? 'on' : ''}`} onClick={() => setScope(s)}>{SCOPES[s]}</button>
          ))}
        </div>
        <span className="muted small">Rolls up from build to project to programme</span>
      </div>

      <div className="v3-grid v3-lessons">
        <div className="stack">
          <Panel id="s55-lessons" title="Lessons learnt" sub={scopeName}>
            <DataTable
              caption="Lessons learnt"
              rows={sLessons}
              rowKey={(l) => l.id}
              selectedKey={selected ?? undefined}
              onRowClick={(l) => setSelected(l.id)}
              columns={[
                { key: 'lesson', header: 'Lesson', primary: true, render: (l) => <>{l.lesson}{l.state === 'Confirmed' && <div className="v3-feeds">Feeds AI tips and the troubleshooter</div>}</> },
                { key: 'from', header: 'From', render: (l) => l.from },
                { key: 'action', header: 'Action for next time', render: (l) => l.action },
                { key: 'owner', header: 'Owner', render: (l) => l.owner },
                ...(scope !== 'build' ? [{ key: 'build', header: 'Build', render: (l: Lesson) => `${l.project} ${l.build}` }] : []),
                { key: 'state', header: 'State', render: (l) => <Badge tone={l.state === 'Confirmed' ? 'green' : 'blue'}>{l.state}</Badge> },
              ]}
            />
            {selectedLesson && <p className="muted small mt">{selectedLesson.id} selected. Confirm lesson sets its action and owner.</p>}
          </Panel>

          <Panel id="s55-solutions" title="Solutions library" sub={`${sSolutions.length} in ${scopeName}`}>
            <Field label="Search, as the troubleshooter does" htmlFor="s55-q">
              <input id="s55-q" className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="For example timeout, disk, mirror" />
            </Field>
            <div className="mt">
              <DataTable
                caption="Solutions library"
                rows={matches}
                rowKey={(s) => s.id}
                columns={[
                  { key: 'problem', header: 'Problem', primary: true, render: (s) => s.problem },
                  { key: 'solution', header: 'Solution', render: (s) => s.solution },
                  { key: 'evidence', header: 'Evidence', render: (s) => s.evidence },
                  { key: 'builds', header: 'Builds', render: (s) => s.builds },
                  { key: 'reused', header: 'Reused', render: (s) => s.reused },
                  { key: 'act', header: 'Template', render: (s) => s.reused >= 2 ? <button className="link-btn" onClick={() => promote(s)}>Promote</button> : <span className="muted small">Offered by troubleshooter</span> },
                ]}
              />
            </div>
            {matches.length === 0 && <p className="muted">No solution matches. Close an issue with a solution and evidence to add one.</p>}
            {lessonHits.length > 0 && (
              <AiPanel title="The troubleshooter would also offer">
                {lessonHits.map((l) => <p key={l.id} style={{ margin: 0 }}>{l.id} {l.lesson}: {l.action} ({l.owner})</p>)}
              </AiPanel>
            )}
          </Panel>
        </div>

        <div className="stack">
          {drafts.length > 0 && (
            <AiPanel title={`AI proposes ${drafts.length} lesson${drafts.length > 1 ? 's' : ''}`} onDismiss={() => { setDrafts([]); log('Dismissed AI lesson proposals', scopeName) }}>
              {drafts.map((d) => (
                <div key={d.key} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <span><strong>{d.lesson}</strong><br /><span className="small">From {d.from}. Action: {d.action}. Owner: {d.owner}.</span></span>
                  <span className="row" style={{ flexWrap: 'nowrap' }}>
                    <button className="btn btn-ai btn-sm" onClick={() => acceptDraft(d)}>Review and confirm</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setDrafts((l) => l.filter((x) => x.key !== d.key))} aria-label={`Dismiss ${d.lesson}`}>Dismiss</button>
                  </span>
                </div>
              ))}
              <p className="muted small">AI drafts from gates passed, RCAs closed, releases and close-outs. Nothing is a lesson until a person confirms it.</p>
            </AiPanel>
          )}

          <Panel id="s55-records" title={`RCAs and issues, this ${scope}`} sub={`${openRecords.length} open`}>
            <ul className="list-plain">
              {sRecords.map((r) => (
                <li key={r.id} className="list-row" style={{ alignItems: 'flex-start' }}>
                  <span>
                    <strong>{r.id} {r.title}</strong>
                    <br /><span className="muted small">{r.detail}{scope !== 'build' ? `, ${r.project} ${r.build}` : ''}</span>
                  </span>
                  <span className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
                    <Badge tone={stateTone(r.state)}>{r.state}</Badge>
                    {r.state !== 'Closed' && <button className="link-btn" onClick={() => openClose(r)}>Close with solution</button>}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel id="s55-feeds" title="Returns on later builds">
            <p className="muted small" style={{ marginTop: 0 }}>Confirmed lessons and solutions come back as AI tips and in the troubleshooter when a later build shows the same pattern.</p>
            <ul className="list-plain">
              {lessons.filter((l) => l.state === 'Confirmed').slice(0, 5).map((l) => (
                <li key={l.id} className="list-row"><span>{l.lesson}</span><span className="v3-feeds">Pattern: {l.pattern}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Modal open={confirming !== null} title={`Confirm ${confirming?.id ?? ''}`} onClose={() => setConfirming(null)}>
        {confirming && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); confirm() }}>
            <p style={{ margin: 0 }}><strong>{confirming.lesson}</strong><br /><span className="muted small">From {confirming.from}</span></p>
            <Field label="Action for next time" htmlFor="c-action" error={cAction.trim() ? undefined : 'A confirmed lesson needs an action.'}>
              <input id="c-action" className="input" value={cAction} onChange={(e) => setCAction(e.target.value)} />
            </Field>
            <Field label="Owner" htmlFor="c-owner">
              <select id="c-owner" className="input" value={cOwner} onChange={(e) => setCOwner(e.target.value)}>
                {MENTIONABLE.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
            <p className="muted small" style={{ margin: 0 }}>Once confirmed, it appears as an AI tip on later builds with the pattern "{confirming.pattern}".</p>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary" disabled={!cAction.trim()}>Confirm lesson</button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirming(null)}>Cancel</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={closing !== null} title={`Close ${closing?.id ?? ''}`} onClose={() => setClosing(null)}>
        {closing && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); closeRecord() }}>
            <p style={{ margin: 0 }}>{closing.title}. Closing needs a solution with evidence; the solution then joins the library and the troubleshooter.</p>
            <Field label="Solution" htmlFor="cl-sol"><input id="cl-sol" className="input" value={solText} onChange={(e) => setSolText(e.target.value)} /></Field>
            <Field label="Evidence it worked" htmlFor="cl-ev" error={closeError || undefined}><input id="cl-ev" className="input" value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="For example 0 errors in 24 h" /></Field>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary">Close with solution</button>
              <button type="button" className="btn btn-secondary" onClick={() => setClosing(null)}>Cancel</button>
            </div>
          </form>
        )}
      </Modal>
    </Page>
  )
}
