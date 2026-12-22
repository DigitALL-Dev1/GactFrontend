import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Modal, Page, Panel, Toggle, type KeyFigure } from '../../components/ui'
import { MONTHS, NFR, SERVER_SIZES } from '../../data/arch2'
import { useStore } from '../../state/store'
import '../../styles/arch2.css'

interface Params { users: number; builds: number; pings: number; media: number; size: number; months: number; prebuilt: boolean }
type FailureId = 'vps1' | 'db' | 'github'
const FAILURES: { id: FailureId; label: string; title: string }[] = [
  { id: 'vps1', label: 'VPS1 lost', title: 'Failure: VPS1 lost, simulated recovery' },
  { id: 'db', label: 'Database corrupted', title: 'Failure: database corrupted, simulated recovery' },
  { id: 'github', label: 'GitHub down', title: 'Failure: GitHub down, simulated recovery' },
]
interface Step { label: string; start: number; hours: number }
interface Result {
  cpu: number[]; disk: number[]; p95: number; cost: number; cpuEnd: number; diskCross: number | null; diskEnd: number
  recovery: Record<FailureId, { steps: Step[]; total: number }>
}

const r1 = (n: number) => Math.round(n * 10) / 10

/** Synthetic capacity and recovery model for Option A (one production host). */
function simulate(p: Params, option: 'A' | 'B' = 'A'): Result {
  const s = SERVER_SIZES[p.size]
  const cpu: number[] = []
  const disk: number[] = []
  for (let m = 0; m < p.months; m++) {
    const users = p.users * Math.pow(1.05, m)
    const load = users * 0.25 + p.builds * 1.5 + (p.pings / 1000) * 0.4 + 4
    const pingShare = option === 'B' ? 0.82 : 1
    cpu.push(Math.min(100, r1((load * pingShare * 6) / s.vcpu)))
    const media = option === 'B' ? 0 : p.media
    disk.push(Math.min(100, r1(((30 + (media + 2) * m) / s.diskGb) * 100)))
  }
  const crossIdx = disk.findIndex((d) => d >= NFR.disk)
  const p95 = Math.round(Math.max(0.2, 0.4 + 0.55 * Math.pow(p.users / 120, 1.2) * (6 / s.vcpu)) * 100) / 100
  const mediaF = 0.4 + 0.6 * (p.media / 12)
  const dbF = 0.7 + 0.3 * (p.users / 120)
  const provision = p.prebuilt ? 0.6 : 1.1
  const restoreDb = r1(1.3 * dbF)
  const restoreMedia = option === 'B' ? 0 : r1(1.9 * mediaF)
  const longest = Math.max(restoreDb, restoreMedia)
  const vps1: Step[] = [
    { label: 'Alert and decide', start: 0, hours: 0.5 },
    { label: 'Provision server', start: 0.5, hours: provision },
    { label: 'Restore database', start: 0.5 + provision, hours: restoreDb },
    ...(option === 'B' ? [] : [{ label: 'Restore Ping media, parallel', start: 0.5 + provision, hours: restoreMedia }]),
    { label: 'Verify, switch DNS', start: 0.5 + provision + longest, hours: 0.6 },
  ]
  const db: Step[] = [
    { label: 'Alert and decide', start: 0, hours: 0.3 },
    { label: 'Choose recovery point', start: 0.3, hours: 0.3 },
    { label: 'Restore database, PITR', start: 0.6, hours: restoreDb },
    { label: 'Verify audit chain', start: 0.6 + restoreDb, hours: 0.4 },
  ]
  const gh: Step[] = [
    { label: 'Alert and decide', start: 0, hours: 0.2 },
    { label: 'Switch remotes to Gitea', start: 0.2, hours: 0.3 },
    { label: 'Re-run blocked builds', start: 0.5, hours: 0.3 },
  ]
  const total = (st: Step[]) => r1(Math.max(...st.map((x) => x.start + x.hours)))
  return {
    cpu, disk, p95, cost: s.usd + (option === 'B' ? 25 : 0), cpuEnd: cpu[cpu.length - 1], diskCross: crossIdx >= 0 ? crossIdx : null, diskEnd: disk[disk.length - 1],
    recovery: { vps1: { steps: vps1, total: total(vps1) }, db: { steps: db, total: total(db) }, github: { steps: gh, total: total(gh) } },
  }
}

const DEFAULTS: Params = { users: 120, builds: 8, pings: 6000, media: 12, size: 1, months: 12, prebuilt: false }

