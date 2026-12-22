import { useState } from 'react'
import { Card, DataTable, PageHeader } from '../components/ui'
import { costEntries, enginesByTask, ratings as seed } from '../data/mock'
import { useStore } from '../state/store'

/** S13 Cost ledger and ratings (FR-PMO-04 to 06). An LLM rating of a person is refused. */
export default function CostLedger() {
  const { log, toast } = useStore()
  const [ratings, setRatings] = useState(seed)
  const [filter, setFilter] = useState('All')
  const rows = costEntries.filter((c) => filter === 'All' || c.type === filter)

  return (
    <>
      <PageHeader crumbs={[{ label: 'Cost ledger' }]} title="Cost ledger and ratings" />
      <Card title="Cost entries, GACT 2.0, this week" actions={
        <select className="input" style={{ minHeight: 36, width: 'auto' }} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by type">
          <option>All</option><option>Hours</option><option>Tokens</option><option>Infra</option>
        </select>
      }>
        <DataTable
          caption="Cost entries"
          rows={rows}
          rowKey={(c) => c.date + c.who + c.packet}
          columns={[
            { key: 'date', header: 'Date', render: (c) => c.date },
            { key: 'who', header: 'Who or what', primary: true, render: (c) => c.who },
            { key: 'type', header: 'Type', render: (c) => c.type },
            { key: 'qty', header: 'Quantity', render: (c) => c.qty },
            { key: 'usd', header: 'USD', render: (c) => c.usd },
            { key: 'packet', header: 'Packet', render: (c) => c.packet },
          ]}
        />
        <p className="muted small mt">Hourly rates are open item 1, set by the CEO. Unallocated hours show as their own line on the project dashboard.</p>
      </Card>

      <div className="grid g-2">
        <Card title="Ratings of outputs">
          <DataTable
            caption="Ratings of outputs"
            rows={ratings}
            rowKey={(r) => r.output}
            columns={[
              { key: 'o', header: 'Output', primary: true, render: (r) => r.output },
              {
                key: 'h', header: 'Human', render: (r) => (
                  <select
                    value={r.human}
                    aria-label={`Human rating for ${r.output}`}
                    onChange={(e) => {
                      const human = Number(e.target.value)
                      setRatings(ratings.map((x) => (x.output === r.output ? { ...x, human } : x)))
                      log('Rated output', `${r.output}, ${human} of 5`)
                    }}
                  >
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} of 5</option>)}
                  </select>
                ),
              },
              { key: 'l', header: 'LLM', render: (r) => `${r.llm} of 5` },
            ]}
          />
        </Card>
        <Card title="Engines by task type">
          <DataTable
            caption="Engines by task type"
            rows={enginesByTask}
            rowKey={(r) => r.task}
            columns={[
              { key: 't', header: 'Task type', primary: true, render: (r) => r.task },
              { key: 'b', header: 'Best value', render: (r) => r.best },
              { key: 'c', header: 'Cost each', render: (r) => r.cost },
            ]}
          />
          <p className="muted mt">LLM never rates a person. People decide rewards.</p>
          <button
            className="btn btn-secondary btn-sm mt"
            onClick={() => { toast('Refused by the data model: an LLM cannot rate a person.', 'red'); log('Refused', 'LLM rating of Janet James', 'Data model') }}
          >
            Ask LLM to rate Janet James
          </button>
        </Card>
      </div>
    </>
  )
}
