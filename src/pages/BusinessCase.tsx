import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Card, DataTable, PageHeader } from '../components/ui'
import { businessCases, outsideEvidence, researchPack, type OutsideEvidence } from '../data/mock'
import { useStore } from '../state/store'

/** S04 Business case and evidence (FR-PRV-02 to 05). */
export default function BusinessCase() {
  const { log, toast } = useStore()
  // Internal items start attached; outside evidence must be attached by a person.
  const [rows, setRows] = useState<OutsideEvidence[]>(outsideEvidence.map((e) => ({ ...e, attached: !e.outside && e.attached })))
  const [submitted, setSubmitted] = useState(false)
  const outsideAttached = rows.some((r) => r.outside && r.attached)
  const draftedBy = 'Claude'
  const challenger = draftedBy === 'Claude' ? 'Codex' : 'Claude'

  function toggle(item: string) {
    setRows((rs) => rs.map((r) => (r.item === item ? { ...r, attached: !r.attached } : r)))
    const r = rows.find((x) => x.item === item)!
    log(r.attached ? 'Detached evidence' : 'Attached evidence', `${item}, GINFINA G1`)
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Prove', to: '/prove' }, { label: 'GINFINA' }]} title="Business case and evidence">
        <Link to="/prove/intake" className="btn btn-secondary btn-sm">New problem, G0</Link>
      </PageHeader>

      <div className="grid g-3">
        {businessCases.map((c) => (
          <Card key={c.name}>
            <h2 className="card-title">{c.name}</h2>
            <p style={{ fontSize: 26, fontWeight: 700, margin: '10px 0' }}>{c.payback}</p>
            <p className="muted" style={{ marginBottom: 12 }}>Revenue PGK per month, cost, hours</p>
            <Badge tone={c.tone}>{c.tag}</Badge>
          </Card>
        ))}
      </div>

      <div className="grid g-wide-left">
        <Card title="Outside evidence for G1">
          <DataTable<OutsideEvidence>
            caption="Outside evidence for G1"
            rows={rows}
            rowKey={(r) => r.item}
            columns={[
              { key: 'item', header: 'Evidence', primary: true, render: (r) => <>{r.item}{!r.outside && <span className="muted small"> · internal</span>}</> },
              { key: 'status', header: 'Status', render: (r) => <Badge tone={r.tone}>{r.status}</Badge> },
              { key: 'from', header: 'From', render: (r) => r.from },
              {
                key: 'attach', header: 'For G1', render: (r) => (
                  <label className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                    <input type="checkbox" checked={r.attached} disabled={r.tone !== 'green' || submitted} onChange={() => toggle(r.item)} />
                    <span className="small">{r.tone !== 'green' ? 'Not ready' : r.attached ? 'Attached' : 'Attach'}</span>
                  </label>
                ),
              },
            ]}
          />
        </Card>
        <AiPanel title="Challenger, other engine">
          <p className="small muted">Drafted by {draftedBy}. Challenged by {challenger}.</p>
          <p>Weakest point: pilot price not tested.</p>
          <p>Two deciding assumptions:</p>
          <p>1. Uptake of 30 users per month</p>
          <p>2. Engineer time saved 6 hours</p>
          <p>Would fail if uptake under 12.</p>
          <p>Ask: run paid pilot first.</p>
          <p className="mt">AI suggests. You decide.</p>
        </AiPanel>
      </div>

      <Card title="Research pack, sources" className="mt">
        <ul className="list-plain">
          {researchPack.map((r) => (
            <li key={r.figure} className="list-row">
              <span>{r.figure}: {r.detail}</span>
              {r.sourced ? <Badge tone="green">Sourced</Badge> : <Badge tone="amber">Assumption</Badge>}
            </li>
          ))}
        </ul>
        <div className="row between mt">
          <span className={outsideAttached ? 'muted small' : 'disabled-reason'}>
            {submitted ? 'Submitted. Waiting for G1 decision.' : outsideAttached ? 'Outside evidence attached.' : 'Attach at least one outside evidence item to submit.'}
          </span>
          <button
            className="btn btn-primary"
            disabled={!outsideAttached || submitted}
            onClick={() => { setSubmitted(true); log('Submitted for G1', 'GINFINA'); toast('Submitted for G1 decision.') }}
          >
            Submit for G1 decision
          </button>
        </div>
      </Card>
    </>
  )
}
