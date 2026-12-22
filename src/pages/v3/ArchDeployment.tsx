import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, DataTable, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import {
  ENVIRONMENTS, HOSTS, containers as seedContainers, dataStores as seedStores, interfaces as seedInterfaces,
  type Container, type DataStore, type EnvName, type Interface, type Placement,
} from '../../data/arch2'
import { useStore } from '../../state/store'
import '../../styles/arch2.css'

const ENV_NAMES: EnvName[] = ['Production', 'Test', 'Development']
const PLACE_OPTIONS: Placement[] = ['VPS1', 'VPS2', 'Not deployed']

function backupTone(b: string) {
  if (b === 'None') return 'red' as const
  if (b === 'Not needed') return 'grey' as const
  return 'green' as const
}

/** Contract drafted from the interface when none is stored (prototype: generated text, synthetic). */
function contractText(i: Interface): string {
  if (i.spec) return i.spec
  if (i.protocol.startsWith('S3')) {
    return `openapi: 3.1.0
info:
  title: ${i.name}
  version: "1.0.0"
  description: Generated from the deployment view; ${i.fromTo}
paths:
  /backups/{store}/{date}:
    put:
      summary: Upload one encrypted backup object
      parameters:
        - { name: store, in: path, required: true, schema: { type: string } }
        - { name: date, in: path, required: true, schema: { type: string, format: date } }
      requestBody:
        content:
          application/octet-stream: {}
      responses:
        "200": { description: Stored, checksum returned }
        "403": { description: Key not allowed for this store }`
  }
  if (i.protocol.includes('Queue') || i.protocol.includes('OTLP') || i.protocol.includes('push')) {
    return `asyncapi: 3.0.0
info:
  title: ${i.name}
  version: "${i.contract?.match(/v(\d+)/)?.[1] ?? '1'}.0.0"
channels:
  ${i.id}:
    address: ${i.id}.events
    messages:
      event:
        payload:
          type: object
          required: [id, type, at]
          properties:
            id: { type: string }
            type: { type: string }
            at: { type: string, format: date-time }`
  }
  return `# ${i.contract ?? 'Generated contract'}
# ${i.name}: ${i.fromTo}, ${i.protocol}
# Pinned upstream specification; contract tests replay recorded calls.
interface: ${i.id}
protocol: ${i.protocol}
pinned: true
checks:
  - status codes match the pinned spec
  - required fields present in every response
  - no fields outside the spec`
}

