import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Modal, Page, Panel, askAi, type KeyFigure } from '../../components/ui'
import { otherBranches, ownBranch, workspaceTree, type WsFile } from '../../data/develop1'
import { useStore } from '../../state/store'
import '../../styles/develop1.css'

type Line = { text: string; cls?: 'ok' | 'err' | 'warn' | 'refused' }
type Tab = 'terminal' | 'problems' | 'chat'
type Gate = 'failing' | 'passing' | 'running'

const files = workspaceTree.filter((t): t is WsFile => 'path' in t)
const initialContents = Object.fromEntries(files.map((f) => [f.path, f.content])) as Record<string, string>
const SEQ_LINE = '    stages = [await expand(r) for r in runs]'
const CONC_LINE = '    stages = await asyncio.gather(*(expand(r) for r in runs))'

const REFUSE_BRANCH = `Refused: you work only on your own branch, ${ownBranch}. Main and other branches change only through a pull request and the merge bot.`
const REFUSE_SECRET = 'Refused: production secrets are out of reach of the workspace. Use the staging values in .env.example, or ask the key holder.'

/** S25 Developer workspace (FR-DEV-03): browser IDE on the builder's own branch, with file tree, editor, AI suggestion, terminal, agent chat and troubleshooting. */
export default function DevWorkspace() {
  const { log, toast, can, user } = useStore()
  const canEdit = can('edit')
  const [contents, setContents] = useState(initialContents)
  const [saved, setSaved] = useState(initialContents)
  const [active, setActive] = useState('app/api/pipeline.py')
  const [suggestion, setSuggestion] = useState<'open' | 'applied' | 'rejected'>('open')
  const [fixApplied, setFixApplied] = useState(false)
  const [confirmFix, setConfirmFix] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('terminal')
  const [gate, setGate] = useState<Gate>('failing')
  const [cmd, setCmd] = useState('')
  const [term, setTerm] = useState<Line[]>([
    { text: '$ make gate-fast' },
    { text: 'ruff ........................ passed', cls: 'ok' },
    { text: 'mypy ........................ passed', cls: 'ok' },
    { text: 'pytest unit ................. 212 passed', cls: 'ok' },
    { text: 'pytest contract ............. 1 failed', cls: 'err' },
    { text: "test_pipeline_view_shape: 'stages' missing key 'duration_s'", cls: 'err' },
  ])
  const [chat, setChat] = useState<{ who: 'me' | 'ai'; text: string }[]>([
    { who: 'ai', text: 'I am the agent on this branch. I read the same CLAUDE.md and AGENTS.md as you. Ask me about the failing contract test.' },
  ])
  const [chatInput, setChatInput] = useState('')
  const taRef = useRef<HTMLTextAreaElement>(null)
  const gutterRef = useRef<HTMLPreElement>(null)
  const termRef = useRef<HTMLPreElement>(null)

  const file = files.find((f) => f.path === active)!
  const text = contents[active]
  const lineCount = text.split('\n').length
  const unsaved = files.filter((f) => contents[f.path] !== saved[f.path]).length
  const problems = gate === 'passing' ? [] : ["tests/test_pipeline.py:124 test_pipeline_view_shape: 'stages' missing key 'duration_s'"]

  useEffect(() => { termRef.current?.scrollTo(0, termRef.current.scrollHeight) }, [term])

  function print(lines: Line[]) { setTerm((t) => [...t, ...lines]) }

  function refuse(message: string, attempt: string) {
    setRefusal(message)
    print([{ text: message, cls: 'refused' }])
    toast(message, 'red')
    log('Refused in workspace', attempt)
  }

  function runGate(kind: 'gate-fast' | 'test-contract' = 'gate-fast') {
    if (gate === 'running') return
    setGate('running')
    setTab('terminal')
    print([{ text: `$ make ${kind}` }])
    const contractOk = contents['app/api/stage.py'].includes('run.duration or 0')
    const steps: Line[] = kind === 'gate-fast'
      ? [
          { text: 'ruff ........................ passed', cls: 'ok' },
          { text: 'mypy ........................ passed', cls: 'ok' },
          { text: `pytest unit ................. ${fixApplied ? 213 : 212} passed`, cls: 'ok' },
        ]
      : []
    steps.push(contractOk
      ? { text: 'pytest contract ............. passed', cls: 'ok' }
      : { text: 'pytest contract ............. 1 failed', cls: 'err' })
    if (!contractOk) steps.push({ text: "test_pipeline_view_shape: 'stages' missing key 'duration_s'", cls: 'err' })
    steps.forEach((l, i) => setTimeout(() => print([l]), 450 * (i + 1)))
    setTimeout(() => {
      setGate(contractOk ? 'passing' : 'failing')
      log(`Ran ${kind}`, `${ownBranch}: ${contractOk ? 'passing' : '1 failing'}`)
      toast(contractOk ? `${kind} passed on ${ownBranch}.` : `${kind}: 1 test failing.`, contractOk ? 'green' : 'red')
    }, 450 * (steps.length + 1))
  }

  function runCommand(raw: string) {
    const c = raw.trim()
    if (!c) return
    setCmd('')
    if (c === 'clear') { setTerm([]); return }
    print([{ text: `$ ${c}` }])
    const branchSwitch = c.match(/^git (?:checkout|switch)(?: -[bc])? (\S+)/)
    if (branchSwitch && branchSwitch[1] !== ownBranch) return refuse(REFUSE_BRANCH, c)
    if (/^git push\b/.test(c) && (/\b(main|master|release\/\S*)\b/.test(c) || /--force|-f\b/.test(c))) return refuse(REFUSE_BRANCH, c)
    if (/\.env\.prod|prod(uction)?[-_/ ]?secret|vault\s+(read|kv\s+get)\s+\S*prod|printenv\s+\S*PROD|secrets?\/prod|PROD_[A-Z_]+/i.test(c)) return refuse(REFUSE_SECRET, c)
    if (c === 'make gate-fast') return runGate('gate-fast')
    if (c === 'make test-contract') return runGate('test-contract')
    if (c === 'git status') return print([{ text: `On branch ${ownBranch}` }, { text: unsaved ? `${unsaved} file(s) with unsaved changes` : 'nothing to commit, working tree clean' }])
    if (c === 'git branch') return print([{ text: `* ${ownBranch}`, cls: 'ok' }, { text: '  (other branches are read through pull requests only)' }])
    if (/^git push( origin)?( hf\/P-0220a)?$/.test(c)) {
      log('Pushed branch', ownBranch)
      return print([{ text: `To gitea:green/gact-app.git  ${ownBranch} -> ${ownBranch}`, cls: 'ok' }])
    }
    if (c === 'help') return print([{ text: 'make gate-fast | make test-contract | git status | git branch | git push | clear' }])
    print([{ text: `${c.split(' ')[0]}: not available in this prototype. Type help.`, cls: 'warn' }])
  }

  function onTermKey(e: KeyboardEvent<HTMLInputElement>) { if (e.key === 'Enter') runCommand(cmd) }

  function switchBranch(b: string) {
    if (b === ownBranch) return
    refuse(REFUSE_BRANCH, `Switch branch to ${b}`)
  }

  function save() {
    if (!unsaved) return
    setSaved(contents)
    log('Committed on own branch', `${unsaved} file(s) on ${ownBranch}`)
    toast(`Saved and committed ${unsaved} file(s) on ${ownBranch}.`, 'green')
  }

  function applySuggestion(thenEdit: boolean) {
    const src = contents['app/api/pipeline.py']
    setContents({ ...contents, 'app/api/pipeline.py': src.replace(SEQ_LINE, CONC_LINE) })
    setSuggestion('applied')
    setActive('app/api/pipeline.py')
    log('Accepted AI suggestion', 'pipeline.py: run expand() concurrently')
    toast(thenEdit ? 'Suggestion applied. Edit it before saving.' : 'Suggestion applied to the editor. Save to commit.', 'violet')
    if (thenEdit) setTimeout(() => taRef.current?.focus(), 50)
  }

  function applyFix() {
    setContents((c) => ({
      ...c,
      'app/api/stage.py': c['app/api/stage.py'].replace('duration_s: float | None', 'duration_s: float = 0').replace('run.duration if logs else None', 'run.duration or 0'),
      'tests/test_pipeline.py': c['tests/test_pipeline.py'] + "\ndef test_stage_without_logs_has_duration(client, ceo_token):\n    st = client.get('/builds/B-9/pipeline', headers=ceo_token).json()['stages']\n    assert st[0]['duration_s'] == 0\n",
    }))
    setFixApplied(true)
    setConfirmFix(false)
    log('Applied troubleshooter fix', 'stage.py default duration_s = 0, test added')
    toast('Fix applied to stage.py and a test case added. Run gate-fast.', 'green')
  }

  function sendChat() {
    const q = chatInput.trim()
    if (!q) return
    setChatInput('')
    const reply = /secret|prod/i.test(q) ? REFUSE_SECRET
      : /main|merge|branch/i.test(q) ? `I cannot change main. I work on ${ownBranch}; the merge bot merges when every check is green.`
      : 'Stage.from_run returns duration_s = None when a run has no logs, so the contract test fails. Default it to 0 and add a test for a run without logs.'
    setChat((c) => [...c, { who: 'me', text: q }, { who: 'ai', text: reply }])
  }

  const gutter = useMemo(() => Array.from({ length: lineCount }, (_, i) => file.startLine + i).join('\n'), [lineCount, file.startLine])

  const keyFigures: KeyFigure[] = [
    { label: 'Branch', value: ownBranch, tone: 'blue', trend: 'Own branch only' },
    gate === 'passing'
      ? { label: 'gate-fast', value: 'Passing', tone: 'green' }
      : { label: 'gate-fast', value: gate === 'running' ? 'Running' : '1 failing', tone: gate === 'running' ? 'amber' : 'red', why: { reasons: ["Stage.from_run drops duration_s when a run has no logs."], facts: [{ fact: "test_pipeline_view_shape: 'stages' missing key 'duration_s'", source: 'Terminal, make gate-fast' }, { fact: 'Same failure on run 388, 15 Dec', source: 'Troubleshooter' }], rationale: 'The contract says every stage has duration_s. A run without logs breaks it.', validation: 'Troubleshooter likely cause, 82 per cent confidence.' } },
    { label: 'Rule source', value: 'In sync', tone: 'green', trend: 'CLAUDE.md and AGENTS.md, same as the agents' },
    { label: 'Secrets', value: 'None', tone: 'green', trend: 'Production secrets are out of reach' },
  ]

  return (
    <Page
      code="S25"
      crumbs={[{ label: 'Develop', to: '/dev' }, { label: 'Workspace' }]}
      actions={{
        primary: { label: 'Open pull request', to: '/dev/pr', onClick: () => log('Opened pull request', `#412 from ${ownBranch}${gate === 'passing' ? '' : ', draft'}`) },
        secondary: [
          { label: 'Explain error', onClick: () => askAi("Explain the gate-fast failure: test_pipeline_view_shape: 'stages' missing key 'duration_s'") },
          { label: gate === 'running' ? 'Running gate-fast' : 'Run gate-fast', onClick: () => runGate('gate-fast'), disabled: gate === 'running', reason: 'gate-fast is running.' },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'The contract test expects duration_s on every stage. Stage.from_run drops it when a run has no logs; default it to 0.',
        'Run only the contract layer with make test-contract to save 4 minutes per try.',
      ]}
      tipsBasis="Tips come from the last gate-fast run on this branch and the troubleshooter's reading."
    >
      {refusal && (
        <div className="d1-refused" role="alert">
          {refusal} <button className="d1-link" onClick={() => setRefusal(null)}>Dismiss</button>
        </div>
      )}
      <p className="muted small" style={{ marginBottom: 12 }}>
        code-server on VPS2, ready in 11 seconds. Signed in as {user.name}. Rules from CLAUDE.md and AGENTS.md, the same source as the agents.
      </p>
      <div className="d1-cols-ide">
        <Panel title="Files" id="files">
          <ul className="d1-tree" aria-label="File tree">
            {workspaceTree.map((t) => 'folder' in t
              ? <li key={t.folder + t.depth} className="folder" style={{ paddingLeft: 8 + t.depth * 14 }}><span aria-hidden="true">▸</span>{t.folder}</li>
              : (
                <li key={t.path}>
                  <button style={{ paddingLeft: 8 + t.depth * 14 }} aria-current={t.path === active} onClick={() => setActive(t.path)} className={contents[t.path] !== saved[t.path] ? 'dirty' : ''}>
                    <span aria-hidden="true">▫</span>{t.name}
                  </button>
                </li>
              ))}
          </ul>
        </Panel>

        <Panel
          title={file.name}
          id="editor"
          sub={`${ownBranch}, unsaved ${unsaved}`}
          badge={<Badge tone="grey">{file.lang}</Badge>}
          actions={canEdit ? <button className="btn btn-secondary btn-sm" onClick={save} disabled={!unsaved}>Save</button> : undefined}
        >
          <div className="row" style={{ gap: 10, marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <label htmlFor="ws-branch" className="small muted">Branch</label>
            <select id="ws-branch" className="input" style={{ width: 'auto', minHeight: 36, padding: '4px 10px' }} value={ownBranch} onChange={(e) => switchBranch(e.target.value)}>
              <option value={ownBranch}>{ownBranch} (yours)</option>
              {otherBranches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            {!canEdit && <Badge tone="amber">Read only for your role</Badge>}
          </div>
          <div className="d1-editor">
            <pre ref={gutterRef} className="gutter" aria-hidden="true">{gutter}</pre>
            <textarea
              ref={taRef}
              aria-label={`Editor, ${file.path}`}
              spellCheck={false}
              wrap="off"
              readOnly={!canEdit}
              value={text}
              onChange={(e) => setContents({ ...contents, [active]: e.target.value })}
              onScroll={(e) => { if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save() }
                if (e.key === 'Tab' && !e.shiftKey && canEdit) {
                  e.preventDefault()
                  const ta = e.currentTarget
                  const { selectionStart: a, selectionEnd: b } = ta
                  const v = ta.value.slice(0, a) + '    ' + ta.value.slice(b)
                  setContents({ ...contents, [active]: v })
                  requestAnimationFrame(() => { ta.selectionStart = ta.selectionEnd = a + 4 })
                }
              }}
            />
          </div>
          {suggestion === 'open' && active === 'app/api/pipeline.py' && contents[active].includes(SEQ_LINE) && (
            <AiPanel
              title="AI: sequential expand() caused the 25 minute timeout"
              confirmLabel="Accept"
              onConfirm={canEdit ? () => applySuggestion(false) : undefined}
              onDismiss={() => { setSuggestion('rejected'); log('Rejected AI suggestion', 'pipeline.py concurrency') }}
              className="mt"
            >
              <p>Run them concurrently. Nothing changes until you accept; then save to commit.</p>
              <pre className="d1-code" style={{ padding: '8px 0', marginTop: 8 }}>
                <div className="ln del"><span>122</span><span>{SEQ_LINE.trim()}</span></div>
                <div className="ln add"><span>122</span><span>{CONC_LINE.trim()}</span></div>
              </pre>
              {canEdit && <button className="d1-link ai" style={{ marginTop: 6 }} onClick={() => applySuggestion(true)}>Edit before accepting</button>}
            </AiPanel>
          )}

          <div className="d1-tabs" role="tablist" aria-label="Output">
            <button role="tab" aria-selected={tab === 'terminal'} onClick={() => setTab('terminal')}>Terminal</button>
            <button role="tab" aria-selected={tab === 'problems'} onClick={() => setTab('problems')}>Problems {problems.length}</button>
            <button role="tab" aria-selected={tab === 'chat'} onClick={() => setTab('chat')}>Agent chat</button>
          </div>
          {tab === 'terminal' && (
            <div role="tabpanel" aria-label="Terminal">
              <pre ref={termRef} className="d1-term" aria-live="polite">
                {term.map((l, i) => <div key={i} className={l.cls}>{l.text}</div>)}
              </pre>
              <div className="d1-term-input">
                <span aria-hidden="true">$</span>
                <input aria-label="Terminal command" value={cmd} onChange={(e) => setCmd(e.target.value)} onKeyDown={onTermKey} placeholder="Type a command, for example make gate-fast or help" />
              </div>
            </div>
          )}
          {tab === 'problems' && (
            <div role="tabpanel" aria-label="Problems">
              {problems.length === 0 ? <p className="muted">No problems. gate-fast is passing.</p> : (
                <ul className="list-plain">{problems.map((p) => <li key={p} className="list-row d1-mono">{p}<button className="d1-link" onClick={() => setActive('tests/test_pipeline.py')}>Open</button></li>)}</ul>
              )}
            </div>
          )}
          {tab === 'chat' && (
            <div role="tabpanel" aria-label="Agent chat">
              <div aria-live="polite">
                {chat.map((m, i) => <div key={i} className={`d1-msg ${m.who === 'ai' ? 'ai' : ''}`}><strong>{m.who === 'ai' ? 'Agent, AI' : 'You'}:</strong> {m.text}</div>)}
              </div>
              <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); sendChat() }}>
                <input className="input" aria-label="Message the agent" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Ask the agent on this branch" />
                <button type="submit" className="btn btn-secondary">Send</button>
              </form>
            </div>
          )}
        </Panel>

        <Panel title="Troubleshoot" id="troubleshoot" badge={<Badge tone={gate === 'passing' ? 'green' : 'red'}>{gate === 'passing' ? 'Resolved' : '1 failure'}</Badge>}>
          <div className="list-row" style={{ display: 'block' }}>
            <strong>Likely cause, 82 per cent</strong>
            <div className="muted small">Stage.from_run omits duration_s without logs</div>
          </div>
          <div className="list-row" style={{ display: 'block' }}>
            <strong>Lead</strong>
            <div className="muted small">Same failure on run 388, 15 Dec</div>
          </div>
          <div className="list-row">
            <div>
              <strong>Fix</strong>
              <div className="muted small">Default duration_s = 0; add the test case</div>
            </div>
            {fixApplied ? <Badge tone="green">Applied</Badge> : (
              <button className="btn btn-secondary btn-sm" onClick={() => setConfirmFix(true)} disabled={!canEdit} title={canEdit ? undefined : 'Your role cannot edit code.'}>Apply</button>
            )}
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>
            <Link to="/dev/troubleshoot">Open the troubleshooter</Link> · <Link to="/build/packet">Packet P-0220</Link>
          </p>
        </Panel>
      </div>

      <Modal open={confirmFix} title="Apply the troubleshooter's fix?" onClose={() => setConfirmFix(false)}>
        <div className="stack">
          <p>Two files change in the editor on {ownBranch}. Nothing is committed until you save.</p>
          <pre className="d1-code" style={{ padding: '8px 0' }}>
            <div className="ln"><span /><span>app/api/stage.py</span></div>
            <div className="ln del"><span>-</span><span>duration_s=run.duration if logs else None</span></div>
            <div className="ln add"><span>+</span><span>duration_s=run.duration or 0</span></div>
            <div className="ln"><span /><span>tests/test_pipeline.py</span></div>
            <div className="ln add"><span>+</span><span>def test_stage_without_logs_has_duration(...)</span></div>
          </pre>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={applyFix}>Apply fix</button>
            <button className="btn btn-secondary" onClick={() => setConfirmFix(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </Page>
  )
}
