import { useState } from 'react'
import { AiPanel, Badge, Card, DataTable, GCOM_TABS, PageHeader, SubNav } from '../components/ui'
import { boardMeasures, objectives as seed, unplanned as seedUnplanned } from '../data/mock25'
import { useStore } from '../state/store'

/** S28 GCOM objectives and alignment (FR-GCM-01): work per objective, unplanned work, Board measures. */
export default function Objectives() {
  const { can, log, toast, addDecision } = useStore()
  const [objectives, setObjectives] = useState(seed)
  const [unplanned, setUnplanned] = useState(seedUnplanned)
  const unplannedSpend = unplanned.reduce((s, u) => s + u.spend, 0)
  const rows = [
    ...objectives,
    ...(unplanned.length ? [{ trace: 'None', objective: 'Unplanned work', programmes: `${unplanned.length} items: ${unplanned.map((u) => u.item).join(', ')}`, spend: unplannedSpend, status: 'Review', tone: 'red' as const }] : []),
  ]

  return (
    <>
      <PageHeader crumbs={[{ label: 'GCOM', to: '/gcom/meetings' }, { label: 'Objectives FY2027' }]} title="GCOM objectives and alignment">
        <Badge tone="blue">Trace to GCOM Charter FY2027</Badge>
      </PageHeader>
      <SubNav items={GCOM_TABS} />

      <Card title="Objectives and the work that serves them">
        <DataTable
          caption="Objectives"
          rows={rows}
          rowKey={(r) => r.trace + r.objective}
          columns={[
            { key: 't', header: 'Trace', render: (r) => r.trace },
            { key: 'o', header: 'Objective', primary: true, render: (r) => r.objective },
            { key: 'p', header: 'Programmes', render: (r) => r.programmes },
            ...(can('seeCosts') ? [{ key: 's', header: 'Spend to date', render: (r: (typeof rows)[number]) => `USD ${r.spend}` }] : []),
            { key: 'v', header: 'Value status', render: (r) => <Badge tone={r.tone}>{r.status}</Badge> },
          ]}
        />
        <p className="muted small mt">An intake without a GCOM trace cannot be submitted at G0. Work with no trace is reported as unplanned.</p>
      </Card>

      <div className="grid g-2">
        <Card title="Board measures fed by GACT">
          <DataTable
            caption="Board measures"
            rows={boardMeasures}
            rowKey={(b) => b.measure}
            columns={[
              { key: 'm', header: 'Measure', primary: true, render: (b) => b.measure },
              { key: 't', header: 'Target', render: (b) => b.target },
              { key: 'a', header: 'Actual', render: (b) => b.actual },
            ]}
          />
        </Card>
        <AiPanel
          title="AI on GCOM alignment"
          confirmLabel="Link Ples SMS to AO4"
          onConfirm={unplanned.some((u) => u.item === 'Ples SMS') ? () => {
            setUnplanned((u) => u.filter((x) => x.item !== 'Ples SMS'))
            setObjectives((o) => o.map((x) => (x.trace === 'AO4' ? { ...x, programmes: `${x.programmes}, Ples SMS`, spend: x.spend + 25 } : x)))
            addDecision({ decision: 'Trace Ples SMS to AO4 Growth', options: 'Link to AO4, stop at G1', review: 'G1' })
            log('Linked to GCOM trace', 'Ples SMS to AO4')
            toast('Ples SMS now traces to AO4.')
          } : undefined}
        >
          <p>{unplanned.length} items have no GCOM trace. Per the Charter, work with no trace is reported as unplanned.</p>
          {unplanned.some((u) => u.item === 'Ples SMS') ? <p>Suggest: link Ples SMS to AO4, or stop it at G1.</p> : <p><strong>Ples SMS linked to AO4 by you.</strong></p>}
          <p className="mt">AI suggests. You decide.</p>
        </AiPanel>
      </div>
    </>
  )
}
