import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Page, Panel, type KeyFigure } from '../../components/ui'
import { MODES, artefacts, driftItems, fitnessRules, modelCounts, pathSteps, usePersisted, type ArchMode, type FitnessRule } from '../../data/arch1'
import type { Tone } from '../../data/mock'
import { useStore } from '../../state/store'
import '../../styles/arch1.css'

const ruleTone: Record<FitnessRule['state'], Tone> = { Passing: 'green', Failing: 'red', Warning: 'amber', None: 'green' }

/** A sample pull request that breaks the layer rule (FR-ARC-16). */
const samplePr = { id: 'PR #419', title: 'Faster task list', author: 'Claude agent, packet P-0221', rule: 'Layer rule', element: 'Web app', file: 'web/src/tasks/loadTasks.ts', detail: 'imports the PostgreSQL client and reads the tasks table directly' }

/** S09 Architecture hub: choose Manual, AI or Hybrid, follow the eight-step path, watch fitness rules and drift (FR-ARC-05, 06, 12, 16). */
export default function ArchHub() {
  const { log, toast, addTask, can } = useStore()
  const [mode, setMode] = usePersisted<ArchMode>('mode', 'Hybrid')
  const [adopted] = usePersisted<string | null>('adopted', null)
  const [driversConfirmed] = usePersisted<boolean>('driversConfirmed', false)
  const [prResult, setPrResult] = useState<null | 'running' | 'failed'>(null)
  const [driftChecked, setDriftChecked] = useState('09:40 today')
  const [issues, setIssues] = useState<Record<string, string>>({})
  const [lastSwitch, setLastSwitch] = useState<string | null>(null)

  const steps = pathSteps.map((s) => {
    if (s.n === 1) return driversConfirmed ? s : { ...s, status: 'Not confirmed', tone: 'amber' as Tone, pct: 60 }
    if (s.n === 2) return adopted ? { ...s, status: `${adopted} adopted` } : { ...s, status: 'Choose an option', tone: 'amber' as Tone, pct: 50 }
    return s
  })
  const readiness = Math.round(steps.reduce((sum, s) => sum + s.pct, 0) / steps.length)
  const notDone = steps.filter((s) => s.n < 8 && s.pct < 100)
  const driftWarnings = driftItems.filter((d) => d.state === 'Warning')

  const switchMode = (m: ArchMode) => {
    if (m === mode) return
    const from = mode
    setMode(m)
    setLastSwitch(`${from} to ${m}`)
    log('Changed architecture mode', `${from} to ${m}; kept ${modelCounts.elements} elements, ${modelCounts.decisions} decisions, ${modelCounts.comments} comments`)
    toast(`Mode is now ${m}. Every element, decision and comment is kept.`)
  }

  const runPr = () => {
    setPrResult('running')
    setTimeout(() => {
      setPrResult('failed')
      log('Fitness rules ran on pull request', `${samplePr.id}: ${samplePr.rule} broken by ${samplePr.element}`)
    }, 900)
  }

  const openIssue = (d: FitnessRule) => {
    const id = `I-${String(52 + Object.keys(issues).length).padStart(3, '0')}`
    setIssues({ ...issues, [d.name]: id })
    addTask({ title: `${id} Drift: ${d.name}, ${d.detail}`, assignee: 'JJ', due: '18 Dec', column: 'To do', tag: 'Drift', tagTone: 'red' })
    log('Opened drift issue', `${id}: ${d.name} on ${d.element}, assigned to technical reviewer`)
    toast(`${id} opened for Janet James, technical reviewer.`)
  }

  let submitBlock = ''
  if (notDone.length) submitBlock = `Steps ${notDone.map((s) => s.n).join(', ')} are not complete${steps[6].tone === 'amber' ? '; 2 decisions wait for the CEO' : ''}.`
  else if (!can('edit')) submitBlock = 'You cannot submit this architecture.'

  const keyFigures: KeyFigure[] = [
    { label: 'Mode', value: mode, tone: 'blue', trend: lastSwitch ? `Switched ${lastSwitch}` : 'Change at any step' },
    {
      label: 'Readiness', value: `${readiness}%`, tone: readiness < 100 ? 'amber' : 'green',
      why: readiness < 100 ? {
        reasons: notDone.map((s) => `Step ${s.n} ${s.name}: ${s.status}`),
        facts: notDone.map((s) => ({ fact: `${s.code} at ${s.pct}%`, source: `${s.code} ${s.name}` })),
        rationale: 'Readiness is the average completion of the eight steps. Submit for G2 opens at 100% for steps 1 to 7.',
        validation: 'The two CEO decisions on S16 are the longest wait; book them first.',
      } : undefined,
    },
    { label: 'Views', value: `${modelCounts.views} of 7`, tone: 'green', to: '/architecture/canvas' },
    { label: 'Fitness rules', value: 24, tone: prResult === 'failed' ? 'red' : 'green', trend: prResult === 'failed' ? `${samplePr.id} failed` : 'All passing on main' },
    { label: 'Drift', value: driftWarnings.length ? `${driftWarnings.length} warning` : 'None', tone: driftWarnings.length ? 'amber' : 'green', trend: `Checked ${driftChecked}` },
  ]

  return (
    <Page
      code="S09"
      crumbs={[{ label: 'Architecture' }, { label: 'Hub' }, { label: 'GACT 2.0' }]}
      title="Architecture hub"
      actions={{
        primary: { label: 'Submit for G2 review', to: '/architecture/review', disabled: !!submitBlock, reason: submitBlock, onClick: () => log('Submitted architecture for G2 review', 'GACT 2.0') },
        secondary: [
          { label: 'Open canvas', to: '/architecture/canvas' },
          { label: 'Ask AI architect', to: '/architecture/ai' },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        `${mode} suits this build: AI drafted 23 elements, you changed 5. Two decisions wait for the CEO.`,
        'Approval freezes baseline V1.0 and turns its rules into checks on every pull request.',
        driftWarnings.length ? 'Synapse media has no backup on the last release. Open an issue so the technical reviewer adds it to the backup plan.' : 'No drift on the last release.',
      ]}
    >
      <h2 className="a1-title" style={{ fontSize: 18, marginBottom: 12 }}>How do you want to architect this build?</h2>
      <div className="a1-modes" role="radiogroup" aria-label="Architecture mode">
        {MODES.map((m) => (
          <button key={m.mode} type="button" role="radio" aria-checked={mode === m.mode} className={`a1-mode ${m.mode === 'AI' ? 'ai' : ''}`} onClick={() => switchMode(m.mode)}>
            <h3>{m.mode}{mode === m.mode && <Badge tone="green">Selected</Badge>}</h3>
            <span className="a1-tag">{m.tagline}</span>
            <dl>
              <dt>You</dt><dd>{m.you}</dd>
              <dt className="ai">AI</dt><dd>{m.ai}</dd>
            </dl>
          </button>
        ))}
      </div>
      <p className="muted small" style={{ marginBottom: 'var(--gap)' }}>
        All three modes produce the same artefacts and pass the same six checks and the same G2 approval route. Switching keeps all {modelCounts.elements} elements, {modelCounts.decisions} decisions and {modelCounts.comments} comments.
      </p>

      <div className="a1-g-3">
        <Panel title="Architecture path" id="arch-path" sub={`${readiness}% ready`}>
          <ol className="list-plain">
            {steps.map((s) => (
              <li key={s.n}>
                <Link to={s.to} className="a1-step" aria-label={`Step ${s.n} ${s.name}, ${s.code}: ${s.status}`}>
                  <div className="a1-step-head"><span>{s.n} {s.name}, {s.code}</span><Badge tone={s.tone}>{s.status}</Badge></div>
                  <div className="a1-track" aria-hidden="true"><span className={`a1-fill-${s.tone}`} style={{ width: `${s.pct}%` }} /></div>
                </Link>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Fitness rules and drift" id="arch-fitness">
          <ul className="list-plain">
            {fitnessRules.map((r) => {
              const broken = prResult === 'failed' && r.name === samplePr.rule
              return (
                <li key={r.name} className="a1-row">
                  <div className="a1-grow"><div className="a1-title">{r.name}</div><div className="a1-sub">{r.detail}</div></div>
                  <Badge tone={broken ? 'red' : ruleTone[r.state]}>{broken ? `Failed on ${samplePr.id}` : r.state}</Badge>
                </li>
              )
            })}
            {driftItems.map((d) => (
              <li key={d.name} className="a1-row">
                <div className="a1-grow"><div className="a1-title">{d.name}</div><div className="a1-sub">{d.detail}</div></div>
                {d.state === 'Warning' ? (
                  issues[d.name]
                    ? <Badge tone="blue">{issues[d.name]} open</Badge>
                    : <span className="row"><Badge tone="amber">Warning</Badge><button className="btn btn-secondary btn-sm" onClick={() => openIssue(d)}>Open issue</button></span>
                ) : <Badge tone={ruleTone[d.state]}>{d.state}</Badge>}
              </li>
            ))}
          </ul>
          <div className="btn-row a1-mt">
            <button className="btn btn-secondary btn-sm" onClick={runPr} disabled={prResult === 'running'}>{prResult === 'running' ? 'Running rules...' : `Run rules on ${samplePr.id}`}</button>
            <button className="btn btn-secondary btn-sm" onClick={() => {
              const t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
              setDriftChecked(`${t} today`)
              log('Compared release with approved architecture', `2.0.0-rc2: ${driftWarnings.length} difference`)
              toast(`Release compared with the approved design: ${driftWarnings.length} difference found.`, 'blue')
            }}>Compare latest release</button>
          </div>
          {prResult === 'failed' && (
            <div className="a1-mt" role="alert">
              <Badge tone="red">{samplePr.id} checks failed</Badge>
              <p className="small a1-mt" style={{ marginTop: 8 }}><strong>{samplePr.rule}</strong> broken by element <strong>{samplePr.element}</strong>: {samplePr.file} {samplePr.detail}. Author: {samplePr.author}.</p>
            </div>
          )}
        </Panel>

        <div className="stack">
          <Panel title="Artefacts" id="arch-artefacts">
            <ul className="list-plain">
              {artefacts.map((a) => (
                <li key={a.name}>
                  <Link to={a.to} className="a1-row a1-linkrow">
                    <div className="a1-grow"><div className="a1-title">{a.name}</div><div className="a1-sub">{a.detail}</div></div>
                    <Badge tone={a.tone}>{a.badge}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          {mode === 'Manual' ? (
            <AiPanel title="AI in Manual mode">
              <p>AI runs the six checks and offers suggestions beside the canvas. It makes no change to the model unless you apply a suggestion.</p>
            </AiPanel>
          ) : (
            <AiPanel title={mode === 'AI' ? 'AI in AI mode' : 'AI in Hybrid mode'}>
              <p>{mode === 'AI' ? 'AI generated options A, B and C on S11. Nothing is adopted until a person chooses.' : 'AI drafted 23 elements from option A; you changed 5. AI keeps checking and proposes fixes; each fix waits for you.'}</p>
            </AiPanel>
          )}
        </div>
      </div>
    </Page>
  )
}
