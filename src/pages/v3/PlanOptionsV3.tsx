import { useEffect, useMemo, useState } from 'react'
import { AiPanel, Badge, Field, Modal, Page, Panel, Sparkle, type KeyFigure } from '../../components/ui'
import { SecondFactorModal } from '../../components/Decision'
import {
  DEFAULT_PARAMS, PARAM_DEFS, PRESETS, SCENARIOS_KEY, SCOPE_LEVELS, simulate,
  type Forecast, type PlanParams, type SavedScenario,
} from '../../data/design'
import { useStore } from '../../state/store'
import '../../styles/design.css'

const usd = (n: number) => `USD ${Math.round(n).toLocaleString('en-US')}`
const n0 = (n: number) => Math.round(n).toLocaleString('en-US')
const BASIS = '14 past builds in the cost history, token prices of 1 Dec 2026'
let rateFlagLogged = false

interface Proposal {
  params: PlanParams
  changes: { label: string; from: string; to: string; effect: number }[]
  p50: number
  p80: number
  days: number
  chance: number
  tradeoffs: string[]
}

const TRADEOFF: Partial<Record<keyof PlanParams, (from: number, to: number) => string>> = {
  scope: (f, t) => f - t === 1 ? 'Two Should items, the GCOM export and S60 report scheduling, move to phase 2' : `Scope drops to ${SCOPE_LEVELS[t]}; ${f - t} steps of scope move to a later phase`,
  reviewRounds: (f, t) => `${f - t} review round${f - t > 1 ? 's' : ''} fewer per screen, plus a 10 minute call; rework risk rises slightly`,
  automation: (_f, t) => `Agents build ${t}% of packets; each builder reviews more agent work`,
  claudeShare: (_f, t) => `More packets on Codex (${100 - t}%) at a lower token price; Claude still reviews`,
  parallelSlots: (_f, t) => `${t} agent packets at once; higher peak load on the VPS2 runners`,
  builders: (_f, t) => `${t} builder${t > 1 ? 's' : ''}; the timeline grows`,
  hoursPerDay: (_f, t) => `${t} hours per day per builder`,
}
const WEIGHT: Partial<Record<keyof PlanParams, number>> = { scope: 3, reviewRounds: 1.2, automation: 0.08, claudeShare: 0.025, parallelSlots: 0.3, builders: 0.9 }

function fmt(key: keyof PlanParams, v: number) { return PARAM_DEFS.find((d) => d.key === key)!.fmt(v) }

/** Searches the allowed ranges for parameter sets whose P80 meets the target, with the fewest and smallest changes. */
function solve(base: PlanParams, target: number): { proposals: Proposal[]; closest: { p80: number; params: PlanParams } | null } {
  const range = (v: number, deltas: number[], min: number, max: number) => [...new Set(deltas.map((d) => v + d).filter((x) => x >= min && x <= max))]
  const cands: PlanParams[] = []
  for (const scope of range(base.scope, [0, -1, -2], 0, 3))
    for (const reviewRounds of range(base.reviewRounds, [0, -1], 1, 4))
      for (const automation of range(base.automation, [0, 5, 10, 15], 40, 90))
        for (const claudeShare of range(base.claudeShare, [0, -20, -40], 0, 100))
          for (const parallelSlots of range(base.parallelSlots, [0, 1], 1, 6))
            for (const builders of range(base.builders, [0, -1], 1, 4))
              cands.push({ ...base, scope, reviewRounds, automation, claudeShare, parallelSlots, builders })
  const score = (p: PlanParams) => (Object.keys(WEIGHT) as (keyof PlanParams)[]).reduce((s, k) => s + Math.abs(p[k] - base[k]) * (WEIGHT[k] ?? 0), 0)
  const quick = cands.map((p) => ({ p, f: simulate(p, 300) }))
  const closestQ = [...quick].sort((x, y) => x.f.p80 - y.f.p80)[0]
  const meeting = quick.filter((q) => q.f.p80 <= target * 0.995 && score(q.p) > 0).sort((x, y) => score(x.p) - score(y.p) || x.f.p80 - y.f.p80)
  const picked: PlanParams[] = []
  const signatures = new Set<string>()
  const baseF = simulate(base)
  for (const q of meeting) {
    const sig = (Object.keys(WEIGHT) as (keyof PlanParams)[]).filter((k) => q.p[k] !== base[k]).join(',')
    if (signatures.has(sig)) continue
    const full = simulate(q.p)
    if (full.p80 > target) continue
    signatures.add(sig)
    picked.push(q.p)
    if (picked.length === 3) break
  }
  const proposals = picked.map((p): Proposal => {
    const f = simulate(p)
    const keys = (Object.keys(WEIGHT) as (keyof PlanParams)[]).filter((k) => p[k] !== base[k])
    return {
      params: p, p50: f.p50, p80: f.p80, days: f.days50, chance: f.chance(target),
      changes: keys.map((k) => ({ label: PARAM_DEFS.find((d) => d.key === k)!.label, from: fmt(k, base[k]), to: fmt(k, p[k]), effect: simulate({ ...base, [k]: p[k] }).p80 - baseF.p80 })),
      tradeoffs: keys.map((k) => TRADEOFF[k]?.(base[k], p[k]) ?? '').filter(Boolean),
    }
  })
  return { proposals, closest: proposals.length ? null : closestQ ? { p80: simulate(closestQ.p).p80, params: closestQ.p } : null }
}

