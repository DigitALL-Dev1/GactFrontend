import { useMemo, useState } from 'react'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, Sparkle, Toggle, askAi, type KeyFigure } from '../../components/ui'
import {
  DATALOSS_H, DOWNTIME_H, NETWORKS, NFR_CATEGORIES, RUN_HOURS, RUN_HOURS_NOTE, SENSITIVITY,
  deriveTargets, hoursLabel, intakeSeed, nfrSeed, nfrState, stateTone,
  type IntakeParams, type Nfr, type NfrCategory,
} from '../../data/arch1'
import { useStore } from '../../state/store'
import '../../styles/arch1.css'

const OWNERS = ['Bernard George', 'Janet James', 'Zain Israr']

/** Suggested tests the AI drafts for NFRs that have none (FR-ARC-01). */
const testDrafts: Record<string, { test: string; how: string }> = {
  'NFR-044': { test: 'OBS-02', how: 'Stop the API on staging; an alert must reach on-call within 60 seconds.' },
  'NFR-045': { test: 'E2E-OFF-01', how: 'Playwright in offline mode reads the last 7 days of tasks and approvals.' },
}

function Slider({ id, label, value, min, max, step = 1, display, note, warn, onChange }: {
  id: string; label: string; value: number; min: number; max: number; step?: number
  display: string; note?: string; warn?: boolean; onChange: (v: number) => void
}) {
  return (
    <div className="a1-slider">
      <div className="a1-slider-head">
        <label htmlFor={id}>{label}</label>
        <span className={`a1-val ${warn ? 'warn' : ''}`}>{display}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display} onChange={(e) => onChange(Number(e.target.value))} />
      {note && <div className={`a1-note ${warn ? 'warn' : ''}`}>{note}</div>}
    </div>
  )
}

interface ChangeRequest { id: string; param: keyof IntakeParams; label: string; from: string; to: string; value: number; reason: string }

