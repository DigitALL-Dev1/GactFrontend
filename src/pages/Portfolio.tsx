import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BarChart, Card, DataTable, PageHeader, Stat, Badge } from '../components/ui'
import { GisMap } from '../components/LazyMap'
import { healthTone, projects, valueAgainstBrd, type Project } from '../data/mock'
import { useStore } from '../state/store'

/** S01 Portfolio: health, decisions, AI spend, project map and value against BRD. */
export default function Portfolio() {
  const navigate = useNavigate()
  const { approvals, can } = useStore()
  const waiting = approvals.filter((a) => a.status === 'waiting').length
  const live = projects.filter((p) => p.live)
  const building = projects.filter((p) => ['G4', 'G5'].some((g) => p.gate.startsWith(g)))
  const behind = building.filter((p) => p.health !== 'On track').length

  const pins = useMemo(
    () => projects.map((p) => ({
      id: p.id, name: p.name, lng: p.lng, lat: p.lat, tone: healthTone[p.health],
      detail: `${p.gate}, ${p.health}, ${p.place}`,
      onOpen: () => navigate(`/programmes/${p.id}`),
    })),
    [navigate],
  )

  return (
    <>
      <PageHeader crumbs={[{ label: 'Portfolio' }]} title="Portfolio" />
      <div className="grid g-4 keep-2">
        <Stat label="Live systems" value={live.length} badge="All healthy" tone="green" to="/operate" />
        <Stat label="Builds in progress" value={building.length + 1} badge={`${behind} behind plan`} tone="amber" to="/build" />
        <Stat label="Decisions waiting" value={waiting} badge={waiting ? 'Oldest 3 hours' : 'None waiting'} tone="blue" to="/inbox" />
        {can('seeCosts') && <Stat label="AI spend, December" value="USD 212" badge="53 per cent of cap" tone="green" to="/cost-ledger" />}
      </div>

      <div className="grid g-wide-left">
        <Card title="Projects by location">
          <GisMap pins={pins} label="Projects by location" height={380} />
        </Card>
        <Card title="Value against BRD, live systems">
          <BarChart data={valueAgainstBrd} label="Value against BRD, per cent of target" unit="" height={380} />
          <p className="muted small">Per cent of BRD value target reached.</p>
        </Card>
      </div>

      <Card title="Programmes" className="mt">
        <DataTable<Project>
          caption="Programmes"
          rows={projects}
          rowKey={(p) => p.id}
          onRowClick={(p) => navigate(`/programmes/${p.id}`)}
          columns={[
            { key: 'name', header: 'Programme', primary: true, render: (p) => <Link to={`/programmes/${p.id}`} onClick={(e) => e.stopPropagation()}>{p.name}</Link> },
            { key: 'gate', header: 'Gate', render: (p) => p.gate },
            { key: 'health', header: 'Health', render: (p) => <Badge tone={healthTone[p.health]}>{p.health}</Badge> },
            ...(can('seeCosts') ? [{ key: 'budget', header: 'Budget used', render: (p: Project) => `${p.budgetUsed} per cent` }] : []),
            { key: 'next', header: 'Next decision', render: (p) => p.nextDecision },
          ]}
        />
      </Card>
    </>
  )
}
