import { useEffect, useRef, useState } from 'react'
import { Badge, Card, DataTable, DEV_TABS, PageHeader, SubNav } from '../components/ui'
import { dnsRecords, logLines, moreLogLines, servers } from '../data/mock25'

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="meter">
      <span className="muted">{label}</span>
      <div className="meter-track" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`meter-fill ${value > 70 ? 'warn' : ''}`} style={{ width: `${value}%` }} />
      </div>
      <span>{value} per cent</span>
    </div>
  )
}

/** S25 Environments and deployments: VPS1 and VPS2 health, versions, DNS from code, live logs. */
export default function Environments() {
  const [lines, setLines] = useState(logLines)
  const [paused, setPaused] = useState(false)
  const logRef = useRef<HTMLPreElement>(null)

  useEffect(() => {
    if (paused) return
    const t = setInterval(() => {
      const now = new Date().toLocaleTimeString('en-GB')
      setLines((l) => [...l.slice(-40), `${now} ${moreLogLines[Math.floor(Math.random() * moreLogLines.length)]}`])
    }, 2500)
    return () => clearInterval(t)
  }, [paused])

  useEffect(() => { logRef.current?.scrollTo(0, logRef.current.scrollHeight) }, [lines])

  return (
    <>
      <PageHeader crumbs={[{ label: 'Development', to: '/dev' }, { label: 'Environments' }]} title="Environments and deployments" />
      <SubNav items={DEV_TABS} />
      <div className="grid g-2">
        {servers.map((s) => (
          <Card key={s.name} title={s.name}>
            <Meter label="CPU" value={s.cpu} />
            <Meter label="Memory" value={s.mem} />
            <Meter label="Disk" value={s.disk} />
            <div className="row mt">
              <Badge tone={s.tone}>{s.version}</Badge>
              {s.mem > 70 && <span className="disabled-reason">Above 70 per cent: S2 alert if it lasts 15 minutes.</span>}
            </div>
          </Card>
        ))}
      </div>
      <div className="grid g-2">
        <Card title="Cloudflare DNS, from code">
          <DataTable
            caption="Cloudflare DNS"
            rows={dnsRecords}
            rowKey={(r) => r.record}
            columns={[
              { key: 'r', header: 'Record', primary: true, render: (r) => r.record },
              { key: 't', header: 'Target', render: (r) => r.target },
              { key: 'p', header: 'Proxy', render: (r) => r.proxy },
              { key: 's', header: 'State', render: (r) => <Badge tone={r.tone}>{r.state}</Badge> },
            ]}
          />
          <p className="muted small mt">Records are applied from the gact-infra repository. Manual changes show as drift.</p>
        </Card>
        <Card title="Logs, staging, last 2 minutes" actions={
          <button className="btn btn-secondary btn-sm" onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        }>
          <pre ref={logRef} className="code-view log-view" aria-live="off">
            {lines.map((l, i) => <div key={i} className={l.includes('WARN') ? 'warn' : ''}>{l}</div>)}
          </pre>
        </Card>
      </div>
    </>
  )
}
