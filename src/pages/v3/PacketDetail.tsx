import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, DataTable, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import type { Tone } from '../../data/mock'
import { packetDetail as pd, packetRuns, type PacketRun } from '../../data/develop1'
import { useStore } from '../../state/store'
import '../../styles/develop1.css'

const resultTone: Record<PacketRun['result'], Tone> = { Timeout: 'red', Failed: 'red', Ready: 'blue', Running: 'amber', Passed: 'green' }

/** S23 Task packet detail (FR-DEV-04): everything for one packet on one screen, with links to requirement, pull request, live build and troubleshooter. */
export default function PacketDetail() {
  const { log, toast, can, addTask } = useStore()
  const [runs, setRuns] = useState(packetRuns)
  const [selectedRun, setSelectedRun] = useState('R-9038')
  const [tokenCap, setTokenCap] = useState(pd.tokenCap)
  const [capTipDone, setCapTipDone] = useState(false)
  const [confirmRun, setConfirmRun] = useState(false)
  const [confirmSplit, setConfirmSplit] = useState(false)
  const [split, setSplit] = useState(false)

  const running = runs.some((r) => r.result === 'Running')
  const passed = runs.some((r) => r.result === 'Passed')
  const finished = runs.filter((r) => r.result !== 'Ready').length
  const spent = runs.reduce((s, r) => s + r.cost, 0)
  const run = runs.find((r) => r.id === selectedRun) ?? runs[0]
  const canEdit = can('edit')

  // The re-run reports back after a few seconds (synthetic engine).
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => {
      setRuns((rs) => rs.map((r) => (r.result === 'Running'
        ? { ...r, result: 'Passed', cause: 'Concurrency fix, 11 min', tokens: 86, cost: 0.62, log: [...r.log, '10:41:30 asyncio.gather with semaphore of 10', '10:49:12 test_pipeline_view_shape passed, 1.4 s', '10:49:40 pull request #412 marked ready for review'] }
        : r)))
      log('Packet run passed', `${pd.id} R-9052`, 'Claude Code')
      toast(`${pd.id} passed on run 3. Pull request #412 is ready for review.`, 'green')
    }, 5000)
    return () => clearTimeout(t)
  }, [running, log, toast])

  function rerun() {
    setRuns((rs) => rs.map((r) => (r.id === 'R-9052'
      ? { ...r, result: 'Running', started: new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), cause: 'Running with fix', log: ['Run started with the concurrency fix, token cap ' + tokenCap + 'k, limit 25 min'] }
      : r)))
    setSelectedRun('R-9052')
    setConfirmRun(false)
    log('Re-ran packet with fix', `${pd.id} R-9052, token cap ${tokenCap}k`)
    toast('Run R-9052 started with the fix. Watch it on Live build.', 'blue')
  }

  function doSplit() {
    addTask({ title: 'P-0220a Pipeline view, API', assignee: 'Claude Code', due: '18 Dec', column: 'To do', tag: 'Packet', tagTone: 'blue' })
    addTask({ title: 'P-0220b Pipeline view, web', assignee: 'Claude Code', due: '18 Dec', column: 'To do', tag: 'Packet', tagTone: 'blue' })
    log('Split packet', `${pd.id} into P-0220a and P-0220b`)
    setSplit(true)
    setConfirmSplit(false)
    toast('Packet split into P-0220a (API) and P-0220b (web).', 'green')
  }

  const rerunBlocked = !canEdit ? 'Your role cannot start runs.' : passed ? 'The packet has passed; nothing to re-run.' : running ? 'A run is in progress.' : finished >= pd.maxRuns ? 'All 3 runs used. Split the packet.' : undefined
  const stateText = passed ? 'Passed, run 3' : running ? 'Running, run 3' : `Retry ${finished} of ${finished}`

  const keyFigures: KeyFigure[] = [
    {
      label: 'State', value: stateText, tone: passed ? 'green' : running ? 'amber' : 'red',
      why: passed ? undefined : {
        reasons: ['Both runs stopped at the 25 minute limit.', 'expand() runs once per pipeline run, one after another.'],
        facts: [{ fact: 'R-9001 timed out at 14:35 on 16 Dec', source: 'Run history' }, { fact: 'R-9038 timed out at 10:05 on 17 Dec', source: 'Run history' }],
        rationale: 'Retrying the same code will time out again. Run 3 must carry the concurrency fix, or the packet must be split.',
        validation: 'The troubleshooter found the same sequential path in both run logs, confidence 82 per cent.',
      },
    },
    can('seeCosts')
      ? { label: 'Cost so far', value: `USD ${spent.toFixed(2)}`, tone: spent > pd.moneyCap * 0.6 ? 'amber' : 'green', trend: `Cap USD ${pd.moneyCap.toFixed(2)}`, why: spent > pd.moneyCap * 0.6 ? { reasons: ['Two timed-out runs spent their tokens without a result.'], facts: [{ fact: '140k tokens spent reading logs in run 1', source: 'R-9001 log' }], rationale: `USD ${(pd.moneyCap - spent).toFixed(2)} is left under the money cap: enough for one run with the fix.`, validation: 'Lowering the token cap to 200k keeps run 3 under the money cap.' } : undefined }
      : { label: 'Cost so far', value: 'Hidden', tone: 'grey', trend: 'Your role cannot see costs' },
    { label: 'Engine', value: pd.engine, tone: 'blue', trend: `Reviewed by ${pd.reviewer}` },
    { label: 'Requirement', value: pd.requirements[0], tone: 'grey', to: '/define' },
  ]

  return (
    <Page
      code="S23"
      crumbs={[{ label: 'Build', to: '/build' }, { label: 'Task packet' }, { label: pd.id }]}
      actions={{
        primary: { label: 'Re-run with fix', onClick: () => setConfirmRun(true), disabled: !!rerunBlocked, reason: rerunBlocked },
        secondary: [
          { label: split ? 'Packet split' : 'Split packet', onClick: () => setConfirmSplit(true), disabled: split || !canEdit || passed, reason: split ? 'Already split.' : passed ? 'The packet has passed.' : 'Your role cannot split packets.' },
          { label: 'Troubleshoot', to: '/dev/troubleshoot', onClick: () => log('Opened troubleshooter', pd.id) },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'Both runs timed out in expand(). Split the packet or apply the concurrency fix before run 3.',
        `Lower the token cap to 200k for the retry; the first two runs wasted 140k on log reading.`,
      ]}
      tipsBasis="Tips come from the two run logs of P-0220 and the troubleshooter's reading of them."
    >
      <div className="d1-cols">
        <Panel title="Specification" id="spec" badge={split ? <Badge tone="blue">Split</Badge> : undefined}>
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Specification of packet {pd.id}</caption>
              <thead><tr><th scope="col">Field</th><th scope="col">Value</th></tr></thead>
              <tbody>
                <tr><td data-label="Field">Packet</td><td data-label="Value">{pd.id} {pd.title}</td></tr>
                <tr><td data-label="Field">Outcome</td><td data-label="Value">{pd.outcome}</td></tr>
                <tr><td data-label="Field">Engine</td><td data-label="Value">{pd.engine}, reviewed by {pd.reviewer}</td></tr>
                <tr><td data-label="Field">Token cap</td><td data-label="Value">{tokenCap}k {tokenCap !== pd.tokenCap && <Badge tone="violet">Lowered on AI advice</Badge>}</td></tr>
                <tr><td data-label="Field">Money cap</td><td data-label="Value">{can('seeCosts') ? `USD ${pd.moneyCap.toFixed(2)}` : 'Hidden for your role'}</td></tr>
                <tr><td data-label="Field">Time limit</td><td data-label="Value">{pd.timeLimit} minutes, {pd.maxRuns} runs at most</td></tr>
                <tr><td data-label="Field">Requirement</td><td data-label="Value">{pd.requirements.map((r, i) => <span key={r}>{i > 0 && ', '}<Link to="/define">{r}</Link></span>)}</td></tr>
                <tr><td data-label="Field">Pull request</td><td data-label="Value"><Link to="/dev/pr">#{pd.pr.number}</Link>, {passed ? 'ready for review' : pd.pr.state}</td></tr>
                <tr><td data-label="Field">Branch</td><td data-label="Value"><span className="d1-mono">{pd.branch}</span>, <Link to="/dev/live">live build</Link></td></tr>
              </tbody>
            </table>
          </div>
          <h3 style={{ fontSize: 15, marginTop: 16 }}>Files allowed</h3>
          <ul className="d1-files d1-mono" aria-label="Files allowed">
            {pd.filesAllowed.map((f) => <li key={f}>{f}{split && <span className="muted small"> → {f.includes('/web/') ? 'P-0220b' : 'P-0220a'}</span>}</li>)}
          </ul>
          <p className="d1-note" style={{ marginTop: 10 }}>A change to any other file fails the packet at the merge gate.</p>
        </Panel>

        <div className="d1-stack">
          <Panel title="Acceptance test, written first" id="acceptance" badge={<Badge tone={passed ? 'green' : 'red'}>{passed ? 'Passing' : 'Failing'}</Badge>}>
            <pre className="d1-code short" aria-label="Acceptance test code">
              {pd.acceptanceTest.map((l, i) => <div key={i} className="ln"><span>{pd.acceptanceStart + i}</span><span>{l}</span></div>)}
            </pre>
            <p className="muted small" style={{ marginTop: 8 }}>
              Committed first in {pd.testCommit} on {pd.testCommittedAt}; first code commit {pd.codeFirstCommitAt}. The test came before the code.
            </p>
          </Panel>

          <Panel title="Run history" id="runs" sub={`${finished} of ${pd.maxRuns} runs used`}>
            <DataTable
              caption="Run history"
              rows={runs}
              rowKey={(r) => r.id}
              selectedKey={selectedRun}
              onRowClick={(r) => setSelectedRun(r.id)}
              columns={[
                { key: 'id', header: 'Run', primary: true, render: (r) => r.id },
                { key: 'started', header: 'Started', render: (r) => r.started },
                { key: 'result', header: 'Result', render: (r) => <Badge tone={resultTone[r.result]}>{r.result}</Badge> },
                { key: 'cause', header: 'Cause', render: (r) => r.cause },
                { key: 'tokens', header: 'Tokens', render: (r) => (r.tokens ? `${r.tokens}k` : '–') },
              ]}
            />
            <h3 style={{ fontSize: 15, margin: '14px 0 8px' }}>{run.id} log</h3>
            <pre className="d1-term" style={{ minHeight: 0 }} aria-live="polite">{run.log.join('\n')}</pre>
            <div className="btn-row" style={{ marginTop: 10 }}>
              <Link to="/dev/troubleshoot" className="d1-link" onClick={() => log('Opened troubleshooter', `${pd.id} ${run.id}`)}>Troubleshoot {run.id}</Link>
              <Link to="/dev/live" className="d1-link">Open live build</Link>
              <Link to="/dev/pr" className="d1-link">Open pull request #{pd.pr.number}</Link>
            </div>
          </Panel>

          {!capTipDone && !passed && (
            <AiPanel
              title="AI suggestion: lower the token cap to 200k"
              confirmLabel="Lower cap to 200k"
              onConfirm={() => { setTokenCap(200); setCapTipDone(true); log('Changed token cap', `${pd.id} 300k to 200k`); toast('Token cap lowered to 200k for run 3.', 'violet') }}
              onDismiss={() => setCapTipDone(true)}
            >
              <p>The first two runs spent 140k tokens reading logs. With the concurrency fix, run 3 needs about 90k. A 200k cap keeps a margin and stops a runaway early.</p>
            </AiPanel>
          )}
        </div>
      </div>

      <Modal open={confirmRun} title="Re-run P-0220 with the fix?" onClose={() => setConfirmRun(false)}>
        <div className="stack">
          <p>Run R-9052 starts on <span className="d1-mono">{pd.branch}</span> with the troubleshooter's fix:</p>
          <pre className="d1-code" style={{ padding: '10px 0' }}>
            <div className="ln del"><span>-</span><span>stages = [await expand(r) for r in runs]</span></div>
            <div className="ln add"><span>+</span><span>stages = await asyncio.gather(*(expand(r) for r in runs))</span></div>
          </pre>
          <dl className="d1-kv">
            <dt>Token cap</dt><dd>{tokenCap}k</dd>
            <dt>Time limit</dt><dd>{pd.timeLimit} minutes</dd>
            <dt>Run</dt><dd>3 of {pd.maxRuns}, the last one</dd>
          </dl>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={rerun}>Start run R-9052</button>
            <button className="btn btn-secondary" onClick={() => setConfirmRun(false)}>Cancel</button>
          </div>
        </div>
      </Modal>

      <Modal open={confirmSplit} title="Split P-0220 into two packets?" onClose={() => setConfirmSplit(false)}>
        <div className="stack">
          <dl className="d1-kv">
            <dt>P-0220a</dt><dd>API: app/api/pipeline.py, tests/test_pipeline.py</dd>
            <dt>P-0220b</dt><dd>Web: app/web/PipelineView.tsx</dd>
          </dl>
          <p className="muted small">Each new packet gets its own caps and three runs. The acceptance test moves with the API packet.</p>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={doSplit}>Split packet</button>
            <button className="btn btn-secondary" onClick={() => setConfirmSplit(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </Page>
  )
}