/* ------------------------------------------------------------------ Charts (inline SVG) */

function SpendChart({ f, target }: { f: Forecast; target: number }) {
  const W = 560, H = 250, L = 44, R = 92, T = 12, B = 26
  const xMax = Math.ceil(f.days80) + 1
  const yMax = Math.ceil((Math.max(f.p80, target) * 1.2) / 500) * 500
  const sx = (d: number) => L + (d / xMax) * (W - L - R)
  const sy = (c: number) => T + (1 - c / yMax) * (H - T - B)
  const g = (v: number) => 1 / (1 + Math.exp(-9 * (v - 0.5)))
  const s = (u: number) => (g(Math.min(1, Math.max(0, u))) - g(0)) / (g(1) - g(0))
  const curve = (cost: number, days: number) => (t: number) => cost * s(t / days)
  const c20 = curve(f.p20, f.days20), c50 = curve(f.p50, f.days50), c80 = curve(f.p80, f.days80)
  const ts = Array.from({ length: 61 }, (_, i) => (i * xMax) / 60)
  const upper = ts.map((t) => `${sx(t)},${sy(Math.max(c20(t), c80(t)))}`)
  const lower = ts.map((t) => `${sx(t)},${sy(Math.min(c20(t), c80(t)))}`).reverse()
  const labels = [{ k: 'P80', v: f.p80 }, { k: 'P50', v: f.p50 }, { k: 'P20', v: f.p20 }].map((l) => ({ ...l, y: sy(l.v) }))
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 13) labels[i].y = labels[i - 1].y + 13
  const xStep = xMax > 12 ? 4 : 2
  return (
    <svg className="v3-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Predicted cumulative spend: P20 ${usd(f.p20)}, P50 ${usd(f.p50)}, P80 ${usd(f.p80)} against a target of ${usd(target)}, about ${f.days50.toFixed(1)} days at P50.`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const v = (yMax / 4) * i
        return <g key={i}><line className="axis" x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} /><text x={L - 6} y={sy(v) + 4} textAnchor="end">{n0(v)}</text></g>
      })}
      {Array.from({ length: Math.floor(xMax / xStep) + 1 }, (_, i) => i * xStep).map((d) => <text key={d} x={sx(d)} y={H - 8} textAnchor="middle">Day {d}</text>)}
      <polygon className="band" points={[...upper, ...lower].join(' ')} />
      <polyline className="p50" points={ts.map((t) => `${sx(t)},${sy(c50(t))}`).join(' ')} />
      <line className="target" x1={L} x2={W - R} y1={sy(target)} y2={sy(target)} />
      <text className="target-label" x={L + 8} y={sy(target) - 6}>Target {usd(target)}</text>
      {labels.map((l) => <text key={l.k} x={W - R + 6} y={l.y + 4} className={l.k === 'P50' ? 'strong' : ''}>{l.k} {n0(l.v)}</text>)}
    </svg>
  )
}

