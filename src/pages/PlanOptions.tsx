import { useState } from 'react'
import { AiPanel, Badge, BarChart, Card, Field, Modal, PageHeader } from '../components/ui'
import { SecondFactorModal } from '../components/Decision'
import { planOptions } from '../data/mock'
import { useStore } from '../state/store'

const usd = (n: number) => `USD ${n.toLocaleString('en-US')}`
const DAYS = ['Day 1', 'Day 2', 'Day 4', 'Day 6', 'Day 8', 'Day 9']

/** S07 Plan options (FR-INV-01 to 03): Go, Pivot and No-go set the baseline and caps. */
export default function PlanOptions() {
  const { planDecision, setPlanDecision, can, toast, user } = useStore()
  const recommended = planOptions.find((o) => o.recommended)!
  const [selected, setSelected] = useState(planDecision?.option ?? recommended.id)
  const [pending, setPending] = useState<'Pivot' | 'No-go' | null>(null)
  const [reason, setReason] = useState('')
  const [twoFactor, setTwoFactor] = useState(false)
  const option = planOptions.find((o) => o.id === selected)!
  const decided = planDecision !== null

  return (
    <>
      <PageHeader crumbs={[{ label: 'Invest', to: '/invest' }, { label: 'NMCA EEIS' }]} title="Cost-optimised plan options" />
      <div className="grid g-3" role="radiogroup" aria-label="Plan options">
        {planOptions.map((o) => (
          <button
            key={o.id}
            role="radio"
            aria-checked={selected === o.id}
            disabled={decided}
            className={`card plan-card ${o.recommended ? 'recommended' : ''} ${selected === o.id ? 'chosen' : ''}`}
            style={{ textAlign: 'left', cursor: decided ? 'default' : 'pointer' }}
            onClick={() => setSelected(o.id)}
          >
            <h3>{o.name}{o.recommended && <Badge tone="green">Recommended</Badge>}</h3>
            <span className="k">Total cost</span><span className="v">{usd(o.cost)}</span>
            <span className="k">Duration</span><span className="v">{o.days} days</span>
            <span className="k">Human hours</span><span className="v">{o.hours} hours</span>
            <span className="k">AI tokens</span><span className="v">{usd(o.tokens)}</span>
            <span className="k">Infrastructure and external</span><span className="v">{usd(o.infra + o.external)}</span>
            <span className="k">Scope</span><span className="v">{o.scope}</span>
            <span className="k">Top risk</span><span className="v">{o.risk}</span>
          </button>
        ))}
      </div>

      <div className="grid g-wide-left">
        <Card title={`Cash curve, ${option.name.toLowerCase()} option`}>
          <BarChart data={option.curve.map((v, i) => ({ label: DAYS[i], value: v }))} label="Cumulative cost in USD" unit="USD " height={300} />
        </Card>
        <div className="stack">
          <AiPanel title="Why standard">
            <p>Lowest cost per verified requirement. Lean defers Should items to a costlier second release. Accelerated adds 55 per cent cost for 3 days.</p>
          </AiPanel>
          {decided ? (
            <Card title="Decision recorded">
              <p><Badge tone={planDecision.decision === 'Go' ? 'green' : planDecision.decision === 'Pivot' ? 'amber' : 'red'}>{planDecision.decision}</Badge> on {planOptions.find((o) => o.id === planDecision.option)?.name}</p>
              {planDecision.decision === 'Go' && (
                <ul className="list-plain mt">
                  <li className="list-row"><span>Cost baseline</span><strong>{usd(option.cost)}</strong></li>
                  <li className="list-row"><span>Token cap</span><strong>{usd(option.tokens)}</strong></li>
                  <li className="list-row"><span>Hours cap</span><strong>{option.hours} hours</strong></li>
                  <li className="list-row"><span>Build tasks</span><Badge tone="green">Unblocked, G3 passed</Badge></li>
                </ul>
              )}
            </Card>
          ) : (
            <>
              {!can('approve') && <p className="disabled-reason">Only the CEO records this decision. You are signed in as {user.role}.</p>}
              <div className="btn-row">
                <button className="btn btn-primary" style={{ flex: 1 }} disabled={!can('approve')} onClick={() => setTwoFactor(true)}>Go</button>
                <button className="btn btn-secondary" style={{ flex: 1 }} disabled={!can('approve')} onClick={() => setPending('Pivot')}>Pivot</button>
                <button className="btn btn-secondary" style={{ flex: 1 }} disabled={!can('approve')} onClick={() => setPending('No-go')}>No-go</button>
              </div>
              <p className="muted small">Go on {option.name} sets the cost baseline to {usd(option.cost)} with caps from this option.</p>
            </>
          )}
        </div>
      </div>

      <SecondFactorModal
        open={twoFactor}
        action={`Go on ${option.name}, ${usd(option.cost)}`}
        onClose={() => setTwoFactor(false)}
        onVerified={() => { setTwoFactor(false); setPlanDecision({ option: option.id, decision: 'Go', cap: option.cost }); toast(`Go recorded. Baseline ${usd(option.cost)}.`) }}
      />
      <Modal open={pending !== null} title={`${pending} with reason`} onClose={() => setPending(null)}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (!reason.trim()) return
            setPlanDecision({ option: option.id, decision: pending! })
            toast(`${pending} recorded.`, pending === 'No-go' ? 'red' : 'blue')
            setPending(null)
            setReason('')
          }}
        >
          <Field label="Reason" htmlFor="plan-reason">
            <textarea id="plan-reason" className="input" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} required autoFocus />
          </Field>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={!reason.trim()}>Record {pending}</button>
            <button type="button" className="btn btn-secondary" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </form>
      </Modal>
    </>
  )
}
