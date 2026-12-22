import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Card, PageHeader } from '../components/ui'
import { releaseSteps } from '../data/mock'
import { useStore } from '../state/store'

/** S10 Release record and status (FR-REL-01 to 03). */
export default function Release() {
  const { approvals, releaseApproved, log } = useStore()
  const record = approvals.find((a) => a.id === 'GACT-R-0001')!
  const complete = record.evidence.every((e) => e.tone === 'green')
  // Steps after approval tick through as the deploy agent reports.
  const [progress, setProgress] = useState(releaseApproved ? 1 : 0)

  useEffect(() => {
    if (!releaseApproved) return
    if (progress >= 6) return
    const t = setTimeout(() => {
      setProgress((p) => p + 1)
      log('Release step', releaseSteps[progress].step, 'Deploy agent VPS1')
    }, 1200)
    return () => clearTimeout(t)
  }, [releaseApproved, progress, log])

  return (
    <>
      <PageHeader crumbs={[{ label: 'Release', to: '/release' }, { label: 'GACT-R-0001' }]} title="Release record and status" />
      <div className="grid g-wide-right">
        <Card title="Release record">
          <p className="muted" style={{ marginBottom: 12 }}>{record.detail}</p>
          <ul className="list-plain check-list">
            {record.evidence.map((e) => (
              <li key={e.item}><span className={`check ${e.tone === 'green' ? '' : 'no'}`} aria-hidden="true">✓</span>{e.item}</li>
            ))}
          </ul>
          <p className="mt">{complete ? <Badge tone="green">Record complete</Badge> : <Badge tone="amber">Record incomplete</Badge>}</p>
          <ul className="list-plain mt">
            <li className="list-row"><span>DNS record</span><span>Matches repository</span></li>
            <li className="list-row"><span>TLS grade</span><Badge tone="green">A</Badge></li>
            <li className="list-row"><span>Rollback</span><span>Automatic, previous digest 71be0c3d within 5 minutes</span></li>
          </ul>
        </Card>

        <div>
          <h2 className="card-title" style={{ marginBottom: 14 }}>Release status</h2>
          {!releaseApproved && (
            <div className="card" style={{ marginBottom: 14 }}>
              <p>{record.status === 'rejected' ? `Rejected. ${record.decidedNote}` : 'Waiting for CEO approval.'}</p>
              {record.status === 'waiting' && <Link to="/inbox" className="btn btn-primary mt">Open in approval inbox</Link>}
            </div>
          )}
          {releaseSteps.map((s, i) => {
            const done = releaseApproved && i < progress
            const running = releaseApproved && i === progress && i < 6
            let state = 'Waiting'
            let tone: 'grey' | 'blue' | 'green' = 'grey'
            if (done) { state = s.state === 'Filed' ? 'Filed' : 'Done'; tone = 'green' }
            else if (running) { state = 'Running'; tone = 'blue' }
            if (releaseApproved && i === 7) { state = progress >= 6 ? 'Day 0' : 'Waiting'; tone = 'grey' }
            if (releaseApproved && i === 6 && progress >= 6) { state = 'Filed'; tone = 'green' }
            return (
              <div key={s.step} className="card status-card">
                <span>{s.step}</span>
                <Badge tone={tone}>{state}</Badge>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
