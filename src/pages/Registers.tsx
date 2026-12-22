import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, Card, DataTable, PageHeader, REG_TABS, SubNav } from '../components/ui'
import { rcas, risks } from '../data/mock25'
import type { Decision, Issue } from '../data/mock25'
import { useStore } from '../state/store'

type Tab = 'Decisions' | 'Issues' | 'Risks' | 'RCA'
const SCOPES = { Programme: 'GACT programme', Project: 'GACT 2.0', Function: 'Digital function' } as const

/** S21 Registers: decision, issue and risk registers per programme, project or function (FR-REG-02). */
export default function Registers() {
  const { decisions, issues, updateIssue, log, toast } = useStore()
  const [tab, setTab] = useState<Tab | null>(null)
  const [scope, setScope] = useState<keyof typeof SCOPES>('Project')
  const show = (t: Tab) => tab === null || tab === t
  const i005 = issues.find((i) => i.id === 'I-005')

  const counts: [Tab, number][] = [['Decisions', decisions.length], ['Issues', issues.filter((i) => i.state !== 'Closed').length], ['Risks', risks.length], ['RCA', rcas.length]]

  return (
    <>
      <PageHeader crumbs={[{ label: 'Registers and RCA', to: '/registers' }, { label: SCOPES[scope] }]} title={`Registers, ${SCOPES[scope]}`}>
        <div className="chips" role="group" aria-label="Show register">
          {counts.map(([t, n]) => (
            <button key={t} className={`badge chip badge-${tab === t ? 'blue' : 'grey'}`} aria-pressed={tab === t} onClick={() => setTab(tab === t ? null : t)}>{t} {n}</button>
          ))}
        </div>
        <select className="input" style={{ minHeight: 36, width: 'auto', marginLeft: 'auto' }} value={scope} onChange={(e) => setScope(e.target.value as keyof typeof SCOPES)} aria-label="Scope">
          {Object.keys(SCOPES).map((s) => <option key={s} value={s}>Scope: {s}</option>)}
        </select>
      </PageHeader>
      <SubNav items={REG_TABS} />

      {show('Decisions') && (
        <Card title="Decision register">
          <DataTable<Decision>
            caption="Decision register"
            rows={decisions}
            rowKey={(d) => d.id}
            columns={[
              { key: 'id', header: 'ID', render: (d) => d.id },
              { key: 'd', header: 'Decision', primary: true, render: (d) => d.decision },
              { key: 'o', header: 'Options', render: (d) => d.options },
              { key: 'b', header: 'Decided by', render: (d) => d.by },
              { key: 'dt', header: 'Date', render: (d) => d.date },
              { key: 'r', header: 'Review', render: (d) => d.review },
            ]}
          />
          <p className="muted small mt">Gate, plan, release and change decisions are written here automatically with decider, date and evidence.</p>
        </Card>
      )}

      <div className="grid g-wide-left">
        {show('Issues') && (
          <Card title="Issue register">
            <DataTable<Issue>
              caption="Issue register"
              rows={issues}
              rowKey={(i) => i.id}
              columns={[
                { key: 'id', header: 'ID', render: (i) => i.id },
                { key: 'i', header: 'Issue', primary: true, render: (i) => i.issue },
                { key: 'o', header: 'Owner', render: (i) => i.owner },
                { key: 'd', header: 'Due', render: (i) => i.due },
                { key: 's', header: 'State', render: (i) => <Badge tone={i.tone}>{i.state}</Badge> },
              ]}
            />
          </Card>
        )}
        {(show('Issues') || show('Decisions')) && (
          <AiPanel
            title="AI on this register"
            confirmLabel="Escalate I-005 and raise RCA"
            onConfirm={i005?.state === 'Open' ? () => {
              updateIssue('I-005', { state: 'Escalated', tone: 'red' })
              log('Escalated to S1 and raised RCA', 'I-005')
              toast('I-005 escalated to S1. RCA opened with Janet James as owner.')
            } : undefined}
          >
            <p>Every decision links its evidence, gate and review date.</p>
            <p>I-005 blocks day 1. Suggest escalate to S1 and raise RCA if not fixed by 09:00.</p>
            {i005?.state === 'Escalated' && <p><strong>Escalated by you.</strong></p>}
            <p className="mt">AI drafts. A person records the decision.</p>
          </AiPanel>
        )}
      </div>

      {show('Risks') && (
        <Card title="Risk register" className="mt">
          <DataTable
            caption="Risk register"
            rows={risks}
            rowKey={(r) => r.id}
            columns={[
              { key: 'id', header: 'ID', render: (r) => r.id },
              { key: 'r', header: 'Risk', primary: true, render: (r) => r.risk },
              { key: 'o', header: 'Owner', render: (r) => r.owner },
              { key: 'g', header: 'Rating', render: (r) => <Badge tone={r.tone}>{r.rating}</Badge> },
            ]}
          />
        </Card>
      )}

      {show('RCA') && (
        <Card title="Root cause analyses" className="mt">
          <DataTable
            caption="Root cause analyses"
            rows={rcas}
            rowKey={(r) => r.id}
            columns={[
              { key: 'id', header: 'RCA', primary: true, render: (r) => r.id === 'RCA-002' ? <Link to="/registers/rca">{r.id}</Link> : r.id },
              { key: 't', header: 'Trigger', render: (r) => r.trigger },
              { key: 's', header: 'System', render: (r) => r.system },
              { key: 'st', header: 'State', render: (r) => <Badge tone={r.tone}>{r.state}</Badge> },
            ]}
          />
        </Card>
      )}
    </>
  )
}