interface TradePoint { label: string; days: number; cost: number; kind: 'preset' | 'current' | 'ai' | 'saved' }
function TradeChart({ points, target }: { points: TradePoint[]; target: number }) {
  const W = 300, H = 230, L = 40, R = 14, T = 12, B = 24
  const xs = points.map((p) => p.days), ys = [...points.map((p) => p.cost), target]
  const x0 = Math.floor(Math.min(...xs) - 1), x1 = Math.ceil(Math.max(...xs) + 1)
  const y0 = Math.floor((Math.min(...ys) * 0.85) / 250) * 250, y1 = Math.ceil((Math.max(...ys) * 1.08) / 250) * 250
  const sx = (d: number) => L + ((d - x0) / (x1 - x0)) * (W - L - R)
  const sy = (c: number) => T + (1 - (c - y0) / (y1 - y0)) * (H - T - B)
  const presets = points.filter((p) => p.kind === 'preset').sort((a, b) => a.days - b.days)
  const color = { preset: '#56625d', current: 'var(--primary)', ai: 'var(--violet)', saved: '#9aa5a0' }
  return (
    <svg className="v3-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Cost against timeline: ${points.map((p) => `${p.label} ${usd(p.cost)} in ${p.days.toFixed(1)} days`).join('; ')}.`}>
      {[0, 1, 2, 3].map((i) => { const v = y0 + ((y1 - y0) / 3) * i; return <text key={i} x={L - 4} y={sy(v) + 4} textAnchor="end">{n0(v)}</text> })}
      {[0, 1, 2, 3].map((i) => { const d = x0 + ((x1 - x0) / 3) * i; return <text key={i} x={sx(d)} y={H - 6} textAnchor="middle">{d.toFixed(0)} d</text> })}
      <line className="axis" x1={L} x2={W - R} y1={H - B} y2={H - B} />
      <polyline points={presets.map((p) => `${sx(p.days)},${sy(p.cost)}`).join(' ')} fill="none" stroke="#9aa5a0" strokeDasharray="3 3" />
      <line className="target" x1={L} x2={W - R} y1={sy(target)} y2={sy(target)} />
      {points.map((p) => (
        <g key={`${p.kind}-${p.label}`}>
          <circle cx={sx(p.days)} cy={sy(p.cost)} r={p.kind === 'current' ? 7 : p.kind === 'saved' ? 4 : 5.5} fill={color[p.kind]}><title>{`${p.label}: ${usd(p.cost)}, ${p.days.toFixed(1)} days`}</title></circle>
          <text x={sx(p.days) + 8} y={sy(p.cost) - 6} style={{ fill: p.kind === 'ai' ? 'var(--violet-fg)' : p.kind === 'current' ? 'var(--primary)' : undefined, fontWeight: p.kind === 'current' || p.kind === 'ai' ? 700 : 400 }}>{p.label}</text>
        </g>
      ))}
    </svg>
  )
}

function Histogram({ f, target }: { f: Forecast; target: number }) {
  const W = 560, H = 140, L = 10, B = 22
  const min = Math.min(...f.costs), max = Math.max(...f.costs)
  const bins = 28
  const w = (max - min) / bins || 1
  const counts = Array.from({ length: bins }, () => 0)
  f.costs.forEach((c) => { counts[Math.min(bins - 1, Math.floor((c - min) / w))]++ })
  const top = Math.max(...counts)
  const bw = (W - 2 * L) / bins
  const sx = (c: number) => L + ((c - min) / (max - min || 1)) * (W - 2 * L)
  return (
    <svg className="v3-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Spread of ${f.runs} simulated runs from ${usd(min)} to ${usd(max)}; ${Math.round(f.chance(target) * 100)} per cent within the target.`}>
      {counts.map((c, i) => {
        const h = (c / top) * (H - B - 10)
        const mid = min + (i + 0.5) * w
        return <rect key={i} x={L + i * bw + 1} y={H - B - h} width={bw - 2} height={h} rx="1" fill={mid <= target ? 'var(--chart-green)' : '#d97706'}><title>{`${usd(min + i * w)} to ${usd(min + (i + 1) * w)}: ${c} runs`}</title></rect>
      })}
      {[{ k: 'P20', v: f.p20 }, { k: 'P50', v: f.p50 }, { k: 'P80', v: f.p80 }].map((p) => (
        <g key={p.k}><line x1={sx(p.v)} x2={sx(p.v)} y1={4} y2={H - B} stroke="var(--text)" strokeDasharray="2 2" /><text x={sx(p.v)} y={H - 6} textAnchor="middle" className="strong">{p.k}</text></g>
      ))}
      {target >= min && target <= max && <line className="target" x1={sx(target)} x2={sx(target)} y1={0} y2={H - B} />}
    </svg>
  )
}

