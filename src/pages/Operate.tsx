import { useMemo, useState } from 'react'
import { AiPanel, Badge, Card, DataTable, PageHeader, Stat } from '../components/ui'
import { GisMap } from '../components/LazyMap'
import { healthTone, usageSites, valueMeasures } from '../data/mock'
import { useStore } from '../state/store'

const DECISIONS = ['Continue', 'Scale', 'Fix', 'Retire'] as const

/** S15 Operate and value (FR-VAL-01): health, BRD value measures, usage map, quarterly decision. */
export default function Operate() {
  const { can, log, toast, user } = useStore()
  const [decision, setDecision] = useState<string | null>(null)
  const pins = useMemo(() => usageSites.map((s) => ({ id: s.name, name: s.name, lng: s.lng, lat: s.lat, tone: healthTone[s.health], detail: `${s.users} active users this week` })), [])

  return (
    <>
      <PageHeader crumbs={[{ label: 'Operate and value', to: '/operate' }, { label: "H'FORCE" }]} title="Operate and value, H'FORCE" />
      <div className="grid g-4 keep-2">
        <Stat label="Availability, 30 days" value="99.7 per cent" badge="Target 99.5" tone="green" />
        <Stat label="Open incidents" value={1} badge="S3" tone="blue" to="/service-desk" />
        <Stat label="Active users, week" value={17} badge="Target 20" tone="amber" />
        {can('seeCosts') && <Stat label="AI cost, month" value="USD 46" badge="Envelope 80" tone="green" />}
      </div>

      <Card title="Value measures against BRD" className="mt">
        <DataTable
          caption="Value measures against BRD"
          rows={valueMeasures}
          rowKey={(v) => v.measure}
          columns={[
            { key: 'm', header: 'Measure', primary: true, render: (v) => v.measure },
            { key: 'b', header: 'Baseline', render: (v) => v.baseline },
            { key: 't', header: 'Target', render: (v) => v.target },
            { key: 'a', header: 'Actual', render: (v) => v.actual },
            { key: 's', header: 'Status', render: (v) => <Badge tone={v.tone}>{v.status}</Badge> },
          ]}
        />
        <p className="muted small mt">Monthly value report filed 1 Dec, first working day.</p>
      </Card>

      <div className="grid g-2">
        <Card title="Usage by location">
          <GisMap pins={pins} label="Usage by location" height={300} />
        </Card>
        <Card title="Quarterly decision, due 31 Mar">
          <p style={{ marginBottom: 14 }}>Two measures below target this quarter.</p>
          <AiPanel title="AI suggestion">
            <p>Recommend Fix: self-service training video for leave and payslips.</p>
          </AiPanel>
          {decision ? (
            <p className="mt"><Badge tone="green">Decided: {decision}</Badge> <span className="muted">by {user.name}</span></p>
          ) : (
            <>
              {!can('approve') && <p className="disabled-reason mt">Only the CEO records the quarterly decision.</p>}
              <div className="btn-row mt">
                {DECISIONS.map((d, i) => (
                  <button
                    key={d}
                    className={`btn ${i === 0 ? 'btn-primary' : 'btn-secondary'}`}
                    disabled={!can('approve')}
                    onClick={() => { setDecision(d); log(`Quarterly decision ${d}`, "H'FORCE"); toast(`${d} recorded for H'FORCE.`) }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  )
}
