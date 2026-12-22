import { useState } from 'react'
import { Badge, Card, DataTable, Field, GCOM_TABS, Modal, PageHeader, SubNav } from '../components/ui'
import { meetings as seed, type Meeting } from '../data/mock25'
import { useStore } from '../state/store'

type Tab = 'Agenda' | 'Notes' | 'Minutes' | 'Actions'
const sentTo = { Action: ['Task board', 'blue'], Decision: ['Decision register', 'green'], Issue: ['Issue register', 'amber'] } as const

/** S26 Meetings, GCOM (FR-GCM-02 to 05): Meet from GACT, recorded, minutes to tasks after chair approval. */
export default function Meetings() {
  const { addTask, addDecision, log, toast, user, can } = useStore()
  const [list, setList] = useState(seed)
  const [selectedId, setSelectedId] = useState('m3')
  const [tab, setTab] = useState<Tab>('Minutes')
  const [newOpen, setNewOpen] = useState(false)
  const [draft, setDraft] = useState({ title: '', when: '', agenda: '' })
  const m = list.find((x) => x.id === selectedId)!

  const update = (patch: Partial<Meeting>) => setList((l) => l.map((x) => (x.id === m.id ? { ...x, ...patch } : x)))

  function approveMinutes() {
    update({ minutesApproved: true })
    const initials = (name: string) => name.split(' ').map((w) => w[0]).join('')
    m.items.forEach((it) => {
      if (it.type === 'Action') addTask({ title: it.item, assignee: initials(it.owner), due: it.due, column: 'To do', tag: 'From minutes', tagTone: 'blue' })
      if (it.type === 'Decision') addDecision({ decision: it.item, options: 'From meeting', review: 'Next stand-up', by: it.owner })
    })
    log('Approved minutes', `${m.title}, ${m.when}`)
    toast(`Minutes approved. ${m.items.filter((i) => i.type === 'Action').length} tasks created on the board.`)
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'GCOM', to: '/gcom/meetings' }, { label: 'Meetings' }]} title="Meetings, GCOM">
        <button className="btn btn-primary" onClick={() => setNewOpen(true)}>New meeting</button>
      </PageHeader>
      <SubNav items={GCOM_TABS} />

      <div className="grid g-wide-right">
        <Card title="This week">
          {list.map((x) => (
            <button key={x.id} className={`select-card ${x.id === selectedId ? 'on' : ''}`} onClick={() => { setSelectedId(x.id); setTab(x.past ? 'Minutes' : 'Agenda') }}>
              <h3>{x.title}</h3>
              <p>{x.when}</p>
              {!x.past && !x.agenda.length && <Badge tone="amber">No agenda</Badge>}
            </button>
          ))}
        </Card>

        <div className="stack">
          <Card title={`${m.title}, ${m.when.split(',')[0]}`}>
            <div className="chips" role="tablist" style={{ marginBottom: 14 }}>
              {(['Agenda', 'Notes', 'Minutes', 'Actions'] as Tab[]).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} className={`badge chip badge-${tab === t ? 'blue' : 'grey'}`} onClick={() => setTab(t)}>
                  {t}{t === 'Actions' ? ` ${m.items.length}` : ''}
                </button>
              ))}
              {m.recorded && <Badge tone="green">Recorded</Badge>}
              {m.transcribed && <Badge tone="green">Transcribed</Badge>}
            </div>
            <p className="muted" style={{ marginBottom: 12 }}>Attendees: {m.attendees.join(', ')}</p>

            {tab === 'Agenda' && (m.agenda.length ? <ol>{m.agenda.map((a) => <li key={a}>{a}</li>)}</ol> : (
              <div className="stack">
                <p className="disabled-reason">No agenda yet.</p>
                <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { update({ agenda: ['Foundation evidence', 'Open issues', 'Decision: pass G4'] }); log('Added agenda', m.title) }}>Add standard checkpoint agenda</button>
              </div>
            ))}
            {tab === 'Notes' && <p className="muted">{m.past ? 'Shared notes in Google Docs, linked to this meeting.' : 'Shared notes open when the meeting starts.'}</p>}
            {tab === 'Minutes' && (m.minutes.length ? <ol className="list-plain">{m.minutes.map((x, i) => <li key={x} className="list-row">{i + 1} {x}</li>)}</ol> : <p className="muted">Minutes are drafted from the transcript after the meeting.</p>)}
            {tab === 'Actions' && <p className="muted">{m.items.length} items, listed below.</p>}

            <div className="row between mt">
              {m.past ? (
                m.minutesApproved
                  ? <Badge tone="green">Minutes approved by Bernard George</Badge>
                  : <button className="btn btn-secondary" disabled={!can('approve')} onClick={approveMinutes}>Approve minutes as chair</button>
              ) : <span className={m.agenda.length ? 'muted small' : 'disabled-reason'}>{m.agenda.length ? 'Calendar synced with every attendee.' : 'Start is disabled until the meeting has an agenda.'}</span>}
              {m.past
                ? <button className="btn btn-primary" onClick={() => toast('Recording opens in Google Drive. Not connected in this prototype.', 'blue')}>Open recording</button>
                : <button className="btn btn-primary" disabled={!m.agenda.length} onClick={() => { log('Started Google Meet', m.title); toast('Google Meet started with recording and transcription on.') }}>Start in Google Meet</button>}
            </div>
          </Card>

          {m.items.length > 0 && (
            <Card title="Actions and decisions from this meeting">
              <DataTable
                caption="Actions and decisions"
                rows={m.items}
                rowKey={(i) => i.item}
                columns={[
                  { key: 'i', header: 'Item', primary: true, render: (i) => i.item },
                  { key: 't', header: 'Type', render: (i) => i.type },
                  { key: 'o', header: 'Owner', render: (i) => i.owner },
                  { key: 'd', header: 'Due', render: (i) => i.due },
                  { key: 's', header: 'Sent to', render: (i) => m.minutesApproved ? <Badge tone={sentTo[i.type][1]}>{sentTo[i.type][0]}</Badge> : <span className="muted small">After approval</span> },
                ]}
              />
            </Card>
          )}
        </div>
      </div>

      <Modal open={newOpen} title="New meeting" onClose={() => setNewOpen(false)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!draft.title.trim()) return
          const meeting: Meeting = {
            id: `m${Date.now()}`, title: draft.title.trim(), when: draft.when || 'Fri 18 Dec, 09:00',
            agenda: draft.agenda.split('\n').map((s) => s.trim()).filter(Boolean), attendees: [user.name],
            minutes: [], recorded: false, transcribed: false, minutesApproved: false, past: false, items: [],
          }
          setList((l) => [meeting, ...l])
          setSelectedId(meeting.id)
          setTab('Agenda')
          log('Created meeting', meeting.title)
          setDraft({ title: '', when: '', agenda: '' })
          setNewOpen(false)
        }}>
          <Field label="Title" htmlFor="mt-title"><input id="mt-title" className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoFocus /></Field>
          <Field label="When" htmlFor="mt-when"><input id="mt-when" className="input" placeholder="Fri 18 Dec, 09:00" value={draft.when} onChange={(e) => setDraft({ ...draft, when: e.target.value })} /></Field>
          <Field label="Agenda, one item per line" htmlFor="mt-agenda"><textarea id="mt-agenda" className="input" rows={4} value={draft.agenda} onChange={(e) => setDraft({ ...draft, agenda: e.target.value })} /></Field>
          <p className="muted small">A meeting cannot start without an agenda.</p>
          <button type="submit" className="btn btn-primary" disabled={!draft.title.trim()}>Create and invite</button>
        </form>
      </Modal>
    </>
  )
}
