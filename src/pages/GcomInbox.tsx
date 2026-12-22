import { useState } from 'react'
import { AiPanel, Badge, Card, Field, Modal, PageHeader } from '../components/ui'
import { emails as seed, type Email } from '../data/mock25'
import { useStore } from '../state/store'

const BOXES = ['Inbox', 'Drafts', 'Sent', 'GACT 2.0', "H'FORCE", 'Ples SMS', 'Not linked'] as const
type Box = (typeof BOXES)[number]

const initials = (name: string) => name.split(' ').map((w) => w[0]).join('')

/** S30 GCOM Inbox (FR-GCM-06, 07): IMAP mail by project, AI summary, action pointers, drafted reply; a person presses Send. */
export default function GcomInbox() {
  const { addTask, log, toast } = useStore()
  const [mail, setMail] = useState(seed)
  const [box, setBox] = useState<Box>('Inbox')
  const [selectedId, setSelectedId] = useState('e1')
  const [created, setCreated] = useState<Record<string, boolean>>({})
  const [replies, setReplies] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState(false)
  const [compose, setCompose] = useState(false)
  const [draft, setDraft] = useState({ to: '', subject: '', body: '' })

  const inBox = (e: Email) => {
    if (box === 'Inbox' || box === 'Sent' || box === 'Drafts') return e.box === box
    if (box === 'Not linked') return e.project === null && e.box === 'Inbox'
    return e.project === box
  }
  const count = (b: Box) => mail.filter((e) => (b === 'Inbox' || b === 'Sent' || b === 'Drafts' ? e.box === b : b === 'Not linked' ? e.project === null : e.project === b)).length
  const visible = mail.filter(inBox)
  const e = mail.find((x) => x.id === selectedId) ?? visible[0]
  const reply = e ? replies[e.id] ?? e.draft : ''

  function createTasks() {
    e.actions.forEach((a) => addTask({ title: a.text, assignee: initials(a.owner), due: 'This week', column: 'To do', tag: 'From email', tagTone: 'blue' }))
    setCreated({ ...created, [e.id]: true })
    log('Created tasks from email', `${e.subject}, ${e.actions.length} tasks`)
    toast(`${e.actions.length} tasks added to the board, linked to the email.`)
  }

  function send() {
    setMail((m) => [...m, { ...e, id: `${e.id}-r${Date.now()}`, from: 'You', subject: `Re: ${e.subject}`, box: 'Sent', when: 'Just now', actions: [], summary: reply }])
    log('Sent email over SMTP', `Re: ${e.subject}`)
    toast(`Reply sent to ${e.from}.`)
    setEditing(false)
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'GCOM', to: '/gcom/meetings' }, { label: 'Inbox' }]} title="Inbox, GCOM">
        <Badge tone="green">IMAP connected, live</Badge>
        <Badge tone="green">SMTP ready</Badge>
        <button className="btn btn-primary" onClick={() => setCompose(true)}>New email</button>
      </PageHeader>

      <div className="grid g-3pane">
        <Card title="Mailboxes">
          <nav className="mailbox" aria-label="Mailboxes">
            {BOXES.map((b) => (
              <button key={b} className={box === b ? 'on' : ''} onClick={() => setBox(b)} aria-current={box === b}>
                <span>{b}</span><span className="muted">{count(b) || ''}</span>
              </button>
            ))}
          </nav>
        </Card>

        <Card title={box}>
          {visible.length === 0 && <p className="empty">Nothing here.</p>}
          {visible.map((m) => (
            <button key={m.id} className={`select-card ${m.id === e?.id ? 'on' : ''}`} onClick={() => { setSelectedId(m.id); setEditing(false) }}>
              <h3>{m.from}</h3>
              <p>{m.subject}</p>
              {m.project ? <Badge tone={m.project === 'GACT 2.0' ? 'blue' : 'grey'}>{m.project}</Badge> : <Badge tone="amber">Not linked</Badge>}
            </button>
          ))}
        </Card>

        {e && (
          <Card title={e.subject}>
            <p className="muted" style={{ marginTop: -8, marginBottom: 14 }}>From {e.from}, {e.when}. Project: {e.project ?? 'not linked'}</p>
            {!e.project && e.proposed && (
              <AiPanel title="Proposed project" confirmLabel={`Link to ${e.proposed}`} onConfirm={() => {
                setMail((m) => m.map((x) => (x.id === e.id ? { ...x, project: e.proposed! } : x)))
                log('Linked email to project', `${e.subject} to ${e.proposed}`)
              }}>
                <p>This thread looks like it belongs to {e.proposed}.</p>
              </AiPanel>
            )}
            {e.box === 'Inbox' && (
              <>
                <AiPanel title="AI summary" className="mt"><p>{e.summary}</p></AiPanel>
                {e.actions.length > 0 && (
                  <>
                    <h3 className="card-title mt" style={{ fontSize: 17, marginBottom: 10 }}>Action pointers found</h3>
                    {e.actions.map((a) => <div key={a.text} className="pointer"><span>{a.text}</span><span className="muted">{a.owner}</span></div>)}
                    {created[e.id]
                      ? <Badge tone="green">{e.actions.length} tasks on the board</Badge>
                      : <button className="btn btn-primary" onClick={createTasks}>Create {e.actions.length} task{e.actions.length > 1 ? 's' : ''}</button>}
                  </>
                )}
                <h3 className="mt" style={{ fontSize: 17, color: 'var(--violet)', marginBottom: 10 }}>Draft reply, AI</h3>
                <textarea
                  className="input"
                  rows={8}
                  value={reply}
                  readOnly={!editing}
                  aria-label="Draft reply"
                  style={!editing ? { borderColor: 'var(--violet-border)' } : undefined}
                  onChange={(ev) => setReplies({ ...replies, [e.id]: ev.target.value })}
                />
                <div className="btn-row mt">
                  <button className="btn btn-primary" onClick={send}>Send</button>
                  <button className="btn btn-secondary" onClick={() => setEditing(!editing)}>{editing ? 'Done editing' : 'Edit'}</button>
                  <span className="muted small">A person presses Send</span>
                </div>
              </>
            )}
            {e.box === 'Sent' && <p style={{ whiteSpace: 'pre-wrap' }}>{e.summary}</p>}
          </Card>
        )}
      </div>

      <Modal open={compose} title="New email" onClose={() => setCompose(false)}>
        <form className="stack" onSubmit={(ev) => {
          ev.preventDefault()
          if (!draft.to.trim() || !draft.subject.trim()) return
          setMail((m) => [...m, { id: `s${Date.now()}`, from: 'You', subject: draft.subject, project: null, when: 'Just now', box: 'Sent', summary: draft.body, actions: [], draft: '' }])
          log('Sent email over SMTP', draft.subject)
          toast(`Email sent to ${draft.to}.`)
          setDraft({ to: '', subject: '', body: '' })
          setCompose(false)
        }}>
          <Field label="To" htmlFor="em-to"><input id="em-to" className="input" value={draft.to} onChange={(ev) => setDraft({ ...draft, to: ev.target.value })} autoFocus /></Field>
          <Field label="Subject" htmlFor="em-sub"><input id="em-sub" className="input" value={draft.subject} onChange={(ev) => setDraft({ ...draft, subject: ev.target.value })} /></Field>
          <Field label="Message" htmlFor="em-body"><textarea id="em-body" className="input" rows={6} value={draft.body} onChange={(ev) => setDraft({ ...draft, body: ev.target.value })} /></Field>
          <button type="submit" className="btn btn-primary" disabled={!draft.to.trim() || !draft.subject.trim()}>Send</button>
        </form>
      </Modal>
    </>
  )
}
