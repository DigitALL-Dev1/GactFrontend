import { useEffect, useMemo, useRef, useState } from 'react'
import { AiPanel, Badge, DataTable, Modal, Page, Panel, askAi, type KeyFigure } from '../../components/ui'
import { coverageModules, HEAD_COMMIT, QX1_THRESHOLD, testCases, testLayers, type TestCase, type TestLayer, type TestResult } from '../../data/develop2'
import { useStore } from '../../state/store'
import '../../styles/develop2.css'

/** A test that both passed and failed on one commit is flaky (FR-DEV-06). */
function isFlaky(t: TestCase) {
  const byCommit = new Map<string, Set<TestResult>>()
  t.runs.forEach((r) => {
    const s = byCommit.get(r.commit) ?? new Set<TestResult>()
    s.add(r.result)
    byCommit.set(r.commit, s)
  })
  return [...byCommit.values()].some((s) => s.size > 1)
}
const lastResult = (t: TestCase) => t.runs[t.runs.length - 1]?.result
const nowTime = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** S27 Test explorer and coverage (FR-DEV-06): tests by layer, flaky tests, coverage against the QX1 threshold, single-test rerun. */
export default function TestExplorer() {
  const { log, toast, addTask, user } = useStore()
  const [tests, setTests] = useState<TestCase[]>(testCases)
  const [running, setRunning] = useState<Record<string, boolean>>({})
  const [layer, setLayer] = useState<TestLayer | null>(null)
  const [explain, setExplain] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), [])

  const flaky = tests.filter(isFlaky)
  const failedNow = tests.filter((t) => lastResult(t) === 'fail' && !isFlaky(t))
  const failedByLayer = (l: TestLayer) => tests.filter((t) => t.layer === l && lastResult(t) === 'fail' && !isFlaky(t)).length
  const total = testLayers.reduce((s, l) => s + l.tests, 0)
  const below = coverageModules.filter((m) => m.coverage < m.threshold)
  const overall = useMemo(() => {
    const lines = coverageModules.reduce((s, m) => s + m.lines, 0)
    return Math.round(coverageModules.reduce((s, m) => s + m.coverage * m.lines, 0) / lines)
  }, [])

  /** Rerun one test on the head commit: short delay, then a result is appended to its runs. */
  function rerun(t: TestCase) {
    if (running[t.id]) return
    setRunning((r) => ({ ...r, [t.id]: true }))
    log('Reran test', `${t.name} on ${HEAD_COMMIT}`)
    // A test cannot be rerun while it runs, so its last result at click time is current.
    const result: TestResult = t.rerun === 'flaky' ? (lastResult(t) === 'pass' ? 'fail' : 'pass') : t.rerun
    const durationS = +(t.runs[0].durationS * (0.9 + Math.random() * 0.2)).toFixed(1)
    const id = window.setTimeout(() => {
      setTests((ts) => ts.map((x) => (x.id === t.id ? { ...x, runs: [...x.runs, { commit: HEAD_COMMIT, result, at: nowTime(), durationS }] } : x)))
      setRunning((r) => ({ ...r, [t.id]: false }))
      toast(`${t.name}: ${result === 'pass' ? 'passed' : 'failed'} in ${durationS} s.`, result === 'pass' ? 'green' : 'red')
    }, 1400)
    timers.current.push(id)
  }

  function rerunFailed() {
    const list = [...failedNow, ...flaky.filter((t) => lastResult(t) === 'fail')]
    if (list.length === 0) { toast('No failed tests to rerun.', 'green'); return }
    list.forEach(rerun)
  }

  const layerTests = layer ? tests.filter((t) => t.layer === layer) : []
  const flakyFocus = flaky[0]

  const keyFigures: KeyFigure[] = [
    { label: 'Tests', value: total.toLocaleString('en-GB'), tone: failedNow.length ? 'red' : 'green', trend: `${failedNow.length} failing on commit ${HEAD_COMMIT}`,
      why: failedNow.length ? {
        reasons: failedNow.map((t) => `${t.name} fails: ${t.note}`),
        facts: [{ fact: `Last run on commit ${HEAD_COMMIT} failed`, source: 'CI run, black-box runner on VPS2' }],
        rationale: 'A failing contract test blocks the packet from merging until it passes.',
        validation: 'Confirmed against the run records: the failure repeats on every rerun, so it is a real failure, not a flaky one.',
      } : undefined },
    { label: 'Flaky', value: flaky.length, tone: 'amber', trend: 'Passed and failed on the same commit',
      why: {
        reasons: flaky.map((t) => `${t.name}: ${t.note}`),
        facts: flaky.map((t) => ({ fact: `${t.runs.filter((r) => r.commit === HEAD_COMMIT).map((r) => `${r.result} at ${r.at}`).join(', ')}`, source: `Runs of ${t.name} on ${HEAD_COMMIT}` })),
        rationale: 'A test with two results on one commit cannot be trusted as a gate until it is fixed.',
        validation: 'Both tests depend on timing in a mock (IMAP IDLE and the push gateway). Consistent with the records.',
      } },
    { label: 'Coverage', value: `${overall}%`, tone: below.length ? 'amber' : 'green', trend: `${below.length} modules below QX1 ${QX1_THRESHOLD} per cent`,
      why: below.length ? {
        reasons: below.map((m) => `${m.module} at ${m.coverage} per cent: ${m.gap}`),
        facts: below.map((m) => ({ fact: `${m.module} ${m.coverage} per cent of ${m.lines.toLocaleString('en-GB')} lines`, source: 'Coverage report, commit 7f3c' })),
        rationale: 'QX1 needs every module at or above 80 per cent before G5.',
        validation: 'Two tests, one on empty runs and one on push retries, would lift both modules above the line.',
      } : undefined },
    { label: 'Duration', value: '6 min 40', tone: 'blue', trend: 'Full suite on self-hosted runners' },
  ]

  return (
    <Page
      code="S27"
      crumbs={[{ label: 'Develop', to: '/dev' }, { label: 'Tests and coverage' }]}
      actions={{
        primary: { label: 'Rerun failed', onClick: rerunFailed },
        secondary: [{ label: 'Explain flaky test', onClick: () => setExplain(true), disabled: !flakyFocus, reason: 'No flaky tests' }],
      }}
      keyFigures={keyFigures}
      tips={[
        `${below.map((m) => m.module).join(' and ')} are under ${QX1_THRESHOLD} per cent. Two tests on empty runs and on push retries close both gaps.`,
        'test_inbox_idle_reconnect is flaky because the IMAP mock does not wait for IDLE; add the ready event.',
      ]}
    >
      <div className="grid g-2">
        <Panel title="Tests by layer" id="tests-by-layer" sub={`Commit ${HEAD_COMMIT}`}>
          <DataTable
            caption="Tests by layer. Select a layer to see its tests."
            rows={testLayers}
            rowKey={(r) => r.layer}
            selectedKey={layer ?? undefined}
            onRowClick={(r) => setLayer(layer === r.layer ? null : r.layer)}
            columns={[
              { key: 'l', header: 'Layer', primary: true, render: (r) => r.layer },
              { key: 't', header: 'Tests', render: (r) => r.tests.toLocaleString('en-GB') },
              { key: 'f', header: 'Failed', render: (r) => { const n = failedByLayer(r.layer); return n ? <Badge tone="red">{n}</Badge> : '0' } },
              { key: 's', header: 'Slowest', render: (r) => `${r.slowestS} s` },
            ]}
          />

          {layer && (
            <div className="mt">
              <h3 className="small" style={{ fontSize: 16 }}>{layer} tests, recent runs</h3>
              <ul className="list-plain">
                {layerTests.map((t) => <TestRow key={t.id} t={t} running={!!running[t.id]} onRerun={() => rerun(t)} />)}
              </ul>
              <p className="muted small">Showing tests with recent runs in this prototype. Select the layer again to close.</p>
            </div>
          )}

          <h3 className="mt" style={{ fontSize: 16 }}>Flaky tests</h3>
          {flaky.length === 0 ? <p className="muted">None. A test is flaky when it passes and fails on one commit.</p> : (
            <ul className="list-plain">
              {flaky.map((t) => <TestRow key={t.id} t={t} running={!!running[t.id]} onRerun={() => rerun(t)} />)}
            </ul>
          )}

          {failedNow.length > 0 && (
            <>
              <h3 className="mt" style={{ fontSize: 16 }}>Failing</h3>
              <ul className="list-plain">
                {failedNow.map((t) => <TestRow key={t.id} t={t} running={!!running[t.id]} onRerun={() => rerun(t)} />)}
              </ul>
            </>
          )}
        </Panel>

        <Panel title="Coverage by module" id="coverage-by-module" sub={`QX1 threshold ${QX1_THRESHOLD} per cent`}
          badge={below.length ? <Badge tone="amber">{below.length} below threshold</Badge> : <Badge tone="green">All above</Badge>}>
          <div className="cov-list" role="list" aria-label="Coverage by module against the QX1 threshold">
            {coverageModules.map((m) => {
              const isBelow = m.coverage < m.threshold
              return (
                <div key={m.module} role="listitem" className="cov-row" tabIndex={0}
                  aria-label={`${m.module}: ${m.coverage} per cent${isBelow ? `, below the QX1 threshold of ${m.threshold}` : ''}`}
                  title={isBelow ? `Below QX1: ${m.gap}` : `${m.coverage} per cent`}
                  onDoubleClick={() => askAi(`How do I lift ${m.module} coverage from ${m.coverage} to ${m.threshold} per cent?`)}>
                  <span className="cov-name">{m.module}</span>
                  <div className="cov-track" aria-hidden="true">
                    <div className={`cov-fill ${isBelow ? 'below' : ''}`} style={{ width: `${m.coverage}%` }} />
                    <div className="cov-line" style={{ left: `${m.threshold}%` }} />
                  </div>
                  <span className={`cov-pct ${isBelow ? 'below' : ''}`}>{isBelow && <span aria-hidden="true">! </span>}{m.coverage}%</span>
                </div>
              )
            })}
          </div>
          <div className="cov-legend">
            <span><span className="key" style={{ background: 'var(--chart-green)' }} />At or above</span>
            <span><span className="key" style={{ background: '#d97706' }} />Below threshold, flagged</span>
            <span><span className="key key-line" />QX1 {QX1_THRESHOLD} per cent</span>
          </div>
          {below.length > 0 && (
            <ul className="list-plain mt">
              {below.map((m) => (
                <li key={m.module} className="list-row">
                  <span><strong>{m.module}</strong> <span className="muted small">{m.gap}</span></span>
                  <Badge tone="amber">Below QX1</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Modal open={explain} title={`Why ${flakyFocus?.name ?? ''} is flaky`} onClose={() => setExplain(false)}>
        {flakyFocus && (
          <AiPanel
            title="AI explanation"
            confirmLabel="Create task to fix"
            onConfirm={() => {
              addTask({ title: `Fix flaky ${flakyFocus.name}: wait for IMAP IDLE ready event`, assignee: user.initials, due: '18 Dec', column: 'To do', tag: 'Flaky test', tagTone: 'amber' })
              log('Created task from AI explanation', flakyFocus.name)
              toast('Task created and added to the board.', 'violet')
              setExplain(false)
            }}
            onDismiss={() => setExplain(false)}
          >
            <p>On commit {HEAD_COMMIT} it {flakyFocus.runs.filter((r) => r.commit === HEAD_COMMIT).map((r) => `${r.result === 'pass' ? 'passed' : 'failed'} at ${r.at}`).join(' and ')}.</p>
            <p>The IMAP mock sends the first message before the client has entered IDLE, so the test sometimes misses it. Add a ready event in the mock and wait for it before sending.</p>
            <p className="muted small">Evidence: the two runs above and the mock in tests/mocks/imap.py. A person confirms before a task is created.</p>
          </AiPanel>
        )}
      </Modal>
    </Page>
  )
}

function TestRow({ t, running, onRerun }: { t: TestCase; running: boolean; onRerun: () => void }) {
  const flaky = isFlaky(t)
  const last = lastResult(t)
  const onHead = t.runs.filter((r) => r.commit === HEAD_COMMIT)
  return (
    <li className="list-row">
      <div>
        <div className="mono" style={{ fontWeight: 600 }}>{t.name}</div>
        <div className="muted small">
          {flaky ? `Passed and failed on commit ${HEAD_COMMIT}` : t.note}
          {' · '}{onHead.length} run{onHead.length === 1 ? '' : 's'} on {HEAD_COMMIT}, last {last === 'pass' ? 'passed' : 'failed'} at {t.runs[t.runs.length - 1].at}
        </div>
      </div>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        {flaky && <Badge tone="amber">Flaky</Badge>}
        {!flaky && <Badge tone={last === 'pass' ? 'green' : 'red'}>{last === 'pass' ? 'Pass' : 'Fail'}</Badge>}
        <button className="btn btn-secondary btn-sm" onClick={onRerun} disabled={running} aria-label={`Rerun ${t.name}`}>
          {running ? 'Running…' : 'Rerun'}
        </button>
      </div>
    </li>
  )
}
