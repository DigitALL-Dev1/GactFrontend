import { useEffect, useRef, useState } from 'react'
import { AiPanel, Badge, BarChart, DataTable, Modal, Page, Panel, askAi, type KeyFigure } from '../../components/ui'
import type { Tone } from '../../data/mock'
import {
  NFR_P95, RELEASE, perfP50, perfP95, perfResources, perfTargets, perfThroughput, perfUsers, previousRun, scenarios, type Scenario,
} from '../../data/testing'
import { useStore } from '../../state/store'
import '../../styles/testing.css'

type Env = 'VPS2' | 'VPS1'
interface RunState { state: 'running' | 'done'; env: Env; at: string }

/** Response time against concurrent users with the NFR target line (inline SVG, categorical x axis). */
function ResponseChart() {
  const W = 640, H = 260, L = 40, R = 16, T = 12, B = 30
  const maxY = 2.4
  const x = (i: number) => L + (i * (W - L - R)) / (perfUsers.length - 1)
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B)
  const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const [hover, setHover] = useState<number | null>(null)
  const label = `Response time against users. Target ${NFR_P95} second. ${perfUsers.map((u, i) => `${u} users: p50 ${perfP50[i]} s, p95 ${perfP95[i]} s`).join('; ')}.`
  return (
    <div>
      <div className="tst-legend" aria-hidden="true">
        <span><i className="tst-swatch" style={{ background: 'var(--amber-fg)' }} />p95</span>
        <span><i className="tst-swatch" style={{ background: 'var(--chart-green)' }} />p50</span>
        <span><i className="tst-swatch" style={{ background: 'var(--red-fg)' }} />Target {NFR_P95} s</span>
      </div>
      <svg className="tst-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        {[0, 0.5, 1, 1.5, 2].map((v) => (
          <g key={v}>
            <line className="grid-line" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text className="axis-label" x={L - 8} y={y(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}
        <line className="target" x1={L} x2={W - R} y1={y(NFR_P95)} y2={y(NFR_P95)} />
        <line className="break-line" x1={x(perfUsers.length - 1)} x2={x(perfUsers.length - 1)} y1={T} y2={H - B} />
        <path className="p95" d={path(perfP95)} />
        <path className="p50" d={path(perfP50)} />
        {perfUsers.map((u, i) => (
          <g key={u}>
            <text className="axis-label" x={x(i)} y={H - 10} textAnchor="middle">{u}</text>
            {[{ v: perfP95[i], c: 'var(--amber-fg)', n: 'p95' }, { v: perfP50[i], c: 'var(--chart-green)', n: 'p50' }].map((p) => (
              <circle
                key={p.n}
                cx={x(i)} cy={y(p.v)} r={hover === i ? 6 : 4} fill={p.c} tabIndex={0}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                onClick={() => askAi(`Explain response time at ${u} users: ${p.n} ${p.v} s against the ${NFR_P95} s target`)}
              >
                <title>{`${u} users, ${p.n} ${p.v} s${p.v > NFR_P95 ? ', above target' : ''}`}</title>
              </circle>
            ))}
          </g>
        ))}
        {hover !== null && (
          <g pointerEvents="none">
            <rect x={Math.min(x(hover) + 8, W - 170)} y={T} width={160} height={52} rx={6} fill="var(--surface)" stroke="var(--border)" />
            <text x={Math.min(x(hover) + 18, W - 160)} y={T + 18} fontSize="12" fontWeight="700" fill="var(--text)">{perfUsers[hover]} users</text>
            <text x={Math.min(x(hover) + 18, W - 160)} y={T + 34} fontSize="12" fill="var(--text)">p95 {perfP95[hover]} s, p50 {perfP50[hover]} s</text>
            <text x={Math.min(x(hover) + 18, W - 160)} y={T + 47} fontSize="11" fill={perfP95[hover] > NFR_P95 ? 'var(--red-fg)' : 'var(--green-fg)'}>{perfP95[hover] > NFR_P95 ? 'Above the target' : 'Within the target'}</text>
          </g>
        )}
        <text className="axis-label" x={x(perfUsers.length - 1) - 4} y={T + 10} textAnchor="end">Breaking point</text>
      </svg>
      <p className="muted small">Concurrent users along the bottom. Select a point to ask AI about it.</p>
    </div>
  )
}

