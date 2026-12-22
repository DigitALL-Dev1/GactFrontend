import { useEffect, useRef, useState } from 'react'
import { AiPanel, Badge, Card, Field, Modal, PageHeader, Toggle } from '../components/ui'
import { pingMessages, pingRooms, type PingMessage } from '../data/mock25'
import { useStore } from '../state/store'

const TEAM = ['Bernard George', 'Janet James', 'Zain Israr']

/** S31 GCOM Ping (FR-MSG-02 to 04): project rooms, acknowledgement, voice notes, AI room assistant, room record. */
export default function Ping() {
  const { user, addTask, addDecision, log, toast } = useStore()
  const [rooms, setRooms] = useState(pingRooms)
  const [roomId, setRoomId] = useState('gact')
  const [messages, setMessages] = useState<Record<string, PingMessage[]>>(pingMessages)
  const [text, setText] = useState('')
  const [taskMade, setTaskMade] = useState(false)
  const [decisionSent, setDecisionSent] = useState(false)
  const [legalHold, setLegalHold] = useState(false)
  const [newRoom, setNewRoom] = useState(false)
  const [roomName, setRoomName] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const room = rooms.find((r) => r.id === roomId)!
  const msgs = messages[roomId] ?? []
  const instruction = msgs.find((m) => m.kind === 'instruction')
  const notAcked = instruction ? TEAM.filter((p) => !instruction.ack?.includes(p)) : []

  useEffect(() => { listRef.current?.scrollTo(0, listRef.current.scrollHeight) }, [msgs.length, roomId])

  function makeTask() {
    addTask({ title: 'Freeze Ping scope', assignee: 'ZI', due: 'Today 12:00', column: 'To do', tag: 'From Ping', tagTone: 'violet' })
    setTaskMade(true)
    log('Made task from message', 'Freeze Ping scope, GACT 2.0 room')
    toast('Task created, linked to the message.')
  }

  function acknowledge() {
    if (!instruction) return
    setMessages((all) => ({ ...all, [roomId]: all[roomId].map((m) => (m.id === instruction.id ? { ...m, ack: [...(m.ack ?? []), user.name] } : m)) }))
    log('Acknowledged instruction', instruction.text)
  }

  function remove(id: string) {
    if (legalHold) { toast('Legal hold is on: nothing in this room can be deleted.', 'red'); return }
    setMessages((all) => ({ ...all, [roomId]: all[roomId].filter((m) => m.id !== id) }))
    log('Deleted message', `${room.name} room`)
  }

  function send(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    const msg: PingMessage = { id: `m${Date.now()}`, who: user.name, when: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), text: text.trim(), mine: true }
    setMessages((all) => ({ ...all, [roomId]: [...(all[roomId] ?? []), msg] }))
    setText('')
  }

  const groups = [...new Set(rooms.map((r) => r.group))]

  return (
    <>
      <PageHeader crumbs={[{ label: 'GCOM', to: '/gcom/meetings' }, { label: 'Ping' }]} title="Ping, GCOM">
        <Badge tone="green">Matrix server on VPS2, live</Badge>
        <Badge tone="blue">Business room: retained</Badge>
        <button className="btn btn-primary" onClick={() => setNewRoom(true)}>New room</button>
      </PageHeader>

      <div className="grid g-ping">
        <Card title="Rooms">
          <nav className="room-list" aria-label="Rooms">
            {groups.map((g) => (
              <div key={g}>
                <div className="room-group">{g}</div>
                {rooms.filter((r) => r.group === g).map((r) => (
                  <button key={r.id} className={r.id === roomId ? 'on' : ''} aria-current={r.id === roomId} onClick={() => { setRoomId(r.id); setRooms((rs) => rs.map((x) => (x.id === r.id ? { ...x, unread: 0 } : x))) }}>
                    <span>{r.name}</span>{r.unread > 0 && r.id !== roomId && <span className="count">{r.unread}</span>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </Card>

        <Card title={room.group === 'Projects' ? `${room.name} project room` : room.name}>
          <p className="muted" style={{ marginTop: -8, marginBottom: 14 }}>
            {room.members} members{room.guests ? `, ${room.guests} guest` : ''}.{room.trace ? ` Linked to ${room.name}, trace ${room.trace}.` : ''}
          </p>
          <div ref={listRef} style={{ maxHeight: 460, overflowY: 'auto' }}>
            {msgs.length === 0 && <p className="empty">No messages yet.</p>}
            {msgs.map((m) => (
              <div key={m.id} className={`msg ${m.mine ? 'mine' : ''} ${m.kind === 'system' ? 'system' : ''}`}>
                {m.kind !== 'system' && <div className="msg-head"><span>{m.who}</span><span className="muted">{m.when}</span></div>}
                {m.kind === 'voice' && <p className="small muted">Voice note 0:42, transcribed <Badge tone="grey">Voice note</Badge></p>}
                <p>{m.text}</p>
                {m.kind === 'instruction' && (
                  <div className="row mt" style={{ gap: 8 }}>
                    <Badge tone={notAcked.length ? 'amber' : 'green'}>Acknowledged {m.ack?.length ?? 0} of {TEAM.length}</Badge>
                    {notAcked.length > 0 && <span className="muted small">Waiting for {notAcked.join(', ')}</span>}
                    {notAcked.includes(user.name) && <button className="btn btn-secondary btn-sm" onClick={acknowledge}>Acknowledge</button>}
                  </div>
                )}
                {m.kind !== 'system' && <button className="btn btn-ghost btn-sm" style={{ paddingLeft: 0, minHeight: 28 }} onClick={() => remove(m.id)}>Delete</button>}
              </div>
            ))}
            {instruction && !taskMade && (
              <AiPanel title="AI: this reads as an instruction. Make it a task?" confirmLabel="Make task" onConfirm={makeTask}><p>Task: freeze Ping scope, Zain Israr, due today 12:00.</p></AiPanel>
            )}
          </div>
          <form className="row mt" onSubmit={send}>
            <label htmlFor="ping-msg" className="sr-only">Message</label>
            <input id="ping-msg" className="input grow" style={{ flex: 1 }} placeholder={`Message ${room.name}`} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Send</button>
          </form>
        </Card>

        <Card title="Room assistant">
          <AiPanel title="Today in this room">
            {roomId === 'gact'
              ? <p>Foundation passed at 09:15. Ping scope freeze due 12:00. {notAcked.length ? `${notAcked.length} member has not acknowledged.` : 'Everyone has acknowledged.'}</p>
              : <p>{msgs.length} messages today. No actions found.</p>}
          </AiPanel>
          {roomId === 'gact' && (
            <>
              <h3 className="mt" style={{ fontSize: 17, marginBottom: 10 }}>Proposed from chat</h3>
              <div className="select-card"><h3>Task: freeze Ping scope</h3><p>Zain Israr, due today 12:00</p>{taskMade && <Badge tone="green">Created</Badge>}</div>
              <div className="select-card"><h3>Decision: Ping on VPS2</h3><p>For the decision register</p>{decisionSent && <Badge tone="blue">Sent for review</Badge>}</div>
              <div className="stack">
                <button className="btn btn-primary" disabled={taskMade} onClick={makeTask}>Create task</button>
                <button className="btn btn-secondary" disabled={decisionSent} onClick={() => { setDecisionSent(true); addDecision({ decision: 'Ping runs on VPS2 for build and test', options: 'VPS1, VPS2', review: 'Beta', by: 'Proposed, awaiting review' }); log('Sent decision for review', 'Ping on VPS2') }}>Send decision for review</button>
              </div>
            </>
          )}
          <h3 className="mt" style={{ fontSize: 17, marginBottom: 6 }}>Room record</h3>
          <ul className="list-plain small">
            <li className="list-row"><span>Retention</span><span>GIDCV2 period</span></li>
            <li className="list-row" style={{ display: 'block' }}><Toggle label="Legal hold" checked={legalHold} onChange={(v) => { setLegalHold(v); log(v ? 'Legal hold on' : 'Legal hold off', room.name) }} /></li>
            <li className="list-row"><span>Federation</span><span>Off</span></li>
            <li className="list-row"><span>Push</span><span>Content-free</span></li>
          </ul>
          <p className="muted small mt">A person confirms every AI action.</p>
        </Card>
      </div>

      <Modal open={newRoom} title="New room" onClose={() => setNewRoom(false)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!roomName.trim()) return
          const id = `r${Date.now()}`
          setRooms((rs) => [...rs, { id, name: roomName.trim(), group: 'Teams', unread: 0, members: 1, guests: 0, trace: '' }])
          setRoomId(id)
          log('Created room', roomName.trim())
          setRoomName('')
          setNewRoom(false)
        }}>
          <Field label="Room name" htmlFor="room-name"><input id="room-name" className="input" value={roomName} onChange={(e) => setRoomName(e.target.value)} autoFocus /></Field>
          <p className="muted small">Project rooms are created automatically when a project passes G0.</p>
          <button type="submit" className="btn btn-primary" disabled={!roomName.trim()}>Create room</button>
        </form>
      </Modal>
    </>
  )
}
