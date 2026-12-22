import { useState } from 'react'
import { Badge, Card, DataTable, DEV_TABS, PageHeader, SubNav } from '../components/ui'
import { pipelineStages, repos, runners } from '../data/mock25'
import { useStore } from '../state/store'

/** S23 Repositories and pipelines (FR-DEV-01): mirror older than 30 minutes is out of sync and alerts Janet James. */
export default function Repositories() {
  const { log, toast } = useStore()
  const [selected, setSelected] = useState('gact-app')
  const [mirrorAge, setMirrorAge] = useState(6)
  const stale = mirrorAge > 30
  const repo = repos.find((r) => r.repo === selected)!
  const failed = repo.pipeline === 'Failed'

  function stageState(i: number): { label: string; tone: 'green' | 'blue' | 'grey' | 'red' } {
    const s = pipelineStages[i]
    if (failed) return i < 1 ? { label: s.time, tone: 'green' } : i === 1 ? { label: 'Failed', tone: 'red' } : { label: 'Skipped', tone: 'grey' }
    if (s.time) return { label: s.time, tone: 'green' }
    return i === 5 ? { label: 'Running', tone: 'blue' } : { label: 'Waiting', tone: 'grey' }
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Development', to: '/dev' }, { label: 'Repositories' }]} title="Repositories and pipelines">
        <Badge tone="blue">GitHub Free, primary</Badge>
        <Badge tone={stale ? 'red' : 'green'}>{stale ? `Gitea mirror out of sync, ${mirrorAge} min` : `Gitea mirror in sync, ${mirrorAge} min ago`}</Badge>
        <Badge tone="grey">Actions limit USD 0</Badge>
      </PageHeader>
      <SubNav items={DEV_TABS} />

      <Card title="Repositories" actions={
        <div className="row">
          <button className="btn btn-secondary btn-sm" onClick={() => { setMirrorAge(0); log('Mirror sync', 'All repositories', 'Gitea'); toast('Mirror synced.') }}>Sync mirror now</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { setMirrorAge(35); log('Mirror out of sync', '35 minutes, Janet James alerted', 'Mirror watch'); toast('Mirror 35 min old: out of sync. Janet James alerted.', 'red') }}>Prototype: age mirror</button>
        </div>
      }>
        <DataTable
          caption="Repositories"
          rows={repos}
          rowKey={(r) => r.repo}
          selectedKey={selected}
          onRowClick={(r) => setSelected(r.repo)}
          columns={[
            { key: 'r', header: 'Repository', primary: true, render: (r) => r.repo },
            { key: 'b', header: 'Branch', render: (r) => r.branch },
            { key: 'c', header: 'Last commit', render: (r) => r.commit },
            { key: 'p', header: 'Pipeline', render: (r) => <Badge tone={r.pipeline === 'Green' ? 'green' : 'red'}>{r.pipeline}</Badge> },
            { key: 'm', header: 'Mirror', render: () => <Badge tone={stale ? 'red' : 'green'}>{stale ? 'Out of sync' : 'In sync'}</Badge> },
          ]}
        />
      </Card>

      <div className="grid g-2">
        <Card title="Self-hosted runners">
          <DataTable
            caption="Self-hosted runners"
            rows={runners}
            rowKey={(r) => r.runner}
            columns={[
              { key: 'r', header: 'Runner', primary: true, render: (r) => r.runner },
              { key: 'h', header: 'Host', render: (r) => r.host },
              { key: 'u', header: 'Use', render: (r) => r.use },
              { key: 's', header: 'State', render: (r) => <Badge tone={r.state === 'Busy' ? 'blue' : 'green'}>{r.state}</Badge> },
            ]}
          />
          <p className="muted mt">GitHub-hosted runners are switched off. Agents push only to working branches. Any direct push to main is reverted and raised as an S1 incident.</p>
        </Card>
        <Card title={`Pipeline run ${repo.run}, ${repo.repo}`}>
          <ul className="list-plain">
            {pipelineStages.map((s, i) => {
              const st = stageState(i)
              return <li key={s.stage} className="list-row"><span>{s.stage}</span><Badge tone={st.tone}>{st.label}</Badge></li>
            })}
          </ul>
        </Card>
      </div>
    </>
  )
}
