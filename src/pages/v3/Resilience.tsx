import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, DataTable, Field, Modal, Page, Panel, Toggle, type KeyFigure } from '../../components/ui'
import type { Tone } from '../../data/mock'
import { NFR_RPO, NFR_RTO, RELEASE, drScenarios, drSchedule, drStatus, drillSteps, setTesting, today, useTesting, type DrillRun } from '../../data/testing'
import { useStore } from '../../state/store'
import '../../styles/testing.css'

const DETECT_DELAY = 0.1
const AXIS_MAX = 6

/** Start and end of each step. With parallel restore, Ping media restores at the same time as the database. */
function timeline(parallel: boolean, steps = drillSteps.map((s) => s.hours)) {
  const out: { start: number; end: number }[] = []
  let t = DETECT_DELAY
  steps.forEach((h, i) => {
    if (parallel && i === 4) {
      const dbStart = out[3].start
      out.push({ start: dbStart, end: dbStart + h })
      t = Math.max(out[3].end, dbStart + h)
      return
    }
    out.push({ start: t, end: t + h })
    t += h
  })
  return { bars: out, total: Math.round(Math.max(...out.map((b) => b.end)) * 10) / 10 }
}

function StepChart({ parallel, progress }: { parallel: boolean; progress: number }) {
  const { bars, total } = timeline(parallel)
  const pct = (h: number) => `${(h / AXIS_MAX) * 100}%`
  return (
    <div className="tst-gantt" role="img" aria-label={`Restore drill step times. Target ${NFR_RTO} hours. ${drillSteps.map((s) => `${s.step} ${s.hours} hours`).join(', ')}. Total ${total} hours.`}>
      <div className="tst-gantt-overlay" aria-hidden="true">
        <div className="tst-gantt-target" style={{ left: pct(NFR_RTO) }}><span>Target {NFR_RTO} h</span></div>
      </div>
      {drillSteps.map((s, i) => {
        const b = bars[i]
        const shown = i < progress
        return (
          <div key={s.step} className="tst-gantt-row">
            <span className="tst-gantt-label">{s.step}</span>
            <div className="tst-gantt-track">
              {shown && (
                <>
                  <div className={`tst-gantt-bar ${b.start < NFR_RTO && b.end > NFR_RTO ? "over" : ""}`} style={{ left: pct(b.start), width: pct(b.end - b.start) }} title={`${s.step}: ${s.hours} h, from ${b.start.toFixed(1)} h to ${b.end.toFixed(1)} h`} />
                  <span className="tst-gantt-value" style={{ left: `calc(${pct(b.end)} + 6px)` }}>{s.hours} h</span>
                </>
              )}
            </div>
          </div>
        )
      })}
      <div className="tst-gantt-axis" aria-hidden="true">
        <span />
        <div className="tst-gantt-ticks">{Array.from({ length: AXIS_MAX + 1 }, (_, h) => <span key={h} style={{ left: pct(h) }}>{h} h</span>)}</div>
      </div>
    </div>
  )
}