/** S34 Performance and load tests (FR-TST-04): scenarios run on VPS2 only; only light checks on VPS1. */
export default function PerformanceTests() {
  const { log, toast, addTask } = useStore()
  const [env, setEnv] = useState<Env>('VPS2')
  const [runs, setRuns] = useState<Record<string, RunState>>({})
  const [compare, setCompare] = useState(false)
  const [fixSent, setFixSent] = useState(false)
  const [showTable, setShowTable] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => { timers.current.forEach((id) => clearTimeout(id)) }, [])

  function run(sc: Scenario, target: Env = env) {
    if (sc.kind === 'heavy' && target === 'VPS1') {
      toast(`Refused: ${sc.name} is a heavy test and runs on VPS2 only. VPS1 allows light checks.`, 'red')
      log('Refused heavy test on VPS1', sc.name, 'Test runner')
      return
    }
    if (runs[sc.id]?.state === 'running') return
    const at = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    setRuns((r) => ({ ...r, [sc.id]: { state: 'running', env: target, at } }))
    log('Started performance run', `${sc.name} on ${target}, ${RELEASE}`)
    toast(`${sc.name} started on ${target}. Simulated in a few seconds instead of ${sc.minutes} minutes.`, 'blue')
    timers.current.push(window.setTimeout(() => {
      setRuns((r) => ({ ...r, [sc.id]: { state: 'done', env: target, at } }))
      log('Finished performance run', `${sc.name} on ${target}: ${sc.result}, ${sc.detail}`, 'Test runner')
      toast(`${sc.name} finished: ${sc.result}.`, sc.tone === 'amber' ? 'violet' : 'green')
    }, 2200))
  }

  const load = scenarios.find((s) => s.id === 'load')!
  const soak = scenarios.find((s) => s.id === 'soak')!
  const status = (sc: Scenario): { label: string; tone: Tone } => {
    const r = runs[sc.id]
    if (r?.state === 'running') return { label: 'Running', tone: 'blue' }
    return { label: sc.result, tone: sc.tone }
  }

  const keyFigures: KeyFigure[] = [
    { label: 'p95, 40 users', value: '0.82 s', tone: 'green', trend: `Target ${NFR_P95} s` },
    {
      label: 'Breaking point', value: '140', tone: 'amber', trend: 'Users, limited by API CPU',
      why: {
        reasons: ['API workers reach 92% CPU at 140 users', 'Throughput flattens after 90 users and falls at 140'],
        facts: [{ fact: 'Throughput 251 a second at 120 users, 214 at 140', source: 'Stress run, VPS2' }, { fact: 'p95 2.3 s at 140 users', source: 'Stress run, VPS2' }],
        rationale: 'The NFR asks for 40 users at 1 s; 140 users is 3.5 times that, but headroom shrinks fast past 90.',
        validation: 'AI compared CPU, memory and database connections; only API CPU saturates.',
      },
    },
    { label: 'Errors', value: '0.3%', tone: 'green', trend: 'Target 1%' },
    { label: 'VPS2 CPU, peak', value: '71%', tone: 'green', trend: 'During the 40 user load test' },
  ]

  return (
    <Page
      code="S34"
      crumbs={[{ label: 'Verify and test', to: '/test' }, { label: 'Performance and load' }, { label: RELEASE }]}
      actions={{
        primary: { label: 'Run load test', onClick: () => run(load) },
        secondary: [{ label: 'Compare runs', onClick: () => setCompare(true) }, { label: 'Run soak, 4 h', onClick: () => run(soak) }],
      }}
      keyFigures={keyFigures}
      tips={[
        'Throughput flattens after 90 users while CPU climbs: the API workers are the limit. Two more workers move the breaking point past 200.',
        'The soak test shows memory growing 6 per cent an hour in the RQ worker. Run the 4 hour soak again after the fix.',
      ]}
    >
      <div className="tst-toolbar">
        <label htmlFor="perf-env" className="small muted">Run on</label>
        <select id="perf-env" className="input tst-select" value={env} onChange={(e) => setEnv(e.target.value as Env)}>
          <option value="VPS2">VPS2, test server</option>
          <option value="VPS1">VPS1, live server (light checks only)</option>
        </select>
        {env === 'VPS1' && <span className="disabled-reason">Load, stress, spike and soak are refused on VPS1.</span>}
      </div>

      <div className="grid g-wide-left">
        <Panel title="Response time against users" sub="seconds" id="response" badge={<Badge tone="blue">VPS2 only</Badge>}
          actions={<button className="btn btn-ghost btn-sm" onClick={() => setShowTable(!showTable)} aria-pressed={showTable}>{showTable ? 'Chart' : 'Table'}</button>}>
          {showTable ? (
            <DataTable
              caption="Response time by users"
              rows={perfUsers.map((u, i) => ({ u, p50: perfP50[i], p95: perfP95[i] }))}
              rowKey={(r) => String(r.u)}
              columns={[
                { key: 'u', header: 'Users', primary: true, render: (r) => r.u },
                { key: 'p50', header: 'p50', render: (r) => `${r.p50} s` },
                { key: 'p95', header: 'p95', render: (r) => `${r.p95} s` },
                { key: 't', header: 'Against target', render: (r) => <Badge tone={r.p95 > NFR_P95 ? 'red' : 'green'}>{r.p95 > NFR_P95 ? 'Above' : 'Within'}</Badge> },
              ]}
            />
          ) : <ResponseChart />}
        </Panel>

        <Panel title="Scenarios" id="scenarios">
          <ul className="tst-list">
            {scenarios.map((sc) => {
              const st = status(sc)
              const r = runs[sc.id]
              const refused = sc.kind === 'heavy' && env === 'VPS1'
              return (
                <li key={sc.id} className="tst-item">
                  <div className="tst-item-main">
                    <span className="tst-item-title">{sc.name}</span>
                    <span className="muted small">{sc.detail}{r?.state === 'done' ? `. Last run ${r.at} on ${r.env}` : ''}</span>
                    <span className="muted small">{sc.kind === 'heavy' ? 'Heavy, VPS2 only' : 'Light, VPS2 or VPS1'}</span>
                  </div>
                  <div className="tst-item-side">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    <button className="btn btn-secondary btn-sm" onClick={() => run(sc)} disabled={r?.state === 'running'} aria-label={`Run ${sc.name} on ${env}`} title={refused ? 'Refused on VPS1' : undefined}>
                      Run
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      <div className="grid g-wide-left">
        <Panel title="Throughput, requests a second" id="throughput">
          <BarChart
            label="Throughput by users"
            data={perfUsers.map((u, i) => ({
              label: String(u),
              value: perfThroughput[i],
              insight: i === perfUsers.length - 1 ? 'Throughput falls past the breaking point: API CPU is saturated.' : i >= 6 ? 'Flattening: each extra user adds little throughput.' : undefined,
            }))}
          />
        </Panel>

        <div className="stack">
          <Panel title="Breaking point and limiting resource" id="breaking">
            <div className="kv"><span className="k">Breaking point</span><span className="v">140 users, p95 2.3 s</span></div>
            {perfResources.map((res) => (
              <div key={res.label} className="tst-meter">
                <span>{res.label}</span>
                <div className="tst-track" role="progressbar" aria-label={`${res.label} use`} aria-valuenow={res.value} aria-valuemin={0} aria-valuemax={100}>
                  <div className={`tst-fill ${res.value >= 85 ? 'red' : res.value >= 60 ? 'amber' : ''}`} style={{ width: `${res.value}%` }} />
                </div>
                <span className="muted small">{res.value}%, {res.note}</span>
              </div>
            ))}
            <AiPanel
              title="AI reading and suggested fix"
              confirmLabel={fixSent ? 'Fix task created' : 'Create fix task'}
              onConfirm={fixSent ? undefined : () => {
                addTask({ title: 'Add two API workers and cap RQ memory', assignee: 'ZI', due: '19 Dec', column: 'To do', tag: 'Performance', tagTone: 'amber' })
                log('Confirmed AI performance fix', 'Add two API workers; rerun stress and soak')
                setFixSent(true)
                toast('Fix task created for Zain Israr. Rerun stress and soak after it merges.')
              }}
            >
              <p>The API workers saturate CPU at 140 users while the database has headroom. Adding two workers should move the breaking point past 200 users. Memory in the RQ worker grows 6 per cent an hour; recycle it every 500 jobs.</p>
              <p className="small mt">Confidence: high on CPU, medium on memory.</p>
            </AiPanel>
          </Panel>
        </div>
      </div>

      <Panel title="Results against NFR targets" id="targets" className="mt">
        <DataTable
          caption="Results against NFR targets"
          rows={perfTargets}
          rowKey={(r) => r.measure}
          columns={[
            { key: 'm', header: 'Measure', primary: true, render: (r) => r.measure },
            { key: 'v', header: 'Measured', render: (r) => r.measured },
            { key: 't', header: 'Target', render: (r) => r.target },
            { key: 'r', header: 'Result', render: (r) => <Badge tone={r.ok ? 'green' : 'amber'}>{r.ok ? 'Within' : 'Watch'}</Badge> },
          ]}
        />
      </Panel>

      <Modal open={compare} title="Compare runs" onClose={() => setCompare(false)}>
        <DataTable
          caption="Compare runs"
          rows={[
            { m: 'p95, 40 users', a: previousRun.p95, b: '0.82 s' },
            { m: 'Breaking point', a: `${previousRun.breaking} users`, b: '140 users' },
            { m: 'Throughput, 40 users', a: `${previousRun.throughput} a second`, b: '196 a second' },
            { m: 'Error rate', a: previousRun.errors, b: '0.3%' },
          ]}
          rowKey={(r) => r.m}
          columns={[
            { key: 'm', header: 'Measure', primary: true, render: (r) => r.m },
            { key: 'a', header: previousRun.name, render: (r) => r.a },
            { key: 'b', header: `${RELEASE}, 16 Dec`, render: (r) => r.b },
          ]}
        />
        <p className="tst-note">rc2 is faster at 40 users and breaks 30 users later. Throughput at 40 users is slightly lower because of the new audit hashing.</p>
      </Modal>
    </Page>
  )
}