/** S08 NFR catalogue and intake: plain questions, targets derived by rule, confirmed by a person (FR-ARC-01, 05, 07). */
export default function NfrCatalogue() {
  const { log, toast, can, user } = useStore()
  const [params, setParams] = useState<IntakeParams>(intakeSeed)
  const [nfrs, setNfrs] = useState<Nfr[]>(nfrSeed)
  const [cat, setCat] = useState<NfrCategory | 'All'>('All')
  const [afterG2, setAfterG2] = useState(false)
  const [pendingCr, setPendingCr] = useState<Omit<ChangeRequest, 'id' | 'reason'> | null>(null)
  const [crReason, setCrReason] = useState('')
  const [crs, setCrs] = useState<ChangeRequest[]>([])
  const [showTests, setShowTests] = useState(false)
  const [adding, setAdding] = useState(false)
  const [detail, setDetail] = useState<Nfr | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [draft, setDraft] = useState({ name: '', category: 'Performance' as NfrCategory, metric: '', target: '', method: '', test: '', owner: OWNERS[0] })

  // Targets re-derive on every change (well within the 1 second rule).
  const derived = useMemo(() => deriveTargets(params), [params])
  const pending = derived.filter((d) => nfrs.find((n) => n.id === d.nfr)?.target !== d.target)
  const infraEffect = derived.reduce((s, d) => s + d.cost, 0)
  const noTest = nfrs.filter((n) => !n.test)
  const outside = nfrs.filter((n) => nfrState(n) === 'Outside')
  const measured = nfrs.filter((n) => n.measured !== null)
  const missingCats = NFR_CATEGORIES.filter((c) => !nfrs.some((n) => n.category === c))
  const rows = cat === 'All' ? nfrs : nfrs.filter((n) => n.category === cat)
  const canEdit = can('edit')

  const labels: Record<keyof IntakeParams, string> = {
    users: 'Users in total', peak: 'At the same time, peak', growth: 'Growth a year', hours: 'When it must run',
    downtime: 'Downtime you can accept', dataLoss: 'Data loss you can accept', network: 'Slowest network', sensitivity: 'Data sensitivity',
  }
  const show = (k: keyof IntakeParams, v: number): string => {
    switch (k) {
      case 'users': case 'peak': return String(v)
      case 'growth': return `${v}%`
      case 'hours': return RUN_HOURS[v]
      case 'downtime': return hoursLabel(DOWNTIME_H[v])
      case 'dataLoss': return DATALOSS_H[v] === 0 ? 'None' : hoursLabel(DATALOSS_H[v])
      case 'network': return NETWORKS[v]
      case 'sensitivity': return SENSITIVITY[v]
    }
  }

  const change = (k: keyof IntakeParams, v: number) => {
    if (afterG2) {
      // After G2 the baseline is frozen: a changed parameter needs a change request.
      setPendingCr({ param: k, label: labels[k], from: show(k, params[k]), to: show(k, v), value: v })
      return
    }
    setParams({ ...params, [k]: v })
  }

  const confirmTarget = (nfrId: string) => {
    const d = derived.find((x) => x.nfr === nfrId)
    if (!d) return
    // A new target needs a fresh test result, so the earlier pass or fail is cleared.
    setNfrs((list) => list.map((n) => (n.id === nfrId ? { ...n, target: d.target, rule: d.rule, result: null } : n)))
    log('Confirmed NFR target', `${nfrId}: ${d.target} (rule ${d.rule}, ${d.effectLabel})`)
  }
  const confirmAll = () => {
    pending.forEach((d) => confirmTarget(d.nfr))
    toast(`${pending.length} target${pending.length === 1 ? '' : 's'} confirmed by ${user.name} and added to the catalogue.`)
  }

  let confirmBlock = ''
  if (!canEdit) confirmBlock = `A ${user.role.toLowerCase()} cannot confirm targets.`
  else if (pending.length === 0) confirmBlock = 'Every derived target is already confirmed.'

  let submitBlock = ''
  if (noTest.length) submitBlock = `${noTest.length} NFR${noTest.length === 1 ? ' has' : 's have'} no test. Every NFR needs a test before submission.`
  else if (pending.length) submitBlock = `${pending.length} derived target${pending.length === 1 ? '' : 's'} still wait for a person to confirm.`
  else if (missingCats.length) submitBlock = `No NFR yet for ${missingCats.join(', ')}.`
  else if (submitted) submitBlock = 'Already submitted for G2.'

  const keyFigures: KeyFigure[] = [
    { label: 'NFRs', value: nfrs.length, tone: 'blue', trend: `${NFR_CATEGORIES.length - missingCats.length} of 12 categories covered` },
    {
      label: 'With a test', value: `${nfrs.length - noTest.length} of ${nfrs.length}`, tone: noTest.length ? 'amber' : 'green',
      why: noTest.length ? {
        reasons: noTest.map((n) => `${n.id} ${n.name} has no test`),
        facts: noTest.map((n) => ({ fact: `${n.id} target ${n.target}`, source: 'NFR catalogue' })),
        rationale: 'An NFR without a test cannot be proved, so it blocks submission of the catalogue (FR-ARC-01).',
        validation: 'AI can draft both tests from the architecture; a person attaches them.',
      } : undefined,
    },
    { label: 'Measured', value: measured.length, tone: 'green', trend: `${nfrs.length - measured.length} not yet measured` },
    {
      label: 'Outside target', value: outside.length, tone: outside.length ? 'red' : 'green',
      why: outside.length ? {
        reasons: outside.map((n) => `${n.id} ${n.name}: measured ${n.measured} against ${n.target}`),
        facts: outside.map((n) => ({ fact: `${n.test} result ${n.measured}`, source: `Test run ${n.test}` })),
        rationale: 'A measured value worse than its target is outside; it must be fixed or the target changed by a person before G6.',
        validation: 'NFR-014 restore took 5.2 h on the last drill; an automated restore script would bring it under 4 h.',
      } : undefined,
    },
    { label: 'Infra effect', value: `+USD ${infraEffect}`, tone: infraEffect ? 'amber' : 'green', trend: 'a month, from the intake answers' },
  ]

  const tips = [
    params.downtime > 1
      ? `Downtime of ${hoursLabel(DOWNTIME_H[params.downtime])} keeps one VPS1. Choosing 1 hour would set 99.9 per cent and need a standby server, about USD 40 a month, estimate.`
      : 'A downtime of 1 hour or less needs a standby server on VPS2, about USD 40 a month. Check the business really needs it.',
    noTest.length
      ? `${noTest.map((n) => n.id).join(' and ')} ${noTest.length === 1 ? 'has' : 'have'} no test. GACT can draft ${noTest.length === 1 ? 'it' : 'them'} from the architecture.`
      : 'Every NFR has a test. Run the restore drill again: NFR-014 is still outside its target.',
    pending.length ? `${pending.length} target${pending.length === 1 ? '' : 's'} changed by your answers. Confirm each one before it enters the catalogue.` : 'Targets match the answers. Sliders update targets as you move them.',
  ]

  return (
    <Page
      code="S08"
      crumbs={[{ label: 'Prove and define' }, { label: 'NFR catalogue' }, { label: 'GACT 2.0' }]}
      title="NFR catalogue"
      actions={{
        primary: { label: pending.length ? `Confirm ${pending.length} target${pending.length === 1 ? '' : 's'}` : 'Confirm targets', onClick: confirmAll, disabled: !!confirmBlock, reason: confirmBlock },
        secondary: [
          { label: 'Add NFR', onClick: () => setAdding(true), disabled: !canEdit, reason: 'You cannot edit this catalogue.' },
          { label: 'Find missing tests', onClick: () => setShowTests(true) },
          {
            label: submitted ? 'Submitted for G2' : 'Submit catalogue', disabled: !!submitBlock, reason: submitBlock,
            onClick: () => { setSubmitted(true); log('Submitted NFR catalogue for G2', `${nfrs.length} NFRs, all with tests`); toast('NFR catalogue submitted for G2 review.') },
          },
        ],
      }}
      keyFigures={keyFigures}
      tips={tips}
      headerExtra={submitted ? <Badge tone="green">Submitted for G2</Badge> : afterG2 ? <Badge tone="blue">Baseline frozen at G2</Badge> : undefined}
    >
      <div className="a1-g-intake">
        <Panel title="Intake, plain questions" sub="business owner" id="nfr-intake">
          <Slider id="p-users" label={labels.users} value={params.users} min={10} max={500} step={10} display={show('users', params.users)} onChange={(v) => change('users', v)} />
          <Slider id="p-peak" label={labels.peak} value={params.peak} min={5} max={200} step={5} display={show('peak', params.peak)} note="Monday 07:00 to 09:00" onChange={(v) => change('peak', v)} />
          <Slider id="p-growth" label={labels.growth} value={params.growth} min={0} max={100} step={5} display={show('growth', params.growth)} onChange={(v) => change('growth', v)} />
          <Slider id="p-hours" label={labels.hours} value={params.hours} min={0} max={2} display={show('hours', params.hours)} note={RUN_HOURS_NOTE[params.hours]} onChange={(v) => change('hours', v)} />
          <Slider id="p-down" label={labels.downtime} value={params.downtime} min={0} max={DOWNTIME_H.length - 1} display={show('downtime', params.downtime)} note={`Sets availability ${derived[0].target.replace(' monthly', '')}`} warn={params.downtime <= 1} onChange={(v) => change('downtime', v)} />
          <Slider id="p-loss" label={labels.dataLoss} value={params.dataLoss} min={0} max={DATALOSS_H.length - 1} display={show('dataLoss', params.dataLoss)} note="Sets recovery point" warn={params.dataLoss < 2} onChange={(v) => change('dataLoss', v)} />
          <Slider id="p-net" label={labels.network} value={params.network} min={0} max={2} display={show('network', params.network)} note="Sets page weight and offline" warn={params.network === 0} onChange={(v) => change('network', v)} />
          <Slider id="p-sens" label={labels.sensitivity} value={params.sensitivity} min={0} max={3} display={show('sensitivity', params.sensitivity)} warn={params.sensitivity >= 2} onChange={(v) => change('sensitivity', v)} />
          <p className="muted small">Also asked: devices, offline need, languages, retention, budget</p>
          <Toggle label="Baseline frozen at G2 (changes need a change request)" checked={afterG2} onChange={(v) => { setAfterG2(v); log(v ? 'Marked NFR baseline frozen' : 'Unfroze NFR baseline (demo)', 'S08 intake') }} />
          {crs.length > 0 && (
            <ul className="list-plain">
              {crs.map((c) => (
                <li key={c.id} className="a1-row">
                  <div className="a1-grow"><div className="a1-title">{c.id}: {c.label}</div><div className="a1-sub">{c.from} to {c.to}. {c.reason}</div></div>
                  <Badge tone="amber">Awaiting approval</Badge>
                </li>
              ))}
            </ul>
          )}
          <button className="cta a1-mt" onClick={() => {
            log('Derived NFR targets', `${derived.length} targets by catalogue rules, ${pending.length} changed`)
            toast(pending.length ? `${derived.length} targets derived; ${pending.length} changed and wait for confirmation.` : `${derived.length} targets derived; all match the catalogue.`, 'violet')
          }}><Sparkle /> Derive targets</button>
        </Panel>

        <div>
          <div className="a1-pills" role="group" aria-label="Filter by category">
            <button className="a1-pill" aria-pressed={cat === 'All'} onClick={() => setCat('All')}>All {nfrs.length}</button>
            {NFR_CATEGORIES.map((c) => {
              const count = nfrs.filter((n) => n.category === c).length
              return <button key={c} className="a1-pill" aria-pressed={cat === c} onClick={() => setCat(c)}>{c} {count}</button>
            })}
          </div>
          <Panel title="Catalogue, derived and confirmed" id="nfr-catalogue" badge={noTest.length ? <Badge tone="amber">{noTest.length} without a test</Badge> : <Badge tone="green">All tested</Badge>}>
            <DataTable<Nfr>
              caption="NFR catalogue"
              rows={rows}
              rowKey={(n) => n.id}
              onRowClick={setDetail}
              selectedKey={detail?.id}
              columns={[
                { key: 'n', header: 'NFR', primary: true, render: (n) => `${n.id} ${n.name}` },
                {
                  key: 't', header: 'Target', render: (n) => {
                    const p = pending.find((d) => d.nfr === n.id)
                    return <>{n.target}{p && <div><Badge tone="violet">New: {p.target}</Badge></div>}</>
                  },
                },
                { key: 'f', header: 'From', render: (n) => n.from },
                { key: 'x', header: 'Test', render: (n) => n.test ?? <span className="muted">none</span> },
                { key: 'm', header: 'Measured', render: (n) => <span className="a1-num">{n.measured ?? (n.test ? 'Not live' : 'none')}</span> },
                { key: 's', header: 'State', render: (n) => { const s = nfrState(n); return <Badge tone={stateTone[s]}>{s}</Badge> } },
                { key: 'o', header: 'Owner', render: (n) => n.owner },
              ]}
            />
          </Panel>
        </div>
      </div>

      <div className="a1-g-2 a1-mt">
        <Panel title="Effect of the intake" id="nfr-effect" sub={`+USD ${infraEffect} a month`}>
          <ul className="list-plain">
            {derived.map((d) => (
              <li key={d.nfr} className="a1-row">
                <div className="a1-grow">
                  <div className="a1-title">{d.name} {d.target}</div>
                  <div className="a1-sub">{d.effect}</div>
                </div>
                <Badge tone={d.effectTone}>{d.effectLabel}</Badge>
              </li>
            ))}
          </ul>
        </Panel>

        {pending.length > 0 ? (
          <AiPanel title={`Derived targets waiting for a person (${pending.length})`} onConfirm={canEdit ? confirmAll : undefined} confirmLabel="Confirm all">
            <ul className="list-plain">
              {pending.map((d) => {
                const current = nfrs.find((n) => n.id === d.nfr)
                return (
                  <li key={d.nfr} className="a1-row">
                    <div className="a1-grow">
                      <div className="a1-title">{d.nfr} {d.name}: {current?.target} to {d.target}</div>
                      <div className="a1-sub">Rule {d.rule}: {d.ruleText}</div>
                      <div className="a1-sub">Cost {d.effectLabel}. {d.effect}</div>
                    </div>
                    <button className="btn btn-secondary btn-sm" disabled={!canEdit} onClick={() => { confirmTarget(d.nfr); toast(`${d.nfr} target confirmed.`) }}>Confirm</button>
                  </li>
                )
              })}
            </ul>
            <p className="muted small">A derived target enters the catalogue only after a person confirms it.</p>
          </AiPanel>
        ) : (
          <Panel title="Rules used" id="nfr-rules">
            <ul className="list-plain">
              {derived.map((d) => (
                <li key={d.rule} className="a1-row"><div className="a1-grow"><div className="a1-title">{d.rule} to {d.nfr}</div><div className="a1-sub">{d.ruleText}</div></div><Badge tone="green">Confirmed</Badge></li>
              ))}
            </ul>
          </Panel>
        )}
      </div>

      {showTests && (
        <div className="a1-mt">
          <AiPanel
            title={noTest.length ? `Draft tests for ${noTest.length} NFR${noTest.length === 1 ? '' : 's'}` : 'No missing tests'}
            confirmLabel="Attach these tests"
            onConfirm={noTest.length && canEdit ? () => {
              setNfrs((list) => list.map((n) => (!n.test ? { ...n, test: testDrafts[n.id]?.test ?? `T-${n.id.slice(4)}`, method: testDrafts[n.id]?.how ?? n.method } : n)))
              noTest.forEach((n) => log('Attached NFR test', `${n.id}: ${testDrafts[n.id]?.test ?? `T-${n.id.slice(4)}`}`))
              toast(`${noTest.length} test${noTest.length === 1 ? '' : 's'} attached. They run in the next test cycle.`)
              setShowTests(false)
            } : undefined}
            onDismiss={() => setShowTests(false)}
          >
            {noTest.length ? (
              <ul className="list-plain">
                {noTest.map((n) => (
                  <li key={n.id} className="a1-row"><div className="a1-grow"><div className="a1-title">{n.id} {n.name}: {testDrafts[n.id]?.test ?? `T-${n.id.slice(4)}`}</div><div className="a1-sub">{testDrafts[n.id]?.how ?? `Measure ${n.metric.toLowerCase()} against ${n.target}.`}</div></div></li>
                ))}
              </ul>
            ) : <p>Every NFR has a test.</p>}
          </AiPanel>
        </div>
      )}

      <Modal open={detail !== null} title={detail ? `${detail.id} ${detail.name}` : ''} onClose={() => setDetail(null)}>
        {detail && (
          <div className="stack">
            <div className="grid g-2">
              <div className="kv"><span className="k">Category</span><span className="v">{detail.category}</span></div>
              <div className="kv"><span className="k">Owner</span><span className="v">{detail.owner}</span></div>
              <div className="kv"><span className="k">Metric</span><span className="v">{detail.metric}</span></div>
              <div className="kv"><span className="k">Measurement method</span><span className="v">{detail.method}</span></div>
              <div className="kv"><span className="k">Target</span><span className="v">{detail.target}</span></div>
              <div className="kv"><span className="k">Measured</span><span className="v">{detail.measured ?? 'Not yet'}</span></div>
              <div className="kv"><span className="k">Test</span><span className="v">{detail.test ?? 'None, blocks submission'}</span></div>
              <div className="kv"><span className="k">Rule</span><span className="v">{detail.rule ?? 'Baseline'}</span></div>
            </div>
            <Badge tone={stateTone[nfrState(detail)]}>{nfrState(detail)}</Badge>
            <div className="btn-row">
              <button className="btn btn-secondary" onClick={() => askAi(`Explain ${detail.id} ${detail.name}: target ${detail.target}, measured ${detail.measured ?? 'none'}`)}>Ask AI</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={adding} title="Add NFR" onClose={() => setAdding(false)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!draft.name.trim() || !draft.metric.trim() || !draft.target.trim()) return
          const next = Math.max(...nfrs.map((n) => Number(n.id.slice(4)))) + 1
          const id = `NFR-${String(next).padStart(3, '0')}`
          setNfrs([...nfrs, { id, name: draft.name.trim(), category: draft.category, metric: draft.metric.trim(), target: draft.target.trim(), from: 'Manual', method: draft.method.trim() || 'To be agreed', test: draft.test.trim() || null, owner: draft.owner, measured: null, result: null }])
          log('Added NFR', `${id} ${draft.name.trim()}${draft.test.trim() ? '' : ' (no test, flagged)'}`)
          toast(draft.test.trim() ? `${id} added.` : `${id} added without a test; it blocks submission until one is attached.`, draft.test.trim() ? 'green' : 'blue')
          setDraft({ name: '', category: 'Performance', metric: '', target: '', method: '', test: '', owner: OWNERS[0] })
          setAdding(false)
        }}>
          <Field label="Name" htmlFor="n-name"><input id="n-name" className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Search time" /></Field>
          <Field label="Category" htmlFor="n-cat">
            <select id="n-cat" className="input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as NfrCategory })}>
              {NFR_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Metric" htmlFor="n-metric"><input id="n-metric" className="input" value={draft.metric} onChange={(e) => setDraft({ ...draft, metric: e.target.value })} placeholder="p95 search response" /></Field>
          <Field label="Target" htmlFor="n-target"><input id="n-target" className="input" value={draft.target} onChange={(e) => setDraft({ ...draft, target: e.target.value })} placeholder="Under 1 s" /></Field>
          <Field label="Measurement method" htmlFor="n-method"><input id="n-method" className="input" value={draft.method} onChange={(e) => setDraft({ ...draft, method: e.target.value })} /></Field>
          <Field label="Test (leave empty to flag)" htmlFor="n-test"><input id="n-test" className="input" value={draft.test} onChange={(e) => setDraft({ ...draft, test: e.target.value })} placeholder="PERF-04" /></Field>
          <Field label="Owner" htmlFor="n-owner">
            <select id="n-owner" className="input" value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })}>
              {OWNERS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <button type="submit" className="btn btn-primary" disabled={!draft.name.trim() || !draft.metric.trim() || !draft.target.trim()}>Add to catalogue</button>
        </form>
      </Modal>

      <Modal open={pendingCr !== null} title="Change request needed" onClose={() => { setPendingCr(null); setCrReason('') }}>
        {pendingCr && (
          <form className="stack" onSubmit={(e) => {
            e.preventDefault()
            if (!crReason.trim()) return
            const id = `CR-${String(31 + crs.length).padStart(3, '0')}`
            setCrs([...crs, { ...pendingCr, id, reason: crReason.trim() }])
            log('Raised change request', `${id}: ${pendingCr.label} ${pendingCr.from} to ${pendingCr.to}`)
            toast(`${id} raised. The parameter changes only when it is approved.`, 'blue')
            setPendingCr(null)
            setCrReason('')
          }}>
            <p>The NFR baseline is frozen at G2. Changing <strong>{pendingCr.label}</strong> from {pendingCr.from} to {pendingCr.to} needs an approved change request.</p>
            <Field label="Why the change is needed" htmlFor="cr-reason">
              <textarea id="cr-reason" className="input" rows={3} value={crReason} onChange={(e) => setCrReason(e.target.value)} />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={!crReason.trim()}>Raise change request</button>
          </form>
        )}
      </Modal>
    </Page>
  )
}
