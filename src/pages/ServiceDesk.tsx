import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AiPanel, Badge, Card, DataTable, Field, Modal, PageHeader } from '../components/ui'
import type { Ticket } from '../data/mock'
import { useStore } from '../state/store'

const TYPES: Ticket['type'][] = ['Incident', 'Change', 'Request', 'Defect', 'Question']

// Each build has its own change request and bug registers (S18, per build).
const FILTERS: [string, Ticket['type'][]][] = [
  ['Change requests', ['Change']],
  ['Bugs', ['Defect']],
  ['Incidents', ['Incident']],
  ['Requests', ['Request', 'Question']],
]

function triage(text: string): Ticket['type'] {
  const t = text.toLowerCase()
  if (/down|outage|slow|latency|cannot log/.test(t)) return 'Incident'
  if (/add|new feature|change|export/.test(t)) return 'Change'
  if (/bug|wrong|error|broken|wraps/.test(t)) return 'Defect'
  if (/how|\?/.test(t)) return 'Question'
  return 'Request'
}

/** S18 Service desk: tickets, change request with impact draft. */
export default function ServiceDesk() {
  const { tickets, addTicket, updateTicket, log, toast, user } = useStore()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('t') ?? 'T-0141'
  const ticket = tickets.find((t) => t.id === selectedId) ?? tickets[0]
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({ summary: '', system: 'GACT', type: '' as Ticket['type'] | '' })
  const suggested = draft.summary.trim() ? triage(draft.summary) : null
  const [filter, setFilter] = useState<string | null>(null)

  function create(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.summary.trim() || !draft.type) return
    const t = addTicket({
      type: draft.type, system: draft.system, summary: draft.summary.trim(), raisedBy: user.name,
      sev: draft.type === 'Incident' ? 'S3' : draft.type === 'Change' ? 'Minor' : 'S4',
      sevTone: draft.type === 'Incident' ? 'amber' : 'grey', state: 'New', stateTone: 'blue',
      ...(draft.type === 'Change' ? { cls: 'Minor', costEffect: 'Drafting', version: 'Next minor', baselines: 'To assess', impact: ['Impact draft in progress.'] } : {}),
    })
    setParams({ t: t.id })
    setDraft({ summary: '', system: 'GACT', type: '' })
    setOpen(false)
    toast(`${t.id} raised.`)
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Service desk' }, { label: 'GACT 2.0' }]} title="Service desk, GACT 2.0 build">
        <div className="chips" role="group" aria-label="Filter tickets">
          {FILTERS.map(([label, types]) => (
            <button key={label} className={`badge chip badge-${filter === label ? 'blue' : 'grey'}`} aria-pressed={filter === label} onClick={() => setFilter(filter === label ? null : label)}>
              {label} {tickets.filter((t) => types.includes(t.type)).length}
            </button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={() => setOpen(true)}>New ticket</button>
      </PageHeader>
      <div className="grid g-wide-left">
        <Card title="Tickets">
          <DataTable<Ticket>
            caption="Tickets"
            rows={tickets.filter((t) => !filter || FILTERS.find(([l]) => l === filter)![1].includes(t.type))}
            rowKey={(t) => t.id}
            selectedKey={ticket.id}
            onRowClick={(t) => setParams({ t: t.id })}
            columns={[
              { key: 'id', header: 'Ticket', primary: true, render: (t) => t.id },
              { key: 'type', header: 'Type', render: (t) => t.type },
              { key: 'sys', header: 'System', render: (t) => t.system },
              { key: 'sev', header: 'Sev', render: (t) => <Badge tone={t.sevTone}>{t.sev}</Badge> },
              { key: 'st', header: 'State', render: (t) => <Badge tone={t.stateTone}>{t.state}</Badge> },
            ]}
          />
        </Card>

        <Card title={`${ticket.id} ${ticket.type === 'Change' ? 'Change request' : ticket.type}`}>
          <div className="kv"><span className="k">Raised by</span><span className="v">{ticket.raisedBy}</span></div>
          <div className="kv"><span className="k">{ticket.type === 'Change' ? 'Change' : 'Summary'}</span><span className="v">{ticket.summary}</span></div>
          {ticket.cls && <div className="kv"><span className="k">Class</span><span className="v">{ticket.cls}</span></div>}
          {ticket.costEffect && <div className="kv"><span className="k">Cost effect</span><span className="v">{ticket.costEffect}</span></div>}
          {ticket.version && <div className="kv"><span className="k">Version</span><span className="v">{ticket.version}</span></div>}
          {ticket.baselines && <div className="kv"><span className="k">Baselines</span><span className="v">{ticket.baselines}</span></div>}
          <div className="kv"><span className="k">State</span><span><Badge tone={ticket.stateTone}>{ticket.state}</Badge></span></div>
          {ticket.impact && (
            <AiPanel title={ticket.type === 'Change' ? 'Impact draft' : 'Triage note'}>
              {ticket.impact.map((l) => <p key={l}>{l}</p>)}
            </AiPanel>
          )}
          {ticket.type === 'Change' && ticket.state !== 'With CEO' && ticket.state !== 'Returned' && (
            <div className="btn-row mt">
              <button className="btn btn-primary" onClick={() => { updateTicket(ticket.id, { state: 'With CEO', stateTone: 'blue' }); log('Sent to CEO', ticket.id); toast(`${ticket.id} sent to CEO.`) }}>Send to CEO</button>
              <button className="btn btn-secondary" onClick={() => { updateTicket(ticket.id, { state: 'Returned', stateTone: 'amber' }); log('Returned to raiser', ticket.id); toast(`${ticket.id} returned to ${ticket.raisedBy}.`, 'blue') }}>Return to raiser</button>
            </div>
          )}
          {ticket.type !== 'Change' && !['Done', 'Answered', 'Closed'].includes(ticket.state) && (
            <div className="btn-row mt">
              <button className="btn btn-primary" onClick={() => { updateTicket(ticket.id, { state: 'Closed', stateTone: 'green' }); log('Closed ticket', ticket.id) }}>Close ticket</button>
            </div>
          )}
        </Card>
      </div>

      <Modal open={open} title="New ticket" onClose={() => setOpen(false)}>
        <form className="stack" onSubmit={create}>
          <Field label="What happened or what is needed" htmlFor="tk-sum">
            <textarea id="tk-sum" className="input" rows={3} value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} autoFocus />
          </Field>
          <Field label="System" htmlFor="tk-sys">
            <select id="tk-sys" className="input" value={draft.system} onChange={(e) => setDraft({ ...draft, system: e.target.value })}>
              <option>GACT</option><option>H'FORCE</option><option>GSignal</option><option>Ples SMS</option>
            </select>
          </Field>
          {suggested && !draft.type && (
            <AiPanel title="Triage" confirmLabel={`Use ${suggested}`} onConfirm={() => setDraft({ ...draft, type: suggested })}>
              <p>Looks like a {suggested.toLowerCase()}.</p>
            </AiPanel>
          )}
          <Field label="Type" htmlFor="tk-type">
            <select id="tk-type" className="input" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Ticket['type'] })}>
              <option value="">Choose a type</option>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <button className="btn btn-primary" type="submit" disabled={!draft.summary.trim() || !draft.type}>Raise ticket</button>
        </form>
      </Modal>
    </>
  )
}
