import { useState } from 'react'
import { Badge, Card, DataTable, Field, PageHeader } from '../components/ui'
import { configRegister, releaseHistory } from '../data/mock'
import { useStore } from '../state/store'

const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/

/** S16 Versions and configuration (FR-CTL-01, 02): register, drift, releases and baselines. */
export default function Configuration() {
  const { log, toast } = useStore()
  const [lastCheck, setLastCheck] = useState('06:00 today')
  const [checking, setChecking] = useState(false)
  const [version, setVersion] = useState('')
  const [versionMsg, setVersionMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const used = releaseHistory.filter((r) => SEMVER.test(r.version)).map((r) => r.version)

  function driftCheck() {
    setChecking(true)
    setTimeout(() => {
      setChecking(false)
      const t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      setLastCheck(`${t} today`)
      log('Ran drift check', '7 items, no drift', 'Drift checker')
      toast('Drift check: no manual changes found.')
    }, 900)
  }

  function checkVersion(e: React.FormEvent) {
    e.preventDefault()
    const v = version.trim()
    if (!SEMVER.test(v)) setVersionMsg({ ok: false, text: 'Use a semantic version, for example 2.1.0.' })
    else if (used.includes(v)) { setVersionMsg({ ok: false, text: `Refused: ${v} is already used by a protected tag.` }); log('Refused version', v, 'Release control') }
    else setVersionMsg({ ok: true, text: `${v} is free and can be tagged.` })
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Configuration' }]} title="Versions and configuration" />
      <Card title="Configuration register" actions={
        <div className="row">
          <span className="muted small">Last drift check {lastCheck}</span>
          <button className="btn btn-secondary btn-sm" onClick={driftCheck} disabled={checking}>{checking ? 'Checking' : 'Run drift check'}</button>
        </div>
      }>
        <DataTable
          caption="Configuration register"
          rows={configRegister}
          rowKey={(r) => r.item}
          columns={[
            { key: 'i', header: 'Item', primary: true, render: (r) => r.item },
            { key: 't', header: 'Type', render: (r) => r.type },
            { key: 'o', header: 'Owner', render: (r) => r.owner },
            { key: 'v', header: 'Version or expiry', render: (r) => r.version },
            { key: 'd', header: 'Drift', render: (r) => <Badge tone={r.tone}>{r.drift}</Badge> },
          ]}
        />
      </Card>

      <div className="grid g-wide-left">
        <Card title="Release history, GACT">
          <DataTable
            caption="Release history"
            rows={releaseHistory}
            rowKey={(r) => r.release + r.version}
            columns={[
              { key: 'r', header: 'Release', primary: true, render: (r) => r.release },
              { key: 'v', header: 'Version', render: (r) => r.version },
              { key: 'd', header: 'Digest', render: (r) => <code>{r.digest}</code> },
              { key: 'a', header: 'Approved by', render: (r) => r.by },
              { key: 's', header: 'State', render: (r) => <Badge tone={r.tone}>{r.state}</Badge> },
            ]}
          />
        </Card>
        <Card title="Check a version number">
          <form className="stack" onSubmit={checkVersion}>
            <Field label="Proposed version" htmlFor="ver">
              <input id="ver" className="input" placeholder="2.1.0" value={version} onChange={(e) => { setVersion(e.target.value); setVersionMsg(null) }} />
            </Field>
            <button className="btn btn-secondary" type="submit">Check</button>
            {versionMsg && <p className={versionMsg.ok ? '' : 'field-error'} role="status">{versionMsg.text}</p>}
          </form>
        </Card>
      </div>
    </>
  )
}
