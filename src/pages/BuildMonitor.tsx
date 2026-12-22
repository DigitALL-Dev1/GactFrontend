import { useState } from 'react'
import { AiPanel, Badge, Card, DataTable, PageHeader, Stat } from '../components/ui'
import { packets as seed, packetTone, type Packet } from '../data/mock'
import { useStore } from '../state/store'

/** S08 Build monitor: packets, engines, tests, cost, merge bot and Programme Director (FR-BLD-03, 04, FR-INV-04). */
export default function BuildMonitor() {
  const { log, toast, can } = useStore()
  const [packets, setPackets] = useState(seed)
  const g3Approved = true // GACT 2.0 is at G5; build tasks are allowed.
  const verified = 212 + packets.filter((p) => p.state === 'Verified').length - seed.filter((p) => p.state === 'Verified').length
  const blocked = packets.filter((p) => p.state === 'Blocked').length + 2

  function start(p: Packet) {
    if (!g3Approved) { toast('Refused: G3 is not approved.', 'red'); log('Refused start', `${p.id}, G3 not approved`, 'Build gate'); return }
    if (!p.hasTest) { toast(`Refused: ${p.id} has no test. Write the test first.`, 'red'); log('Refused start', `${p.id}, no test`, 'Build gate'); return }
    setPackets((ps) => ps.map((x) => (x.id === p.id ? { ...x, state: 'In review', tests: 'Running' } : x)))
    log('Started packet', p.id)
    toast(`${p.id} started.`)
  }

  function requestMerge(p: Packet) {
    if (p.tests.includes('fail')) {
      toast(`Merge bot refused ${p.id}: tests failed. Logged.`, 'red')
      log('Refused', `${p.id} tests failed`, 'Merge bot')
      return
    }
    setPackets((ps) => ps.map((x) => (x.id === p.id ? { ...x, state: 'Verified' } : x)))
    log('Merged', p.id, 'Merge bot')
    toast(`Merge bot merged ${p.id}.`)
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Build', to: '/build' }, { label: 'GACT 2.0' }]} title="Build monitor" />
      <div className="grid g-4 keep-2">
        <Stat label="Packets verified" value={`${verified} of 486`} badge={`${Math.round((verified / 486) * 100)} per cent`} tone="green" />
        <Stat label="First-merge pass" value="93 per cent" badge="Target 90" tone="green" />
        {can('seeCosts') && <Stat label="AI spend" value="USD 612" badge="Cap USD 1,500" tone="green" to="/cost-ledger" />}
        <Stat label="Blocked packets" value={blocked} badge="Waiting input" tone="amber" />
      </div>

      <Card title="Task packets" className="mt">
        <DataTable<Packet>
          caption="Task packets"
          rows={packets}
          rowKey={(p) => p.id}
          columns={[
            { key: 'id', header: 'Packet', primary: true, render: (p) => p.id },
            { key: 'req', header: 'Requirement', render: (p) => p.req },
            { key: 'builder', header: 'Builder', render: (p) => p.builder },
            { key: 'reviewer', header: 'Reviewer', render: (p) => p.reviewer },
            { key: 'tests', header: 'Tests', render: (p) => p.tests },
            ...(can('seeCosts') ? [{ key: 'cost', header: 'Cost', render: (p: Packet) => `USD ${p.cost.toFixed(2)}` }] : []),
            { key: 'state', header: 'State', render: (p) => <Badge tone={packetTone[p.state]}>{p.state}</Badge> },
            {
              key: 'act', header: 'Action', render: (p) => {
                if (p.state === 'Ready') return (
                  <span className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                    {!p.hasTest && <button className="btn btn-secondary btn-sm" onClick={() => { setPackets((ps) => ps.map((x) => (x.id === p.id ? { ...x, hasTest: true, tests: '6 written' } : x))); log('Wrote test first', p.id) }}>Write test</button>}
                    <button className="btn btn-secondary btn-sm" onClick={() => start(p)}>Start</button>
                  </span>
                )
                if (p.state === 'Fixing' || p.state === 'In review') return <button className="btn btn-secondary btn-sm" onClick={() => requestMerge(p)}>Request merge</button>
                return <span className="muted small">None</span>
              },
            },
          ]}
        />
      </Card>

      <div className="grid g-wide-right">
        <Card title="Merge bot">
          <p>Merges only on green checks and independent review.</p>
          <div className="row mt"><Badge tone="green">Main branch green</Badge><Badge tone="blue">Branch locks: 6</Badge></div>
        </Card>
        <AiPanel title="Programme Director">
          <p>P-0215 blocked 5 hours on audit table design.</p>
          <p>Chasing Janet James. Forecast G5 on day 4, 16:00.</p>
          <p>Routing: simple packets moved to lower-cost model, saving USD 38 so far.</p>
        </AiPanel>
      </div>
    </>
  )
}
