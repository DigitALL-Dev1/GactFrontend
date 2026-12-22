import { useState } from 'react'
import { Badge, Card, DataTable, Field, Modal, PageHeader } from '../components/ui'
import { accessTone, columns, comments as seedComments, people, sharedDocs, type Access, type Column } from '../data/mock'
import { useStore } from '../state/store'

/** S12 Team workspace: shared task board, presence, shared documents, comments (FR-COL-01). */
export default function Team() {
  const { tasks, moveTask, addTask, log, toast, can, user } = useStore()
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<Column | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [draft, setDraft] = useState({ title: '', assignee: 'BG', due: '', column: 'To do' as Column })
  const [docs, setDocs] = useState(sharedDocs)
  const [thread, setThread] = useState(seedComments)
  const [reply, setReply] = useState('')
  const editable = can('edit')

  function drop(col: Column) {
    if (dragId && editable) moveTask(dragId, col)
    setDragId(null)
    setOver(null)
  }

  function sendReply(e: React.FormEvent) {
    e.preventDefault()
    if (!reply.trim()) return
    setThread([...thread.filter((c) => !c.ai), { who: user.name, text: reply.trim() }, ...thread.filter((c) => c.ai)])
    const mentions = [...reply.matchAll(/@(\w+)/g)].map((m) => m[1])
    log('Commented', 'GACT 2.0 BRD V2.0')
    mentions.forEach((m) => toast(`${m} notified by GSignal.`, 'blue'))
    setReply('')
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Team workspace', to: '/team' }, { label: 'GACT 2.0' }]} title="Team workspace, GACT 2.0">
        <div className="presence" aria-label="4 people online">
          {people.slice(0, 4).map((p) => <span key={p.id} className="avatar" title={p.name}>{p.initials}</span>)}
        </div>
        <Badge tone="green">4 online</Badge>
        <button className="btn btn-primary" disabled={!can('createTask')} onClick={() => setNewOpen(true)}>New task</button>
      </PageHeader>

      <div className="board">
        {columns.map((col) => (
          <section
            key={col}
            className={`card board-col ${over === col ? 'drop' : ''}`}
            onDragOver={(e) => { if (editable) { e.preventDefault(); setOver(col) } }}
            onDragLeave={() => setOver(null)}
            onDrop={() => drop(col)}
            aria-label={col}
          >
            <h2>{col} <span className="muted small">{tasks.filter((t) => t.column === col).length}</span></h2>
            {tasks.filter((t) => t.column === col).map((t) => (
              <article
                key={t.id}
                className={`task ${dragId === t.id ? 'dragging' : ''}`}
                draggable={editable}
                onDragStart={() => setDragId(t.id)}
                onDragEnd={() => { setDragId(null); setOver(null) }}
              >
                <h3>{t.title}</h3>
                <span className="muted">Assigned {t.assignee}, due {t.due}</span>
                <div className="row" style={{ width: '100%', justifyContent: 'space-between' }}>
                  <Badge tone={t.tagTone}>{t.tag}</Badge>
                  {editable && (
                    <select aria-label={`Move ${t.title}`} value={t.column} onChange={(e) => moveTask(t.id, e.target.value as Column)}>
                      {columns.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  )}
                </div>
              </article>
            ))}
          </section>
        ))}
      </div>
      <p className="muted small" style={{ marginTop: 8 }}>Drag a card or use its menu to move it. Moves reach other open tabs at once and are audited.</p>

      <div className="grid g-wide-left">
        <Card title="Shared documents">
          <DataTable
            caption="Shared documents"
            rows={docs}
            rowKey={(d) => d.doc}
            columns={[
              { key: 'doc', header: 'Document', primary: true, render: (d) => d.doc },
              { key: 'with', header: 'Shared with', render: (d) => d.with },
              {
                key: 'access', header: 'Access', render: (d) => editable && d.access !== 'Private' ? (
                  <select
                    className={`badge badge-${accessTone[d.access]}`}
                    style={{ border: 0, cursor: 'pointer' }}
                    value={d.access}
                    aria-label={`Access for ${d.doc}`}
                    onChange={(e) => {
                      const access = e.target.value as Access
                      setDocs(docs.map((x) => (x.doc === d.doc ? { ...x, access } : x)))
                      log('Changed sharing', `${d.doc} to ${access}`)
                    }}
                  >
                    <option>View</option><option>Comment</option><option>Edit</option>
                  </select>
                ) : <Badge tone={accessTone[d.access]}>{d.access}</Badge>,
              },
            ]}
          />
        </Card>
        <Card title="Comments on BRD V2.0">
          {thread.map((c, i) => (
            <div key={i} className={`comment ${c.ai ? 'ai' : ''}`}>
              <strong>{c.who}</strong>
              <p>{c.text}</p>
            </div>
          ))}
          <form onSubmit={sendReply} className="mt">
            <label htmlFor="reply" className="sr-only">Reply</label>
            <input id="reply" className="input" placeholder="Reply, use @ to mention" value={reply} disabled={!can('createTask')} onChange={(e) => setReply(e.target.value)} />
          </form>
        </Card>
      </div>

      <Modal open={newOpen} title="New task" onClose={() => setNewOpen(false)}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (!draft.title.trim()) return
            addTask({ title: draft.title.trim(), assignee: draft.assignee, due: draft.due || 'No date', column: draft.column, tag: 'New', tagTone: 'blue' })
            toast(`Task created and assigned to ${draft.assignee}.`)
            setDraft({ title: '', assignee: 'BG', due: '', column: 'To do' })
            setNewOpen(false)
          }}
        >
          <Field label="Title" htmlFor="task-title">
            <input id="task-title" className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required autoFocus />
          </Field>
          <Field label="Assign to" htmlFor="task-assignee">
            <select id="task-assignee" className="input" value={draft.assignee} onChange={(e) => setDraft({ ...draft, assignee: e.target.value })}>
              {people.slice(0, 4).map((p) => <option key={p.id} value={p.initials}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Due" htmlFor="task-due">
            <input id="task-due" className="input" placeholder="18 Dec" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
          </Field>
          <Field label="Column" htmlFor="task-col">
            <select id="task-col" className="input" value={draft.column} onChange={(e) => setDraft({ ...draft, column: e.target.value as Column })}>
              {columns.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <button type="submit" className="btn btn-primary" disabled={!draft.title.trim()}>Create task</button>
        </form>
      </Modal>
    </>
  )
}
