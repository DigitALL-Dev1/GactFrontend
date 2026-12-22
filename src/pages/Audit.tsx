import { useState } from 'react'
import { Badge, BarChart, Card, DataTable, PageHeader } from '../components/ui'
import { usageHistory, type AuditEvent } from '../data/mock'
import { useStore } from '../state/store'

/** S17 Audit trail and usage (FR-CTL-03, 04): hash-chained events and usage history. */
export default function Audit() {
  const { audit } = useStore()
  const [q, setQ] = useState('')
  const rows = audit.filter((e) => !q || `${e.actor} ${e.action} ${e.object}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <PageHeader crumbs={[{ label: 'Audit trail' }]} title="Audit trail and usage">
        <Badge tone="green">Chain verified 02:00 today</Badge>
      </PageHeader>
      <Card title="Events" actions={
        <input className="input" style={{ minHeight: 36, maxWidth: 260 }} placeholder="Filter events" aria-label="Filter events" value={q} onChange={(e) => setQ(e.target.value)} />
      }>
        <DataTable<AuditEvent>
          caption="Audit events"
          rows={rows}
          rowKey={(e) => e.hash + e.time}
          columns={[
            { key: 't', header: 'Time', render: (e) => e.time },
            { key: 'a', header: 'Actor', primary: true, render: (e) => e.actor },
            { key: 'ac', header: 'Action', render: (e) => e.action },
            { key: 'o', header: 'Object', render: (e) => e.object },
            { key: 'h', header: 'Hash', render: (e) => <code>{e.hash}</code> },
          ]}
        />
        <p className="muted small mt">Each event hash includes the previous one. An altered event fails the nightly check and raises an alert. Actions you take in this prototype are added here.</p>
      </Card>
      <Card title="Usage history, last 7 days" className="mt">
        <BarChart data={usageHistory} color="#2563eb" label="Usage events per day" height={240} />
      </Card>
    </>
  )
}