/** S38 Resilience and DR tests (FR-TST-07): drill step times against the target; a miss opens an RCA automatically. */
export default function Resilience() {
  const { log, toast, addTask } = useStore()
  const t = useTesting()
  const dr = drStatus(t)
  const [parallel, setParallel] = useState(dr.last?.parallel ?? false)
  const [progress, setProgress] = useState(drillSteps.length)
  const [running, setRunning] = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [schedule, setSchedule] = useState(drSchedule)
  const [newDrill, setNewDrill] = useState({ what: 'Full drill, VPS1 loss', when: '19 Dec' })
  const timers = useRef<number[]>([])
  useEffect(() => () => { timers.current.forEach((id) => clearTimeout(id)) }, [])

  const shownParallel = running ? parallel : dr.last?.parallel ?? false

  function runDrill() {
    setRunning(true)
    setProgress(0)
    log('Started restore drill', `Full VPS1 loss on VPS2${parallel ? ', parallel media restore' : ''}`)
    drillSteps.forEach((_, i) => {
      timers.current.push(window.setTimeout(() => setProgress(i + 1), 450 * (i + 1)))
    })
    timers.current.push(window.setTimeout(() => {
      const { total } = timeline(parallel)
      const run: DrillRun = { date: today(), parallel, rto: total, rpo: 6, steps: drillSteps.map((s) => s.hours) }
      const miss = total > NFR_RTO || run.rpo > NFR_RPO
      const rcaId = `RCA-00${3 + t.dr.runs.filter((r) => r.rto > NFR_RTO).length}`
      setTesting((s) => ({ ...s, dr: { runs: [...s.dr.runs, run], rcaOpened: miss ? rcaId : s.dr.rcaOpened } }))
      log('Finished restore drill', `Recovery time ${total} h against ${NFR_RTO} h, recovery point ${run.rpo} h against ${NFR_RPO} h`, 'DR runner VPS2')
      if (miss) {
        log('Opened RCA automatically', `${rcaId}: restore drill missed NFR-014, ${total} h against ${NFR_RTO} h`, 'GACT')
        toast(`Drill missed the ${NFR_RTO} h target (${total} h). ${rcaId} opened automatically.`, 'red')
      } else {
        toast(`Drill passed: recovery in ${total} h, inside the ${NFR_RTO} h target.`, 'green')
      }
      setRunning(false)
    }, 450 * (drillSteps.length + 1)))
  }

  function addSchedule() {
    if (!newDrill.what.trim() || !newDrill.when.trim()) return
    setSchedule([{ what: newDrill.what.trim(), when: `${newDrill.when.trim()}, on VPS2`, state: 'Booked', tone: 'blue' as Tone }, ...schedule])
    addTask({ title: `DR drill: ${newDrill.what.trim()}`, assignee: 'JJ', due: newDrill.when.trim(), column: 'To do', tag: 'DR', tagTone: 'amber' })
    log('Scheduled DR drill', `${newDrill.what.trim()}, ${newDrill.when.trim()}`)
    toast('Drill scheduled and a task created for Janet James.')
    setScheduleOpen(false)
  }

  const scenarioRows = drScenarios.map((s, i) => (i === 0 && dr.last
    ? { ...s, result: dr.ok ? 'Pass' : 'Missed', tone: (dr.ok ? 'green' : 'red') as Tone, measured: `${dr.rto} h` }
    : s))
  const restoresOk = scenarioRows.filter((s) => s.result === 'Pass').length

  const keyFigures: KeyFigure[] = [
    {
      label: 'Recovery time', value: `${dr.rto} h`, tone: dr.rto > NFR_RTO ? 'red' : 'green', trend: `Target ${NFR_RTO} h, NFR-014`,
      why: dr.rto > NFR_RTO ? {
        reasons: ['Ping media restores after the database instead of alongside it', 'Provisioning the new server took 1.1 h'],
        facts: [{ fact: 'Restore Ping media 1.4 h, ends at 4.5 h', source: `Drill ${dr.last?.date ?? '15 Dec'}, VPS2` }, { fact: `Total ${dr.rto} h against ${NFR_RTO} h`, source: 'NFR-014' }],
        rationale: 'The last step that crosses the target line is the one to shorten.',
        validation: 'AI simulated a parallel restore from the same step times: 3.8 h.',
      } : undefined,
    },
    { label: 'Recovery point', value: `${dr.rpo} h`, tone: dr.rpo > NFR_RPO ? 'red' : 'green', trend: `Target ${NFR_RPO} h, NFR-015` },
    { label: 'Last drill', value: dr.last?.date ?? '15 Dec', tone: 'blue' },
    { label: 'Restores', value: `${restoresOk} of ${scenarioRows.length - 1}`, tone: restoresOk === scenarioRows.length - 1 ? 'green' : 'amber', trend: 'Scenarios tested' },
  ]

  const rca = t.dr.rcaOpened

  return (
    <Page
      code="S38"
      crumbs={[{ label: 'Verify and test', to: '/test' }, { label: 'Resilience and DR' }, { label: RELEASE }]}
      actions={{
        primary: { label: running ? 'Drill running' : 'Run restore drill', onClick: runDrill, disabled: running, reason: 'A drill is running on VPS2.' },
        secondary: [{ label: 'Open RCA', to: '/registers/rca' }, { label: 'Schedule drill', onClick: () => setScheduleOpen(true) }],
      }}
      keyFigures={keyFigures}
      tips={[
        'Restore Ping media in parallel with the database: that saves about 1.4 hours and meets the 4 hour target.',
        rca ? `${rca} opened automatically for the miss; its corrective action is the parallel restore.` : 'If a drill misses the target, GACT opens an RCA automatically.',
      ]}
    >
      {!dr.ok && (
        <p className="tst-banner red">
          Recovery time {dr.rto} h misses the {NFR_RTO} h target. {rca ? <>RCA opened automatically: <Link to="/registers/rca">{rca}</Link>.</> : <>An RCA opens automatically when a drill misses; <Link to="/registers/rca">see the RCA register</Link>.</>}
        </p>
      )}
      {dr.ok && dr.last && <p className="tst-banner green">Last drill recovered in {dr.rto} h, inside the {NFR_RTO} h target. Resilience passes on <Link to="/test">S33</Link>.</p>}

      <div className="grid g-wide-left">
        <Panel title={`Restore drill, ${dr.last?.date ?? '15 Dec'}, step times`} sub="hours" id="drill" badge={<Badge tone="blue">VPS2</Badge>}
          actions={<Toggle label="Parallel media restore" checked={parallel} onChange={(v) => { setParallel(v); log('Changed drill plan', v ? 'Restore Ping media in parallel' : 'Sequential restore') }} />}>
          <StepChart parallel={shownParallel} progress={progress} />
          <p className="tst-note">
            {running ? `Running step ${Math.min(progress + 1, drillSteps.length)} of ${drillSteps.length}.` : `Measured recovery time ${dr.rto} h, recovery point ${dr.rpo} h.`} The next run uses {parallel ? 'parallel' : 'sequential'} restore.
          </p>
        </Panel>

        <Panel title="Drill schedule" id="schedule">
          <ul className="tst-list">
            {schedule.map((s) => (
              <li key={s.what + s.when} className="tst-item">
                <div className="tst-item-main"><span className="tst-item-title">{s.what}</span><span className="muted small">{s.when}</span></div>
                <Badge tone={s.tone}>{s.state}</Badge>
              </li>
            ))}
          </ul>
          <p className="tst-note">Drills run on VPS2 before go-live and every quarter.</p>
        </Panel>
      </div>

      <div className="grid g-wide-left">
        <Panel title="Scenarios" id="scenarios">
          <DataTable
            caption="Resilience scenarios"
            rows={scenarioRows}
            rowKey={(s) => s.scenario}
            columns={[
              { key: 's', header: 'Scenario', primary: true, render: (s) => s.scenario },
              { key: 'm', header: 'Method', render: (s) => s.method },
              { key: 'r', header: 'Result', render: (s) => <Badge tone={s.tone}>{s.result}</Badge> },
              { key: 'v', header: 'Measured', render: (s) => s.measured },
              { key: 't', header: 'Target', render: (s) => s.target },
            ]}
          />
        </Panel>
        <Panel title="Drill history" id="history">
          <ul className="tst-list">
            <li className="tst-item"><div className="tst-item-main"><span className="tst-item-title">15 Dec, sequential</span><span className="muted small">Recovery 5.2 h, point 6 h</span></div><Badge tone="red">Missed</Badge></li>
            {t.dr.runs.map((r, i) => (
              <li key={i} className="tst-item">
                <div className="tst-item-main"><span className="tst-item-title">{r.date}, {r.parallel ? 'parallel' : 'sequential'}</span><span className="muted small">Recovery {r.rto} h, point {r.rpo} h</span></div>
                <Badge tone={r.rto <= NFR_RTO ? 'green' : 'red'}>{r.rto <= NFR_RTO ? 'Pass' : 'Missed'}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Modal open={scheduleOpen} title="Schedule drill" onClose={() => setScheduleOpen(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); addSchedule() }}>
          <Field label="Drill" htmlFor="dr-what">
            <select id="dr-what" className="input" value={newDrill.what} onChange={(e) => setNewDrill({ ...newDrill, what: e.target.value })}>
              <option>Full drill, VPS1 loss</option><option>Database point in time restore</option><option>GitHub down, switch to mirror</option><option>Google sign-in down, break-glass</option>
            </select>
          </Field>
          <Field label="Date" htmlFor="dr-when">
            <input id="dr-when" className="input" value={newDrill.when} onChange={(e) => setNewDrill({ ...newDrill, when: e.target.value })} />
          </Field>
          <button type="submit" className="btn btn-primary">Schedule on VPS2</button>
        </form>
      </Modal>
    </Page>
  )
}
