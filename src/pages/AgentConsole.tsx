import { useState } from 'react'
import { Badge, Card, DataTable, DEV_TABS, PageHeader, SubNav } from '../components/ui'
import { agentRuns, hardSteps as seed } from '../data/mock25'
import { useStore } from '../state/store'

/** S24 Agent console: runs by engine and model, hard-step watch, prompt pack (FR-DEV-01). */
export default function AgentConsole() {
  const { log, toast, can } = useStore()
  const [steps, setSteps] = useState(seed)
  const spend = agentRuns.reduce((s, r) => s + r.cost, 0)

  function failRetry(step: string) {
    setSteps((list) => list.map((s) => {
      if (s.step !== step) return s
      const retries = s.retries + 1
      if (retries > 2) {
        log('Paged a person', `${step} after two failed retries`, 'Hard-step watch')
        toast(`${step}: two retries failed. Janet James paged.`, 'red')
        return { ...s, retries, state: 'Person paged', tone: 'red' }
      }
      return { ...s, retries, state: `Retry ${retries}`, tone: 'amber' }
    }))
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Development', to: '/dev' }, { label: 'Agents' }]} title="Agent console">
        <Badge tone="green">Rule source hash matches CLAUDE.md and AGENTS.md</Badge>
      </PageHeader>
      <SubNav items={DEV_TABS} />

      <Card title="Agent runs, today">
        <DataTable
          caption="Agent runs"
          rows={agentRuns}
          rowKey={(r) => r.agent + r.packet}
          columns={[
            { key: 'a', header: 'Agent', primary: true, render: (r) => r.agent },
            { key: 'e', header: 'Engine', render: (r) => r.engine },
            { key: 'm', header: 'Model', render: (r) => r.model },
            { key: 'p', header: 'Packet', render: (r) => r.packet },
            { key: 't', header: 'Tokens', render: (r) => r.tokens },
            ...(can('seeCosts') ? [{ key: 'c', header: 'Cost', render: (r: (typeof agentRuns)[number]) => `USD ${r.cost.toFixed(2)}` }] : []),
            { key: 'r', header: 'Result', render: (r) => <Badge tone={r.tone}>{r.result}</Badge> },
          ]}
        />
      </Card>

      <div className="grid g-2">
        <Card title="Hard-step watch">
          <DataTable
            caption="Hard-step watch"
            rows={steps}
            rowKey={(s) => s.step}
            columns={[
              { key: 's', header: 'Step', primary: true, render: (s) => s.step },
              { key: 't', header: 'Timeout', render: (s) => s.timeout },
              { key: 'st', header: 'State', render: (s) => <Badge tone={s.tone}>{s.state}</Badge> },
              { key: 'x', header: 'Prototype', render: (s) => s.retries > 2 ? <span className="muted small">Paged</span> : <button className="btn btn-ghost btn-sm" onClick={() => failRetry(s.step)}>Fail a retry</button> },
            ]}
          />
          <p className="muted mt">After two failed retries a person is paged.</p>
        </Card>
        <Card title="Prompt pack and models">
          <div className="kv"><span className="k">Prompt pack</span><span className="v">1.4.0, approved 15 Dec</span></div>
          <div className="kv"><span className="k">Builder model</span><span className="v">Pinned, change needs CEO</span></div>
          <div className="kv"><span className="k">Reviewer model</span><span className="v">Pinned, other engine</span></div>
          {can('seeCosts') && <div className="kv"><span className="k">Spend today</span><span className="v">USD {spend.toFixed(2)} of USD 120 cap</span></div>}
        </Card>
      </div>
    </>
  )
}