/** S13 Deployment, data and interfaces (FR-ARC-15). */
export default function ArchDeployment() {
  const { log, toast, can } = useStore()
  const [containers, setContainers] = useState<Container[]>(seedContainers)
  const [stores, setStores] = useState<DataStore[]>(seedStores)
  const [ifaces, setIfaces] = useState<Interface[]>(seedInterfaces)
  const [view, setView] = useState<'diagram' | 'matrix'>('diagram')
  const [selected, setSelected] = useState<string | null>(null)
  const [contractFor, setContractFor] = useState<Interface | null>(null)
  const [aiContracts, setAiContracts] = useState(false)
  const [version, setVersion] = useState(4)
  const [tipDone, setTipDone] = useState(false)

  const unplaced = containers.flatMap((c) => ENV_NAMES.filter((e) => c.place[e] === '').map((e) => ({ c, e })))
  const noContract = ifaces.filter((i) => !i.contract)
  const noBackup = stores.filter((s) => s.backup === 'None' && s.cls !== 'D1')
  const retentionOpen = stores.filter((s) => !s.retentionConfirmed)

  const blocker = unplaced.length
    ? `${unplaced.length} container placement${unplaced.length > 1 ? 's are' : ' is'} missing: ${unplaced.map((u) => `${u.c.name} in ${u.e}`).join(', ')}.`
    : noContract.length ? `${noContract.length} interface has no generated contract: ${noContract.map((i) => i.name).join(', ')}.` : ''

  function place(id: string, env: EnvName, value: Placement) {
    const c = containers.find((x) => x.id === id)
    setContainers((list) => list.map((x) => (x.id === id ? { ...x, place: { ...x.place, [env]: value } } : x)))
    log('Placed container', `${c?.name ?? id} in ${env} on ${value}`)
  }

  function addBackup(id: string) {
    const s = stores.find((x) => x.id === id)
    setStores((list) => list.map((x) => (x.id === id ? { ...x, backup: 'Nightly', rpo: '24 h' } : x)))
    log('Added store to nightly backup', s?.store ?? id)
    toast(`${s?.store} added to the nightly job. Recovery point is now 24 hours.`)
  }

  function confirmRetention(id: string) {
    const s = stores.find((x) => x.id === id)
    setStores((list) => list.map((x) => (x.id === id ? { ...x, retentionConfirmed: true } : x)))
    log('Confirmed retention', `${s?.store}: ${s?.retention}`)
  }

  function generateContracts() {
    setIfaces((list) => list.map((i) => (i.contract ? i : { ...i, contract: 'OpenAPI 3.1, v1', tests: 5, state: 'Pass' })))
    log('Generated contracts', noContract.map((i) => i.name).join(', '))
    toast(`${noContract.length} contract generated and registered for contract tests on S33.`)
    setAiContracts(false)
  }

  const prodHost = containers.filter((c) => c.place.Production === 'VPS1')
  const vps2Only = containers.filter((c) => c.place.Production !== 'VPS1' && (c.place.Test === 'VPS2' || c.place.Development === 'VPS2'))
  const stagingCopy = containers.some((c) => c.place.Production === 'VPS1' && c.place.Test === 'VPS2')

  const keyFigures: KeyFigure[] = [
    { label: 'Hosts', value: HOSTS.length, tone: 'blue' },
    { label: 'Data stores', value: stores.length, tone: noBackup.length ? 'amber' : 'green', trend: noBackup.length ? `${noBackup.length} without backup` : 'All backed up or not needed',
      why: noBackup.length ? {
        reasons: noBackup.map((s) => `${s.store} is class ${s.cls} and has no backup.`),
        facts: [{ fact: 'D2 stores need a backup and a recovery point', source: 'SX1 data policy' }, { fact: 'Synapse media grows 12 GB a month', source: 'S15 run 6' }],
        rationale: 'A D2 store without backup cannot be restored after VPS1 is lost, so the recovery NFR cannot be met for it.',
        validation: 'AI checked every store against the class rules; only Synapse media fails.',
      } : undefined },
    { label: 'Interfaces', value: ifaces.length, tone: noContract.length ? 'amber' : 'green', trend: `${ifaces.length - noContract.length} of ${ifaces.length} with contracts` },
    { label: 'Environments', value: ENVIRONMENTS.length, tone: 'blue' },
    { label: 'Unplaced containers', value: unplaced.length, tone: unplaced.length ? 'red' : 'green',
      why: unplaced.length ? {
        reasons: unplaced.map((u) => `${u.c.name} has no host in ${u.e}.`),
        facts: [{ fact: 'Every container is placed on a host per environment', source: 'FR-ARC-15' }],
        rationale: 'Choose a host or mark the container Not deployed for that environment.',
        validation: 'AI compared the container view (S12) with the placement matrix.',
      } : undefined },
  ]

  return (
    <Page
      code="S13"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'Deployment and data' }, { label: 'GACT 2.0' }]}
      headerExtra={<Badge tone="grey">Version 0.{version}</Badge>}
      actions={{
        primary: {
          label: 'Save version', disabled: !!blocker, reason: blocker,
          onClick: () => {
            const v = version + 1
            setVersion(v)
            log('Saved architecture version', `Deployment, data and interfaces v0.${v}`)
            toast(`Version 0.${v} saved. Checks on S17 will use it.`)
          },
        },
        secondary: [
          { label: 'Generate contracts', onClick: () => (noContract.length ? setAiContracts(true) : toast('Every interface already has a generated contract.', 'blue')) },
          { label: 'Export diagrams', onClick: () => { log('Exported diagrams', `Deployment v0.${version}, GTD style`); toast('Deployment and data diagrams exported in the GTD colour and icon style.', 'blue') } },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        noBackup.length ? 'Synapse media has no backup. Add it to the nightly job; the recovery point becomes 24 hours.' : 'Every D2 store now has a backup. Run the recovery drill on S38 to prove the recovery point.',
        unplaced.length ? `${unplaced.length} placements are missing. otel in Test and loki in Production need a host or Not deployed.` : 'Every container is placed for every environment.',
        'Contracts generated here become the contract tests on S33; a changed contract fails the pull request.',
      ]}
    >
      {blocker && <p className="disabled-reason" role="status">Save version is blocked. {blocker}</p>}

      <div className="a2-grid3-wide">
        <Panel
          title="Deployment, production and test"
          id="s13-deploy"
          actions={
            <div className="seg static" role="tablist" aria-label="Deployment view">
              <button role="tab" aria-selected={view === 'diagram'} className={view === 'diagram' ? 'on' : ''} onClick={() => setView('diagram')}>Diagram</button>
              <button role="tab" aria-selected={view === 'matrix'} className={view === 'matrix' ? 'on' : ''} onClick={() => setView('matrix')}>Placement</button>
            </div>
          }
        >
          {view === 'diagram' ? (
            <div>
              <div className="a2-zone a2-edge"><strong>Cloudflare:</strong> DNS, TLS, WAF</div>
              <div className="a2-hosts">
                <div className="a2-host prod">
                  <h3>VPS1, production</h3>
                  <div className="a2-chips">
                    {prodHost.map((c) => (
                      <button key={c.id} className={`a2-chip ${selected === c.id ? 'sel' : ''}`} title={c.purpose} onClick={() => setSelected(selected === c.id ? null : c.id)}>{c.name}</button>
                    ))}
                  </div>
                </div>
                <div className="a2-host test">
                  <h3>VPS2, development and test</h3>
                  <div className="a2-chips">
                    {vps2Only.map((c) => (
                      <button key={c.id} className={`a2-chip ${selected === c.id ? 'sel' : ''}`} title={c.purpose} onClick={() => setSelected(selected === c.id ? null : c.id)}>{c.name}</button>
                    ))}
                    {stagingCopy && <button className="a2-chip" title="Copy of the production stack for Test" onClick={() => setView('matrix')}>staging</button>}
                  </div>
                </div>
              </div>
              {unplaced.length > 0 && (
                <div className="a2-zone" style={{ borderColor: 'var(--red-fg)', marginBottom: 10 }}>
                  <strong style={{ color: 'var(--red-fg)' }}>Not placed:</strong>{' '}
                  {unplaced.map((u) => (
                    <button key={`${u.c.id}-${u.e}`} className="a2-chip unplaced" style={{ marginRight: 6 }} onClick={() => setView('matrix')}>{u.c.name}, {u.e}</button>
                  ))}
                </div>
              )}
              <div className="a2-zone">Backups: encrypted, off site, nightly; GitHub with Gitea mirror</div>
              {selected && (() => {
                const c = containers.find((x) => x.id === selected)!
                return (
                  <div className="mt small">
                    <strong>{c.name}</strong>: {c.purpose}.{' '}
                    {ENV_NAMES.map((e) => `${e} ${c.place[e] || 'not placed'}`).join(', ')}.
                  </div>
                )
              })()}
            </div>
          ) : (
            <div className="table-wrap a2-matrix">
              <table className="data-table">
                <caption className="sr-only">Container placement per environment</caption>
                <thead><tr><th scope="col">Container</th>{ENV_NAMES.map((e) => <th key={e} scope="col">{e}</th>)}</tr></thead>
                <tbody>
                  {containers.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.name}</strong><div className="muted small">{c.purpose}</div></td>
                      {ENV_NAMES.map((e) => (
                        <td key={e} className={c.place[e] === '' ? 'unplaced' : ''}>
                          <select className="input" aria-label={`${c.name} host in ${e}`} value={c.place[e]} onChange={(ev) => place(c.id, e, ev.target.value as Placement)}>
                            {c.place[e] === '' && <option value="">Choose host</option>}
                            {PLACE_OPTIONS.map((p) => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Data stores" id="s13-stores">
          <DataTable<DataStore>
            caption="Data stores with class, retention, backup and recovery point"
            rows={stores}
            rowKey={(s) => s.id}
            columns={[
              { key: 's', header: 'Store', primary: true, render: (s) => s.store },
              { key: 'c', header: 'Class', render: (s) => s.cls },
              {
                key: 'b', header: 'Backup', render: (s) => (
                  <span className="row" style={{ gap: 6 }}>
                    <Badge tone={backupTone(s.backup)}>{s.backup}</Badge>
                    {s.backup === 'None' && s.cls !== 'D1' && <button className="btn btn-secondary btn-sm" onClick={() => addBackup(s.id)}>Add to nightly</button>}
                  </span>
                ),
              },
              { key: 'r', header: 'RPO', render: (s) => s.rpo },
              {
                key: 'ret', header: 'Retention', render: (s) => s.retentionConfirmed ? s.retention : (
                  <span className="row" style={{ gap: 6 }}>
                    <span>{s.retention}</span>
                    {can('approve')
                      ? <button className="btn btn-secondary btn-sm" onClick={() => confirmRetention(s.id)}>Confirm</button>
                      : <Badge tone="amber">CEO to confirm</Badge>}
                  </span>
                ),
              },
            ]}
          />
          <p className="muted small mt">Retention per class is set in GDOC policy, CEO to confirm{retentionOpen.length ? ` (${retentionOpen.length} open)` : ''}.</p>
        </Panel>

        <div className="stack">
          {noBackup.length > 0 && !tipDone && (
            <AiPanel
              title="AI fix for the backup finding"
              confirmLabel="Add Synapse media to the nightly job"
              onConfirm={() => { noBackup.forEach((s) => addBackup(s.id)); setTipDone(true) }}
              onDismiss={() => { setTipDone(true); log('Dismissed AI suggestion', 'Synapse media backup') }}
            >
              <p>Synapse media is class D2 with no backup. Adding it to the nightly encrypted off-site job sets the recovery point to 24 hours and closes comment 2 on S17.</p>
            </AiPanel>
          )}
          <Panel title="Environments" id="s13-envs">
            <ul className="a2-list">
              {ENVIRONMENTS.map((e) => {
                const count = containers.filter((c) => c.place[e.name] === 'VPS1' || c.place[e.name] === 'VPS2').length
                const missing = containers.filter((c) => c.place[e.name] === '').length
                return (
                  <li key={e.name}>
                    <div><div className="t">{e.name}</div><div className="s">{e.note}, {count} containers{missing ? `, ${missing} not placed` : ''}</div></div>
                    <Badge tone={missing ? 'amber' : 'green'}>{missing ? 'Gaps' : e.state}</Badge>
                  </li>
                )
              })}
            </ul>
            <div className="muted small mt">{HOSTS.map((h) => <div key={h.id}>{h.label}: {h.size}</div>)}</div>
          </Panel>
        </div>
      </div>

      <div className="a2-section">
        <Panel title="Interfaces and contracts" id="s13-ifaces" sub="Select an interface to see its generated contract">
          <DataTable<Interface>
            caption="Interfaces and their generated contracts"
            rows={ifaces}
            rowKey={(i) => i.id}
            onRowClick={(i) => setContractFor(i)}
            columns={[
              { key: 'n', header: 'Interface', primary: true, render: (i) => i.name },
              { key: 'f', header: 'From, to', render: (i) => i.fromTo },
              { key: 'p', header: 'Protocol', render: (i) => i.protocol },
              { key: 'c', header: 'Contract', render: (i) => i.contract ?? <Badge tone="red">Not generated</Badge> },
              { key: 't', header: 'Tests', render: (i) => i.tests },
              { key: 's', header: 'State', render: (i) => <Badge tone={i.state === 'Pass' ? 'green' : 'red'}>{i.state}</Badge> },
            ]}
          />
        </Panel>
      </div>

      <Modal open={aiContracts} title="Generate contracts" onClose={() => setAiContracts(false)}>
        <AiPanel title="AI drafted contracts" confirmLabel="Accept and register for contract tests" onConfirm={generateContracts} onDismiss={() => setAiContracts(false)}>
          <p>Drafted from the container view and the recorded calls on VPS2:</p>
          <ul>{noContract.map((i) => <li key={i.id}>{i.name}: OpenAPI 3.1, 5 contract tests ({i.fromTo})</li>)}</ul>
          <pre className="code-view" style={{ minHeight: 0, maxHeight: 220 }}>{noContract[0] ? contractText(noContract[0]) : ''}</pre>
        </AiPanel>
      </Modal>

      <Modal open={contractFor !== null} title={`Contract: ${contractFor?.name ?? ''}`} onClose={() => setContractFor(null)}>
        {contractFor && (
          <div className="stack">
            <p>{contractFor.fromTo}, {contractFor.protocol}. {contractFor.contract ? <>Contract <strong>{contractFor.contract}</strong>, {contractFor.tests} contract tests.</> : 'No contract yet.'}</p>
            {contractFor.contract
              ? <pre className="code-view" style={{ minHeight: 0 }}>{contractText(contractFor)}</pre>
              : <p className="disabled-reason">Generate contracts to draft one. Save version stays blocked until then.</p>}
            <p className="muted small">The contract tests on <Link to="/test">S33 System testing</Link> load this contract on every run.</p>
          </div>
        )}
      </Modal>
    </Page>
  )
}
