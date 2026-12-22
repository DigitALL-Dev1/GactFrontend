import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge, BarChart, Card, DataTable, PageHeader, Stat } from '../components/ui'
import { healthTone, hoursByPerson, nextDecisions, projects, schedule, tokensByEngine, type Project } from '../data/mock'
import { useStore } from '../state/store'

export function Programmes() {
  const navigate = useNavigate()
  const { can } = useStore()
  return (
    <>
      <PageHeader crumbs={[{ label: 'Programmes' }]} title="Programmes" />
      <Card>
        <DataTable<Project>
          caption="Programmes"
          rows={projects}
          rowKey={(p) => p.id}
          onRowClick={(p) => navigate(`/programmes/${p.id}`)}
          columns={[
            { key: 'name', header: 'Project', primary: true, render: (p) => p.name },
            { key: 'gate', header: 'Gate', render: (p) => p.gate },
            { key: 'health', header: 'Health', render: (p) => <Badge tone={healthTone[p.health]}>{p.health}</Badge> },
            ...(can('seeCosts') ? [{ key: 'budget', header: 'Budget used', render: (p: Project) => `${p.budgetUsed} per cent` }] : []),
            { key: 'place', header: 'Location', render: (p) => p.place },
          ]}
        />
      </Card>
    </>
  )
}

/** S11 Project dashboard: progress, cost, hours by person, tokens by engine, schedule (FR-PMO-02, 04, 05). */
export function ProjectDashboard() {
  const { id } = useParams()
  const { can } = useStore()
  const project = projects.find((p) => p.id === id)
  if (!project) return <div className="card empty">Project not found. <Link to="/programmes">All programmes</Link></div>

  // GACT 2.0 has full synthetic figures; others are scaled from it.
  const scale = project.id === 'gact-2' ? 1 : project.budgetUsed / 41
  const budget = project.id === 'gact-2' ? 1480 : 2000
  const cost = Math.round((budget * project.budgetUsed) / 100)
  const hours = hoursByPerson.map((h) => ({ ...h, hours: Math.max(0, Math.round(h.hours * scale)) }))
  const totalHours = hours.reduce((s, h) => s + h.hours, 0)

  return (
    <>
      <PageHeader crumbs={[{ label: 'Programmes', to: '/programmes' }, { label: project.name }]} title={`Project dashboard, ${project.name}`}>
        <Link to="/settings/reports" className="btn btn-secondary btn-sm">GSignal email settings</Link>
      </PageHeader>
      <div className="grid g-4 keep-2">
        <Stat label="Progress vs plan" value={`${project.id === 'gact-2' ? 44 : Math.min(100, project.budgetUsed + 4)} per cent`} badge={`Plan ${project.id === 'gact-2' ? 40 : project.budgetUsed}`} tone={healthTone[project.health]} />
        {can('seeCosts') && <Stat label="Cost vs budget" value={`USD ${cost.toLocaleString('en-US')}`} badge={`of ${budget.toLocaleString('en-US')}`} tone={project.budgetUsed > 80 ? 'red' : 'green'} to="/cost-ledger" />}
        <Stat label="Hours this week" value={totalHours} badge="3 people" tone="blue" />
        <Stat label="Open risks" value={project.health === 'On track' ? 4 : 6} badge="1 high" tone="amber" />
      </div>

      <div className="grid g-2">
        <Card title="Hours by person, week">
          <DataTable
            caption="Hours by person"
            rows={hours}
            rowKey={(h) => h.person}
            columns={[
              { key: 'p', header: 'Person', primary: true, render: (h) => h.person },
              { key: 'h', header: 'Hours', render: (h) => h.hours },
              ...(can('seeCosts') ? [{ key: 'c', header: 'Cost', render: (h: (typeof hours)[number]) => h.flag ? <Badge tone="amber">{h.cost}</Badge> : h.cost }] : []),
            ]}
          />
        </Card>
        {can('seeCosts') && (
          <Card title="AI tokens by engine, USD">
            <BarChart data={tokensByEngine.map((t) => ({ ...t, value: Math.round(t.value * scale) }))} color="var(--violet)" unit="USD " label="AI tokens by engine in USD" height={300} />
          </Card>
        )}
      </div>

      <div className="grid g-2">
        <Card title="Schedule against baseline">
          {schedule.map((s) => (
            <div key={s.phase} className="progress-row">
              <span>{s.phase}</span>
              <div className="progress-track" role="img" aria-label={`${s.phase}: plan ${s.plan} per cent, actual ${s.actual} per cent`}>
                <div className="progress-plan" style={{ width: `${s.plan}%` }} />
                <div className="progress-actual" style={{ width: `${s.actual}%` }} />
              </div>
            </div>
          ))}
          <p className="muted small">Light bar: baseline plan. Dark bar: actual.</p>
        </Card>
        <Card title="Next decisions">
          <DataTable
            caption="Next decisions"
            rows={nextDecisions}
            rowKey={(d) => d.decision}
            columns={[
              { key: 'd', header: 'Decision', primary: true, render: (d) => d.decision },
              { key: 'o', header: 'Owner', render: (d) => d.owner },
              { key: 'due', header: 'Due', render: (d) => d.due },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
