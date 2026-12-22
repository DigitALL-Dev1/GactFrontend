import { Link } from 'react-router-dom'
import { Badge, PageHeader } from '../components/ui'
import { alerts } from '../data/mock'

/** GSignal events (PRD table 9.1), the phone Alerts tab. */
export default function Alerts() {
  return (
    <>
      <PageHeader crumbs={[{ label: 'Alerts' }]} title="Alerts">
        <Link to="/release" className="btn btn-secondary btn-sm">Release status</Link>
      </PageHeader>
      {alerts.map((a) => (
        <Link key={a.id} to={a.link} className="card alert-item">
          <Badge tone={a.tone}>{a.event}</Badge>
          <span className="grow">{a.text}</span>
          <span className="muted small">{a.when}</span>
        </Link>
      ))}
    </>
  )
}