function LineChart({ cpu, disk, months }: { cpu: number[]; disk: number[]; months: number }) {
  const W = 640, H = 250, L = 34, R = 10, T = 10, B = 28
  const x = (i: number) => L + (months <= 1 ? 0 : (i / (months - 1)) * (W - L - R))
  const y = (v: number) => T + (1 - v / 100) * (H - T - B)
  const path = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const step = 3
  return (
    <svg className="a2-line" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`CPU at peak from ${cpu[0]} to ${cpu[cpu.length - 1]} per cent; disk from ${disk[0]} to ${disk[disk.length - 1]} per cent; limit 80 per cent`}>
      {[0, 20, 40, 60, 80, 100].map((v) => (
        <g key={v}>
          <line className="grid-line" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
          <text className="axis" x={L - 6} y={y(v) + 4} textAnchor="end">{v}</text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={y(80)} y2={y(80)} stroke="var(--red-fg)" strokeWidth="2" />
      <path d={path(cpu)} fill="none" stroke="var(--chart-green)" strokeWidth="2.5" />
      <path d={path(disk)} fill="none" stroke="#d97706" strokeWidth="2.5" />
      {cpu.map((v, i) => <circle key={`c${i}`} cx={x(i)} cy={y(v)} r="3" fill="var(--chart-green)"><title>{`${MONTHS[i % 12]}: CPU ${v}%`}</title></circle>)}
      {disk.map((v, i) => <circle key={`d${i}`} cx={x(i)} cy={y(v)} r="3" fill="#d97706"><title>{`${MONTHS[i % 12]}: disk ${v}%`}</title></circle>)}
      {cpu.map((_, i) => (i % step === 0 || i === months - 1) && <text key={`m${i}`} className="axis" x={x(i)} y={H - 8} textAnchor="middle">{MONTHS[i % 12]}</text>)}
    </svg>
  )
}

function Gantt({ steps, limit }: { steps: Step[]; limit: number }) {
  const max = Math.max(limit + 0.6, ...steps.map((s) => s.start + s.hours)) * 1.05
  const pct = (h: number) => `${(h / max) * 100}%`
  return (
    <div className="a2-gantt" role="list" aria-label="Recovery steps">
      {steps.map((s) => {
        const over = s.start + s.hours > limit
        return (
          <div key={s.label} style={{ display: 'contents' }} role="listitem">
            <span>{s.label}</span>
            <div className="a2-gantt-track" aria-label={`${s.label}: starts at ${r1(s.start)} hours, takes ${r1(s.hours)} hours`}>
              <div className={`a2-gantt-bar ${over ? 'over' : ''}`} style={{ left: pct(s.start), width: pct(s.hours) }} />
              <span className="a2-gantt-val" style={{ left: `calc(${pct(s.start + s.hours)} + 6px)` }}>{r1(s.hours)} h</span>
              {s === steps[steps.length - 1] && <div className="a2-gantt-limit" style={{ left: pct(limit) }}><span>NFR {limit} h</span></div>}
            </div>
          </div>
        )
      })}
      {steps.length > 0 && <div style={{ gridColumn: '2', height: 14 }} />}
    </div>
  )
}

function Slider({ id, label, value, display, min, max, step = 1, onChange, assumed, onConfirm }: {
  id: string; label: string; value: number; display: string; min: number; max: number; step?: number; onChange: (v: number) => void; assumed?: boolean; onConfirm?: () => void
}) {
  return (
    <div className="a2-slider">
      <div className="row"><label htmlFor={id}>{label}</label><span className={`v ${assumed ? 'assumed' : ''}`}>{display}</span></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={display} />
      {assumed && (
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="small" style={{ color: 'var(--amber-fg)' }}>Assumed, size to confirm</span>
          {onConfirm && <button className="btn btn-secondary btn-sm" onClick={onConfirm}>Confirm size</button>}
        </div>
      )}
    </div>
  )
}

interface Run { n: number; at: string; params: Params; result: Result; seconds: number; assumptions: number; failures: FailureId[] }

/** S15 Simulation lab (FR-ARC-14). */
export default function SimulationLab() {
  const { log, toast } = useStore()
  const [p, setP] = useState<Params>(DEFAULTS)
  const [sizeConfirmed, setSizeConfirmed] = useState(false)
  const [prebuiltConfirmed, setPrebuiltConfirmed] = useState(false)
  const [failures, setFailures] = useState<Record<FailureId, boolean>>({ vps1: true, db: false, github: false })
  const [view, setView] = useState<FailureId>('vps1')
  const [runs, setRuns] = useState<Run[]>([{ n: 6, at: '17 Dec 01:55', params: DEFAULTS, result: simulate(DEFAULTS), seconds: 41, assumptions: 1, failures: ['vps1', 'db', 'github'] }])
  const [running, setRunning] = useState(false)
  const [compare, setCompare] = useState(false)

  const live = simulate(p)
  const last = runs[0]
  const stale = JSON.stringify(last.params) !== JSON.stringify(p)
  const res = last.result
  const assumptions = (sizeConfirmed ? 0 : 1) + (p.prebuilt && !prebuiltConfirmed ? 1 : 0)
  const set = <K extends keyof Params>(k: K, v: Params[K]) => setP((x) => ({ ...x, [k]: v }))
  const chosen = FAILURES.filter((f) => failures[f.id])
  const shownFailure = failures[view] ? view : chosen[0]?.id

  function run() {
    if (!chosen.length) { toast('Pick at least one failure to inject.', 'red'); return }
    setRunning(true)
    const params = p
    setTimeout(() => {
      const n = runs[0].n + 1
      const seconds = 30 + Math.round(Math.random() * 20)
      setRuns((list) => [{ n, at: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), params, result: simulate(params), seconds, assumptions, failures: chosen.map((f) => f.id) }, ...list])
      setRunning(false)
      log('Ran simulation', `Option A run ${n}: ${params.users} users, ${SERVER_SIZES[params.size].label}, failures ${chosen.map((f) => f.label).join(', ')}`)
      toast(`Run ${n} finished in ${seconds} seconds.`)
    }, 1200)
  }

  const results: { label: string; detail: string; state: 'Within' | 'Act' | 'Over' }[] = [
    { label: `p95 at ${last.params.users} users`, detail: `${res.p95} s, NFR ${NFR.p95} s`, state: res.p95 <= NFR.p95 ? 'Within' : 'Over' },
    { label: `CPU, ${MONTHS[(last.params.months - 1) % 12]}`, detail: `${res.cpuEnd}%, limit ${NFR.cpu}%`, state: res.cpuEnd <= NFR.cpu ? 'Within' : 'Over' },
    {
      label: res.diskCross !== null ? `Disk, ${MONTHS[res.diskCross % 12]}` : 'Disk', detail: res.diskCross !== null ? `Reaches ${NFR.disk}%` : `${res.diskEnd}% at the end`,
      state: res.diskCross === null ? 'Within' : 'Act',
    },
    ...FAILURES.filter((f) => last.failures.includes(f.id)).map((f) => ({
      label: `Recovery, ${f.label}`, detail: `${res.recovery[f.id].total} h, NFR ${NFR.recoveryH} h`, state: (res.recovery[f.id].total <= NFR.recoveryH ? 'Within' : 'Over') as 'Within' | 'Over',
    })),
    { label: 'Hosting', detail: `USD ${res.cost}, budget ${NFR.budget}`, state: res.cost <= NFR.budget ? 'Within' : 'Over' },
  ]
  const tone = (s: string) => (s === 'Within' ? 'green' : s === 'Act' ? 'amber' : 'red') as 'green' | 'amber' | 'red'

  const b = simulate(last.params, 'B')
  const rec = res.recovery.vps1.total

  const keyFigures: KeyFigure[] = [
    { label: 'Peak users', value: last.params.users, tone: 'blue' },
    { label: 'p95 at peak', value: `${res.p95} s`, tone: res.p95 <= NFR.p95 ? 'green' : 'red' },
    { label: 'Hosting', value: `USD ${res.cost}`, tone: res.cost <= NFR.budget ? 'green' : 'red', trend: `Budget USD ${NFR.budget} a month` },
    { label: 'Recovery, VPS1 lost', value: `${rec} h`, tone: rec <= NFR.recoveryH ? 'green' : 'amber',
      why: rec > NFR.recoveryH ? {
        reasons: [`Restoring Ping media takes ${res.recovery.vps1.steps.find((s) => s.label.startsWith('Restore Ping'))?.hours ?? 0} h and sets the critical path.`, `Provisioning a new server takes ${last.params.prebuilt ? 0.6 : 1.1} h.`],
        facts: [{ fact: `Recovery NFR is ${NFR.recoveryH} hours`, source: 'NFR-012, S08' }, { fact: `Run ${last.n} total ${rec} h`, source: `S15 run ${last.n}` }],
        rationale: 'Pre-built server images or moving old media to object storage both bring the total under the NFR.',
        validation: 'AI replayed the 15 Dec drill on S38; the simulated steps match it within 10 per cent.',
      } : undefined },
  ]

  return (
    <Page
      code="S15"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'Simulation lab' }, { label: 'Option A' }]}
      headerExtra={<Badge tone={stale ? 'amber' : 'green'}>{stale ? `Changed since run ${last.n}` : `Run ${last.n}`}</Badge>}
      actions={{
        primary: { label: running ? 'Running...' : 'Run simulation', disabled: running || !chosen.length, reason: !chosen.length ? 'Pick at least one failure to inject.' : 'A run is in progress.', onClick: run },
        secondary: [
          { label: 'Save scenario', onClick: () => { log('Saved scenario', `Option A: ${p.users} users, ${p.builds} builds, ${p.media} GB a month, ${SERVER_SIZES[p.size].label}`); toast('Scenario saved. It can be reopened from the decision records.', 'blue') } },
          { label: 'Compare with B', onClick: () => setCompare(true) },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        res.diskCross !== null
          ? `Disk reaches 80 per cent in ${MONTHS[res.diskCross % 12]} at ${last.params.media} GB of media a month. Plan a media volume or retention rule before then.`
          : 'Disk stays under 80 per cent for the whole period.',
        rec > NFR.recoveryH ? `Recovery is ${rec} h, just over the NFR. Pre-built server images save about 30 minutes.` : `Recovery is ${rec} h, within the ${NFR.recoveryH} h NFR.`,
        'Assumptions stay flagged until confirmed; results that rest on them are marked provisional.',
      ]}
    >
      <div className="a2-grid-lr">
        <Panel title="What-if parameters" id="s15-params">
          <Slider id="sl-users" label="Users at peak" value={p.users} display={String(p.users)} min={10} max={400} step={10} onChange={(v) => set('users', v)} />
          <Slider id="sl-builds" label="Builds at once" value={p.builds} display={String(p.builds)} min={1} max={20} onChange={(v) => set('builds', v)} />
          <Slider id="sl-pings" label="Ping messages a day" value={p.pings} display={p.pings.toLocaleString('en-GB')} min={0} max={20000} step={500} onChange={(v) => set('pings', v)} />
          <Slider id="sl-media" label="Media growth a month" value={p.media} display={`${p.media} GB`} min={0} max={40} onChange={(v) => set('media', v)} />
          <Slider
            id="sl-size" label="VPS1 size" value={p.size} display={SERVER_SIZES[p.size].label} min={0} max={SERVER_SIZES.length - 1}
            onChange={(v) => { set('size', v); setSizeConfirmed(false) }}
            assumed={!sizeConfirmed}
            onConfirm={() => { setSizeConfirmed(true); log('Confirmed assumption', `VPS1 size ${SERVER_SIZES[p.size].label}`); toast('Server size confirmed.') }}
          />
          <Slider id="sl-months" label="Months ahead" value={p.months} display={String(p.months)} min={6} max={24} onChange={(v) => set('months', v)} />
          <Toggle label="Pre-built server images" checked={p.prebuilt} onChange={(v) => { set('prebuilt', v); setPrebuiltConfirmed(false) }} />
          {p.prebuilt && !prebuiltConfirmed && (
            <div className="row small" style={{ justifyContent: 'space-between', color: 'var(--amber-fg)' }}>
              <span>Assumed: images rebuilt weekly</span>
              <button className="btn btn-secondary btn-sm" onClick={() => { setPrebuiltConfirmed(true); log('Confirmed assumption', 'Pre-built images rebuilt weekly') }}>Confirm</button>
            </div>
          )}
          <fieldset className="mt" style={{ border: 0, padding: 0 }}>
            <legend style={{ fontWeight: 700, marginBottom: 6 }}>Failure to inject</legend>
            {FAILURES.map((f) => (
              <label key={f.id} className="a2-check">
                <input type="checkbox" checked={failures[f.id]} onChange={(e) => { setFailures({ ...failures, [f.id]: e.target.checked }); if (e.target.checked) setView(f.id) }} />
                {f.label}
              </label>
            ))}
          </fieldset>
        </Panel>

        <div className="stack">
          <Panel title={`Capacity headroom, VPS1, ${p.months} months`} id="s15-capacity" sub="per cent used, live preview">
            <div className="a2-legend" aria-hidden="true">
              <span><i style={{ background: 'var(--chart-green)' }} />CPU at peak</span>
              <span><i style={{ background: '#d97706' }} />Disk</span>
              <span><i style={{ background: 'var(--red-fg)' }} />Limit 80</span>
            </div>
            <LineChart cpu={live.cpu} disk={live.disk} months={p.months} />
          </Panel>
          <Panel
            title={shownFailure ? FAILURES.find((f) => f.id === shownFailure)!.title : 'Simulated recovery'}
            id="s15-failure"
            sub="hours"
            actions={chosen.length > 1 ? (
              <div className="seg static" role="tablist" aria-label="Failure shown">
                {chosen.map((f) => <button key={f.id} role="tab" aria-selected={shownFailure === f.id} className={shownFailure === f.id ? 'on' : ''} onClick={() => setView(f.id)}>{f.label}</button>)}
              </div>
            ) : undefined}
          >
            {shownFailure ? <Gantt steps={live.recovery[shownFailure].steps} limit={NFR.recoveryH} /> : <p className="muted">Pick a failure to inject.</p>}
            {shownFailure && <p className="small mt">Total {live.recovery[shownFailure].total} h against the NFR of {NFR.recoveryH} h.</p>}
          </Panel>
        </div>

        <div className="stack">
          <Panel title="Results against NFRs" id="s15-results" sub={`Run ${last.n}, ${last.seconds} s`}
            badge={last.assumptions > 0 ? <Badge tone="amber">Provisional</Badge> : <Badge tone="green">Confirmed</Badge>}>
            {stale && <p className="disabled-reason">Parameters changed since run {last.n}. Run the simulation to refresh.</p>}
            <ul className="a2-list">
              {results.map((r) => (
                <li key={r.label}>
                  <div><div className="t">{r.label}</div><div className="s">{r.detail}</div></div>
                  <Badge tone={tone(r.state)}>{r.state}</Badge>
                </li>
              ))}
            </ul>
            {last.assumptions > 0 && <p className="small" style={{ color: 'var(--amber-fg)' }}>{last.assumptions} assumption{last.assumptions > 1 ? 's' : ''} not confirmed at run time.</p>}
            <p className="muted small mt">Results feed <Link to="/architecture/decisions">S16 Decision records</Link> and the <Link to="/architecture/review">S17 review pack</Link>.</p>
          </Panel>
          <Panel title="Runs" id="s15-runs">
            <ul className="a2-list">
              {runs.map((r) => (
                <li key={r.n}>
                  <div><div className="t">Run {r.n}</div><div className="s">{r.at}, {r.params.users} users, {SERVER_SIZES[r.params.size].label}, {r.seconds} s</div></div>
                  <Badge tone={r.assumptions ? 'amber' : 'green'}>{r.assumptions ? 'Provisional' : 'Confirmed'}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Modal open={compare} title="Option A compared with Option B" onClose={() => setCompare(false)}>
        <div className="stack">
          <p>Option A keeps one production host. Option B puts Ping on its own server. Both use the parameters of run {last.n}.</p>
          <div className="table-wrap">
            <table className="data-table">
              <caption className="sr-only">Option A against Option B</caption>
              <thead><tr><th scope="col">Measure</th><th scope="col">Option A</th><th scope="col">Option B</th><th scope="col">NFR</th></tr></thead>
              <tbody>
                <tr><td>p95 at peak</td><td>{res.p95} s</td><td>{r1(res.p95 * 0.92)} s</td><td>{NFR.p95} s</td></tr>
                <tr><td>CPU at the end</td><td>{res.cpuEnd}%</td><td>{b.cpuEnd}%</td><td>{NFR.cpu}%</td></tr>
                <tr><td>Disk at the end</td><td>{res.diskEnd}%</td><td>{b.diskEnd}%</td><td>{NFR.disk}%</td></tr>
                <tr><td>Recovery, VPS1 lost</td><td>{res.recovery.vps1.total} h</td><td>{b.recovery.vps1.total} h, Ping 1 h</td><td>{NFR.recoveryH} h</td></tr>
                <tr><td>Hosting a month</td><td>USD {res.cost}</td><td>USD {b.cost}</td><td>USD {NFR.budget}</td></tr>
              </tbody>
            </table>
          </div>
          <AiPanel title="AI reading of the comparison">
            <p>Option B meets the recovery NFR and keeps disk headroom, for USD {b.cost - res.cost} more a month. Option A with pre-built images is within budget and recovers in about {simulate({ ...last.params, prebuilt: true }).recovery.vps1.total} h. This feeds ADR-010.</p>
          </AiPanel>
        </div>
      </Modal>
    </Page>
  )
}