/* ------------------------------------------------------------------ Page */

/** S20 Plan options, predictive (FR-INV-01 to 07): parameters, 1,000 simulated runs, Solve for budget, Go with caps. */
export default function PlanOptionsV3() {
  const { can, user, log, toast, planDecision, setPlanDecision, addDecision } = useStore()
  const [params, setParams] = useState<PlanParams>(DEFAULT_PARAMS)
  const [name, setName] = useState('Scenario A')
  const [targetText, setTargetText] = useState('1300')
  const target = Math.max(100, Number(targetText.replace(/[^\d.]/g, '')) || 1300)
  const [saved, setSaved] = useState<SavedScenario[]>(() => { try { return JSON.parse(localStorage.getItem(SCENARIOS_KEY) ?? '[]') as SavedScenario[] } catch { return [] } })
  const [solved, setSolved] = useState<ReturnType<typeof solve> | null>(null)
  const [propIdx, setPropIdx] = useState(0)
  const [rateSet, setRateSet] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [twoFactor, setTwoFactor] = useState(false)
  const [pending, setPending] = useState<'Pivot' | 'No-go' | null>(null)
  const [reason, setReason] = useState('')
  const [decided, setDecided] = useState<{ name: string; p50: number; p80: number; tokens: number; hours: number; days: number } | null>(null)

  useEffect(() => { localStorage.setItem(SCENARIOS_KEY, JSON.stringify(saved)) }, [saved])
  useEffect(() => {
    // FR-INV-07: an unset hourly rate is flagged as a placeholder and logged for CEO verification.
    if (rateFlagLogged) return
    rateFlagLogged = true
    log('Flagged placeholder hourly rate for CEO verification', `S20 Plan options, ${usd(DEFAULT_PARAMS.hourlyRate)} per hour`)
  }, [log])

  const f = useMemo(() => simulate(params), [params])
  const tornado = useMemo(() => {
    const base = simulate(params, 250).p50
    return PARAM_DEFS.map((d) => {
      const lo = simulate({ ...params, [d.key]: d.min }, 250).p50 - base
      const hi = simulate({ ...params, [d.key]: d.max }, 250).p50 - base
      return { label: d.label, lo: Math.min(lo, hi, 0), hi: Math.max(lo, hi, 0) }
    }).sort((a, b) => b.hi - b.lo - (a.hi - a.lo)).slice(0, 6)
  }, [params])
  const presetF = useMemo(() => PRESETS.map((p) => simulate(p.params, 500)), [])
  const chance = f.chance(target)
  const proposals = solved?.proposals ?? []
  const prop = proposals[propIdx]

  function setParam(k: keyof PlanParams, v: number) {
    setParams((p) => ({ ...p, [k]: v }))
  }
  function runSolve() {
    const res = solve(params, target)
    setSolved(res)
    setPropIdx(0)
    log('Asked AI to solve for budget', `${usd(target)} at P80, ${res.proposals.length} proposals`)
    if (!res.proposals.length) toast(`No parameter set within the allowed ranges meets ${usd(target)} at P80.`, 'violet')
  }
  function applyProposal(p: Proposal, i: number) {
    setParams(p.params)
    setName(`AI solve ${i + 1}`)
    log('Applied AI solve to parameters', `Option ${i + 1}, P80 ${usd(p.p80)}`)
    toast(`Option ${i + 1} applied to the sliders. Nothing is decided until Go.`)
  }
  function saveScenario(nm: string, p: PlanParams, source: SavedScenario['source']) {
    const fc = simulate(p)
    const sc: SavedScenario = { id: `sc${Date.now()}`, name: nm, params: p, p50: fc.p50, p80: fc.p80, days: fc.days50, source }
    setSaved((list) => [...list.filter((x) => x.name !== nm), sc])
    log('Saved plan scenario', `${nm}, P50 ${usd(fc.p50)}, P80 ${usd(fc.p80)}`)
    toast(`${nm} saved.`)
  }
  function rejectProposal(i: number) {
    log('Rejected AI solve option', `Option ${i + 1} for ${usd(target)}`)
    const rest = proposals.filter((_, j) => j !== i)
    setSolved(rest.length ? { proposals: rest, closest: null } : null)
    setPropIdx(0)
    toast(`Option ${i + 1} rejected.`, 'blue')
  }
  function load(nm: string, p: PlanParams) {
    setParams(p)
    setName(nm)
    toast(`${nm} loaded into the sliders.`, 'blue')
  }
  function go() {
    setTwoFactor(false)
    const snap = { name, p50: f.p50, p80: f.p80, tokens: f.tokens * 1.2, hours: f.hours * 1.15, days: f.days80 }
    setDecided(snap)
    setPlanDecision({ option: name, decision: 'Go', cap: Math.round(f.p80) })
    addDecision({ decision: `Cost baseline ${usd(f.p50)} and cap ${usd(f.p80)} from ${name}`, options: `${PRESETS.map((p) => p.name).join(', ')}, ${name}`, review: 'Daily re-forecast after G3', source: `S20, ${BASIS}` })
    toast(`Go recorded on ${name}. Baseline ${usd(f.p50)}, cap ${usd(f.p80)}.`)
  }

  const goReason = !can('approve') ? `Only the CEO records Go. You are signed in as ${user.role}.` : planDecision ? `${planDecision.decision} already recorded on ${planDecision.option}.` : undefined
  const over = (v: number) => v > target
  const keyFigures: KeyFigure[] = [
    { label: 'Target', value: usd(target), tone: 'blue' },
    { label: 'P50', value: usd(f.p50), tone: over(f.p50) ? 'amber' : 'green', ...(over(f.p50) ? { why: { reasons: [`Half the simulated runs cost more than ${usd(f.p50)}`, `${tornado[0]?.label} moves the cost most`], facts: [{ fact: `${f.runs} runs, P50 ${usd(f.p50)}`, source: 'S20 simulation' }, { fact: `Target ${usd(target)}`, source: 'Target budget field' }], rationale: 'The median run is above the target, so the plan is more likely than not to overspend.', validation: `Recomputed from ${f.runs} seeded runs on ${BASIS}.` } } : {}) },
    { label: 'P80', value: usd(f.p80), tone: over(f.p80) ? 'amber' : 'green', ...(over(f.p80) ? { why: { reasons: [`One run in five costs more than ${usd(f.p80)}`], facts: [{ fact: `P80 ${usd(f.p80)} against ${usd(target)}`, source: 'S20 simulation' }], rationale: 'Caps are set at P80. Solve for budget proposes changes that bring P80 to the target.', validation: `Recomputed from ${f.runs} seeded runs.` } } : {}) },
    { label: 'Within target', value: `${Math.round(chance * 100)}%`, tone: chance >= 0.8 ? 'green' : 'amber', ...(chance < 0.8 ? { why: { reasons: [`${Math.round(chance * 100)} per cent of runs cost ${usd(target)} or less`], facts: [{ fact: `${Math.round(chance * f.runs)} of ${f.runs} runs within target`, source: 'S20 simulation' }], rationale: 'A plan is comfortable when at least 80 per cent of runs meet the target.', validation: 'Counted directly from the simulated runs.' } } : {}) },
    { label: 'Timeline', value: `${Math.round(f.days50)} days`, tone: 'grey', trend: `P80 ${f.days80.toFixed(1)} days` },
  ]
  const topLow = [...tornado].sort((a, b) => a.lo - b.lo)[0]
  const tips = [
    `${topLow.label} moves the cost most: its lowest setting brings P50 to about ${usd(f.p50 + topLow.lo)}.`,
    rateSet ? `${Math.round(chance * 100)} per cent of runs meet ${usd(target)}. Solve for budget proposes up to three parameter sets that meet it at P80.` : 'Hourly rates are placeholders. The forecast firms up once the CEO sets them.',
  ]

  const points: TradePoint[] = [
    ...PRESETS.map((p, i) => ({ label: p.name, days: presetF[i].days50, cost: presetF[i].p50, kind: 'preset' as const })),
    ...saved.filter((s) => s.name !== name).map((s) => ({ label: s.name, days: s.days, cost: s.p50, kind: 'saved' as const })),
    ...(prop ? [{ label: 'AI solve', days: prop.days, cost: prop.p50, kind: 'ai' as const }] : []),
    { label: name, days: f.days50, cost: f.p50, kind: 'current' as const },
  ]
  const span = Math.max(1, ...tornado.map((t) => Math.max(-t.lo, t.hi)))

  return (
    <Page
      code="S20"
      title="Plan options"
      crumbs={[{ label: 'Invest', to: '/invest' }, { label: 'Plan options' }]}
      actions={{
        primary: { label: `Go with ${name}`, onClick: () => setTwoFactor(true), disabled: !!goReason, reason: goReason },
        secondary: [
          { label: 'Save scenario', onClick: () => { setSaveName(name.startsWith('AI solve') || saved.some((s) => s.name === name) ? `Scenario ${String.fromCharCode(65 + saved.length)}` : name); setSaveOpen(true) } },
          { label: 'Pivot', onClick: () => setPending('Pivot'), disabled: !!goReason, reason: goReason },
        ],
        escalate: { label: 'No-go', onClick: () => setPending('No-go'), disabled: !!goReason, reason: goReason },
      }}
      keyFigures={keyFigures}
      tips={tips}
      tipsBasis={`Tips are drawn from the live simulation and ${BASIS}.`}
    >
      <div className="v3-grid v3-plan">
        <Panel id="s20-params" title="Parameters" sub={name}>
          {PARAM_DEFS.map((d) => {
            const v = params[d.key]
            const placeholder = d.key === 'hourlyRate' && !rateSet
            return (
              <div key={d.key} className="v3-param">
                <div className="v3-param-head">
                  <label htmlFor={`p-${d.key}`}>{d.label}</label>
                  <output htmlFor={`p-${d.key}`} className={placeholder ? 'placeholder' : ''}>{d.fmt(v)}</output>
                </div>
                <input id={`p-${d.key}`} type="range" min={d.min} max={d.max} step={d.step} value={v} aria-valuetext={d.fmt(v)} onChange={(e) => setParam(d.key, Number(e.target.value))} />
                {placeholder ? (
                  <div className="hint warn">Placeholder until the CEO sets rates.{can('approve') && <> <button className="link-btn" onClick={() => { setRateSet(true); log('Confirmed hourly rate', `${usd(v)} per hour`) }}>Confirm {usd(v)}</button></>}</div>
                ) : d.hint ? <div className="hint">{d.hint}</div> : null}
              </div>
            )
          })}
          <div className="mt">
            <Field label="Target budget, USD" htmlFor="s20-target">
              <input id="s20-target" className="input" inputMode="numeric" value={targetText} onChange={(e) => setTargetText(e.target.value)} />
            </Field>
            <button className="btn btn-ai btn-block mt" onClick={runSolve}><Sparkle /> Solve for budget</button>
          </div>
        </Panel>

        <div className="stack">
          <Panel id="s20-spend" title={`Predicted spend, ${name}`} sub={`${n0(f.runs)} simulated runs`} badge={<Badge tone="blue">Updates as you move</Badge>}>
            <SpendChart f={f} target={target} />
          </Panel>

          {solved && (
            <AiPanel title={proposals.length ? `Solve for ${usd(target)} at P80` : `No set meets ${usd(target)} at P80`} className="v3-solve">
              {prop ? (
                <>
                  {proposals.length > 1 && (
                    <div className="row" role="tablist" aria-label="AI options">
                      {proposals.map((_, i) => <button key={i} role="tab" aria-selected={i === propIdx} className={`v3-tool ${i === propIdx ? 'on' : ''}`} onClick={() => setPropIdx(i)}>Option {i + 1}</button>)}
                    </div>
                  )}
                  <table>
                    <thead><tr><th scope="col">Change</th><th scope="col">From</th><th scope="col">To</th><th scope="col">P80 effect</th></tr></thead>
                    <tbody>
                      {prop.changes.map((c) => <tr key={c.label}><td>{c.label}</td><td>{c.from}</td><td>{c.to}</td><td>{c.effect <= 0 ? '' : '+'}{n0(c.effect)}</td></tr>)}
                    </tbody>
                  </table>
                  <p>Result: P50 {usd(prop.p50)}, P80 {usd(prop.p80)}, {prop.days.toFixed(1)} days, {Math.round(prop.chance * 100)} per cent chance within target.</p>
                  <p>Trade-offs: {prop.tradeoffs.join('; ')}.</p>
                  <p className="muted small">Basis: {BASIS}; 1,000 simulated runs.{!rateSet ? ' Hourly rate is a placeholder.' : ''}</p>
                  <div className="ai-actions">
                    <button className="btn btn-ai" onClick={() => applyProposal(prop, propIdx)}>Apply to sliders</button>
                    <button className="btn btn-secondary" onClick={() => saveScenario(`AI solve ${propIdx + 1}`, prop.params, 'AI solve')}>Save as scenario</button>
                    <button className="btn btn-secondary" onClick={() => rejectProposal(propIdx)}>Reject</button>
                    {proposals.length > 1 && <button className="btn btn-ghost" onClick={() => setPropIdx((propIdx + 1) % proposals.length)}>Other options</button>}
                  </div>
                </>
              ) : (
                <>
                  <p>No parameter set within the allowed ranges meets {usd(target)} at P80.{solved.closest && ` The closest reaches P80 ${usd(solved.closest.p80)} with scope ${SCOPE_LEVELS[solved.closest.params.scope]}.`}</p>
                  <p className="muted small">Basis: {BASIS}. Raise the target or change scope on S09 to widen the ranges.</p>
                  <div className="ai-actions"><button className="btn btn-ghost" onClick={() => setSolved(null)}>Dismiss</button></div>
                </>
              )}
            </AiPanel>
          )}

          <div className="grid g-2">
            <Panel id="s20-trade" title="Cost against timeline" sub="USD, P50">
              <TradeChart points={points} target={target} />
            </Panel>
            <Panel id="s20-drivers" title="What moves the cost" sub="USD, P50">
              <div role="list" aria-label="Cost drivers">
                {tornado.map((t) => (
                  <div key={t.label} className="v3-tornado-row" role="listitem" aria-label={`${t.label}: lowers P50 by up to ${usd(-t.lo)}, raises it by up to ${usd(t.hi)}`}>
                    <span>{t.label}</span>
                    <span className="v3-tornado-bar">
                      <span className="lo" style={{ width: `${(-t.lo / span) * 50}%` }} />
                      <span className="hi" style={{ width: `${(t.hi / span) * 50}%` }} />
                      <span className="mid" />
                    </span>
                  </div>
                ))}
              </div>
              <p className="muted small" style={{ textAlign: 'center' }}>lower cost | higher cost</p>
            </Panel>
          </div>

          <Panel id="s20-spread" title={`Spread of ${n0(f.runs)} runs`} sub={`${Math.round(chance * 100)}% within ${usd(target)}`}>
            <Histogram f={f} target={target} />
          </Panel>
        </div>

        <div className="stack">
          <Panel id="s20-scenarios" title="Scenarios">
            {PRESETS.map((p, i) => (
              <button key={p.name} type="button" className="v3-scenario" onClick={() => load(p.name, p.params)}>
                <span><strong>{p.name}</strong><br /><span className="muted small">{usd(presetF[i].p50)}, {Math.round(presetF[i].days50)} days, {p.note}</span></span>
                {p.recommended && <Badge tone="green">Recommended</Badge>}
              </button>
            ))}
            {saved.map((s) => (
              <button key={s.id} type="button" className="v3-scenario" onClick={() => load(s.name, s.params)}>
                <span><strong>{s.name}{s.source === 'yours' ? ', yours' : ''}</strong><br /><span className="muted small">P50 {n0(s.p50)}, P80 {n0(s.p80)}, {s.days.toFixed(1)} days</span></span>
                <Badge tone={s.source === 'AI solve' ? 'violet' : 'blue'}>{s.source === 'AI solve' ? 'AI, saved' : 'Saved'}</Badge>
              </button>
            ))}
            {prop && (
              <div className="v3-scenario" style={{ cursor: 'default' }}>
                <span><strong>AI solve</strong><br /><span className="muted small">P80 {n0(prop.p80)}, {prop.days.toFixed(1)} days</span></span>
                <Badge tone="violet">Proposed</Badge>
              </div>
            )}
            <p className="muted small mt">Standard is recommended: lowest cost per verified requirement. Saved scenarios stay listed.</p>
          </Panel>

          <Panel id="s20-basis" title="Basis of this forecast">
            <ul className="list-plain">
              <li className="list-row"><span>Past builds</span><strong>14</strong></li>
              <li className="list-row"><span>Token prices</span><strong>1 Dec 2026</strong></li>
              <li className="list-row"><span>Human hours</span><strong>{n0(f.hours)} h</strong></li>
              <li className="list-row"><span>Tokens</span><strong>{usd(f.tokens)}</strong></li>
              <li className="list-row"><span>Infrastructure</span><strong>{usd(f.infra)}</strong></li>
              <li className="list-row"><span>Hourly rate</span>{rateSet ? <strong>{usd(params.hourlyRate)}</strong> : <Badge tone="amber">Placeholder</Badge>}</li>
            </ul>
            <p className="muted small mt">After G3 the forecast is recalculated daily from actuals.</p>
          </Panel>

          {planDecision && (
            <Panel id="s20-decision" title="Decision recorded">
              <p><Badge tone={planDecision.decision === 'Go' ? 'green' : planDecision.decision === 'Pivot' ? 'amber' : 'red'}>{planDecision.decision}</Badge> on {planDecision.option}</p>
              {planDecision.decision === 'Go' && (
                <ul className="list-plain mt">
                  {decided && <li className="list-row"><span>Cost baseline, P50</span><strong>{usd(decided.p50)}</strong></li>}
                  {planDecision.cap !== undefined && <li className="list-row"><span>Cost cap, P80</span><strong>{usd(planDecision.cap)}</strong></li>}
                  {decided && <li className="list-row"><span>Token cap</span><strong>{usd(decided.tokens)}</strong></li>}
                  {decided && <li className="list-row"><span>Hours cap</span><strong>{n0(decided.hours)} hours</strong></li>}
                  {decided && <li className="list-row"><span>Timeline, P80</span><strong>{decided.days.toFixed(1)} days</strong></li>}
                  <li className="list-row"><span>Build tasks</span><Badge tone="green">Unblocked, G3 passed</Badge></li>
                </ul>
              )}
            </Panel>
          )}
        </div>
      </div>

      <SecondFactorModal open={twoFactor} action={`Go on ${name}: baseline ${usd(f.p50)}, cap ${usd(f.p80)}`} onClose={() => setTwoFactor(false)} onVerified={go} />
      <Modal open={saveOpen} title="Save scenario" onClose={() => setSaveOpen(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!saveName.trim()) return; saveScenario(saveName.trim(), params, 'yours'); setName(saveName.trim()); setSaveOpen(false) }}>
          <Field label="Scenario name" htmlFor="sc-name"><input id="sc-name" className="input" value={saveName} onChange={(e) => setSaveName(e.target.value)} /></Field>
          <p className="muted small">P50 {usd(f.p50)}, P80 {usd(f.p80)}, {f.days50.toFixed(1)} days.</p>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={!saveName.trim()}>Save</button>
            <button type="button" className="btn btn-secondary" onClick={() => setSaveOpen(false)}>Cancel</button>
          </div>
        </form>
      </Modal>
      <Modal open={pending !== null} title={`${pending ?? ''} with reason`} onClose={() => setPending(null)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!reason.trim() || !pending) return
          setPlanDecision({ option: name, decision: pending })
          toast(`${pending} recorded.`, pending === 'No-go' ? 'red' : 'blue')
          setPending(null)
          setReason('')
        }}>
          <Field label="Reason" htmlFor="s20-reason"><textarea id="s20-reason" className="input" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required /></Field>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={!reason.trim()}>Record {pending}</button>
            <button type="button" className="btn btn-secondary" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
