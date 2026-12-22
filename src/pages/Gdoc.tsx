import { useState } from 'react'
import { AiPanel, Badge, Card, DataTable, Field, Modal, PageHeader } from '../components/ui'
import { gdocItems, type GdocItem } from '../data/mock25'
import { useStore } from '../state/store'

type Filter = 'All' | 'Documents' | 'Artifacts' | 'Superseded' | 'Review due'

/** S27 Documents and artifacts, GDOC (FR-GDC-01): new versions supersede, never delete. */
export default function Gdoc() {
  const { user, log, toast } = useStore()
  const [items, setItems] = useState(gdocItems)
  const [filter, setFilter] = useState<Filter>('All')
  const [fileOpen, setFileOpen] = useState(false)
  const [draft, setDraft] = useState({ item: '', type: 'Document' as GdocItem['type'], version: '', standard: 'GTD' })

  const match: Record<Filter, (i: GdocItem) => boolean> = {
    All: () => true,
    Documents: (i) => i.type === 'Document',
    Artifacts: (i) => i.type === 'Artifact',
    Superseded: (i) => i.status === 'Superseded',
    'Review due': (i) => !!i.reviewDue,
  }
  const rows = items.filter(match[filter])

  function file(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.item.trim() || !draft.version.trim()) return
    const name = draft.item.trim()
    const earlier = items.filter((i) => i.item === name && i.status !== 'Superseded')
    if (earlier.some((i) => i.version === draft.version.trim())) { toast(`${name} ${draft.version} already exists.`, 'red'); return }
    setItems((list) => [
      { id: `g${Date.now()}`, item: name, type: draft.type, version: draft.version.trim(), standard: draft.standard, status: 'For review', tone: 'blue', owner: user.name },
      ...list.map((i) => (i.item === name && i.status !== 'Superseded' ? { ...i, status: 'Superseded', tone: 'grey' as const } : i)),
    ])
    log('Filed item', `${name} ${draft.version}${earlier.length ? `, ${earlier.length} earlier marked superseded` : ''}`)
    toast(earlier.length ? `Filed. Earlier version marked superseded and kept readable.` : 'Filed for review.')
    setDraft({ item: '', type: 'Document', version: '', standard: 'GTD' })
    setFileOpen(false)
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'GDOC', to: '/gdoc' }, { label: 'Register' }]} title="Documents and artifacts, GDOC">
        <button className="btn btn-primary" onClick={() => setFileOpen(true)}>File item</button>
      </PageHeader>
      <div className="chips" role="group" aria-label="Filter" style={{ marginBottom: 18 }}>
        {(Object.keys(match) as Filter[]).map((f) => (
          <button key={f} className={`badge chip badge-${filter === f ? 'blue' : 'grey'}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f} {items.filter(match[f]).length}</button>
        ))}
      </div>

      <Card title="Register">
        <DataTable<GdocItem>
          caption="GDOC register"
          rows={rows}
          rowKey={(i) => i.id}
          columns={[
            { key: 'i', header: 'Item', primary: true, render: (i) => i.item },
            { key: 't', header: 'Type', render: (i) => i.type },
            { key: 'v', header: 'Version', render: (i) => i.version },
            { key: 's', header: 'Standard', render: (i) => i.standard },
            { key: 'st', header: 'Status', render: (i) => <Badge tone={i.tone}>{i.status}</Badge> },
            { key: 'o', header: 'Owner', render: (i) => i.owner },
          ]}
        />
      </Card>

      <div className="grid g-2">
        <AiPanel title="AI on this register">
          <p>Two items past review date.</p>
          <p>PRD V2.3 links to the superseded BRD V2.2: suggest update before approval.</p>
          <p className="mt">AI files and links. People approve.</p>
        </AiPanel>
        <Card title="Filing rules">
          <ul className="list-plain">
            <li className="list-row">Number and name by GIDCV2</li>
            <li className="list-row">Format GTD or GEDCV2</li>
            <li className="list-row">Superseded marked, never deleted</li>
            <li className="list-row">Clients get signed PDF only</li>
          </ul>
        </Card>
      </div>

      <Modal open={fileOpen} title="File item" onClose={() => setFileOpen(false)}>
        <form className="stack" onSubmit={file}>
          <Field label="Item name" htmlFor="gd-item">
            <input id="gd-item" className="input" list="gd-names" value={draft.item} onChange={(e) => setDraft({ ...draft, item: e.target.value })} autoFocus />
            <datalist id="gd-names">{[...new Set(items.map((i) => i.item))].map((n) => <option key={n} value={n} />)}</datalist>
          </Field>
          <Field label="Type" htmlFor="gd-type">
            <select id="gd-type" className="input" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as GdocItem['type'] })}>
              <option>Document</option><option>Artifact</option>
            </select>
          </Field>
          <Field label="Version" htmlFor="gd-ver"><input id="gd-ver" className="input" placeholder="V2.4" value={draft.version} onChange={(e) => setDraft({ ...draft, version: e.target.value })} /></Field>
          <Field label="Standard" htmlFor="gd-std">
            <select id="gd-std" className="input" value={draft.standard} onChange={(e) => setDraft({ ...draft, standard: e.target.value })}>
              <option>GTD</option><option>GIDCV2</option><option>GEDCV2</option><option>GX1X</option><option>QX1</option>
            </select>
          </Field>
          <p className="muted small">Filing a new version of an existing item marks the earlier one superseded. It stays readable.</p>
          <button type="submit" className="btn btn-primary" disabled={!draft.item.trim() || !draft.version.trim()}>File</button>
        </form>
      </Modal>
    </>
  )
}
