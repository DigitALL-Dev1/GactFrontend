import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Card, DEV_TABS, Modal, PageHeader, Stat, SubNav } from '../components/ui'
import { livePackets, type LivePacket } from '../data/mock25'
import { useStore } from '../state/store'

type TestState = 'Pass' | 'Running' | 'Queued'

/** S29 Live build (FR-DEV-02): code as agents write it, tests as they run, pause, stop and open PR. Read only. */
export default function LiveBuild() {
  const { log, toast, can } = useStore()
  const [packets, setPackets] = useState(livePackets)
  const [selectedId, setSelectedId] = useState('P-0221')
  const [written, setWritten] = useState<Record<string, number>>({ 'P-0221': 9 })
  const [paused, setPaused] = useState<Record<string, boolean>>({})
  const [stopped, setStopped] = useState<Record<string, boolean>>({})
  const [confirmStop, setConfirmStop] = useState(false)
  const [verified, setVerified] = useState(27)
  const codeRef = useRef<HTMLPreElement>(null)
  const pkt = packets.find((p) => p.id === selectedId)!
  const lines = written[pkt.id] ?? Math.ceil(pkt.code.length * (pkt.progress / 100))
  const halted = paused[pkt.id] || stopped[pkt.id]
  const done = lines >= pkt.code.length

  // A new line arrives every 1.5 seconds (target: within 3 seconds of being written).
  useEffect(() => {
    if (halted || done) return
    const t = setTimeout(() => {
      setWritten((w) => ({ ...w, [pkt.id]: lines + 1 }))
      setPackets((ps) => ps.map((p) => (p.id === pkt.id ? { ...p, progress: Math.min(100, Math.round(((lines + 1) / p.code.length) * 100)) } : p)))
      if (lines + 1 >= pkt.code.length) { setVerified((v) => v + 1); setPackets((ps) => ps.map((p) => (p.id === pkt.id ? { ...p, state: 'Tests passing', tone: 'green' } : p))) }
    }, 1500)
    return () => clearTimeout(t)
  }, [pkt.id, pkt.code.length, lines, halted, done])

  useEffect(() => { codeRef.current?.scrollTo(0, codeRef.current.scrollHeight) }, [lines, selectedId])

  const testState = (i: number): TestState => {
    const share = lines / pkt.code.length
    const t = (i + 1) / (pkt.tests.length + 1)
    return share > t + 0.15 || done ? 'Pass' : share > t - 0.1 ? 'Running' : 'Queued'
  }
  const tone = (s: TestState) => (s === 'Pass' ? 'green' : s === 'Running' ? 'blue' : 'grey')

  function stop() {
    setStopped((s) => ({ ...s, [pkt.id]: true }))
    setPackets((ps) => ps.map((p) => (p.id === pkt.id ? { ...p, state: 'Stopped', tone: 'red' } : p)))
    log('Stopped packet', pkt.id)
    toast(`${pkt.id} stopped. Agent halted.`, 'red')
    setConfirmStop(false)
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Development', to: '/dev' }, { label: 'Live build' }]} title="Live build, GACT 2.0">
        <Badge tone="red">Live</Badge>
        <Badge tone="grey">Updated every 2 seconds</Badge>
      </PageHeader>
      <SubNav items={DEV_TABS} />

      <div className="grid g-4 keep-2">
        <Stat label="Packets in progress" value={`${packets.filter((p) => !stopped[p.id]).length - 1} of 6 slots`} badge="Queue 41" tone="blue" />
        <Stat label="Verified today" value={verified} badge="Plan 30" tone="green" />
        <Stat label="Tokens per minute" value={halted ? '0' : '18.4 k'} badge={can('seeCosts') ? 'USD 0.11 a minute' : 'Live'} tone="grey" />
        <Stat label="Forecast G5" value="Day 4, 16:00" badge="On plan" tone="green" />
      </div>

      <div className="grid g-wide-right">
        <Card title="Packets running">
          {packets.map((p: LivePacket) => (
            <button key={p.id} className={`packet-card ${p.id === selectedId ? 'on' : ''}`} onClick={() => setSelectedId(p.id)} aria-pressed={p.id === selectedId}>
              <h3>{p.id} {p.title}</h3>
              <span className="muted">{p.engine}</span>
              <div className={`bar-thin ${p.tone === 'amber' ? 'amber' : ''}`}><span style={{ width: `${p.progress}%` }} /></div>
              <Badge tone={paused[p.id] ? 'amber' : p.tone}>{paused[p.id] ? 'Paused' : p.state}</Badge>
            </button>
          ))}
        </Card>

        <div className="stack">
          <Card title={`${pkt.id} live: ${pkt.file}`}>
            <pre ref={codeRef} className="code-view" aria-live="off" aria-label={`Code being written for ${pkt.id}`}>
              {pkt.code.slice(0, lines).map((l, i) => <div key={i} className={l ? 'add' : ''}>{l}</div>)}
              {!halted && !done && <span className="cursor" />}
            </pre>
            <p className="muted small" style={{ marginTop: 8 }}>
              Lines added {lines}, packet {pkt.progress} per cent. Read only: people watch; agents write.
            </p>
          </Card>
          <div className="grid g-wide-left">
            <Card title="Tests, live">
              <ul className="list-plain">
                {pkt.tests.map((t, i) => (
                  <li key={t} className="list-row"><code>{t}</code><Badge tone={tone(testState(i))}>{testState(i)}</Badge></li>
                ))}
              </ul>
            </Card>
            <Card title="Controls">
              <div className="stack">
                <button className="btn btn-secondary" disabled={stopped[pkt.id] || done} onClick={() => {
                  const next = !paused[pkt.id]
                  setPaused((s) => ({ ...s, [pkt.id]: next }))
                  log(next ? 'Paused agent' : 'Resumed agent', pkt.id)
                }}>{paused[pkt.id] ? 'Resume agent' : 'Pause agent'}</button>
                <button className="btn btn-secondary" disabled={stopped[pkt.id] || done} onClick={() => setConfirmStop(true)}>Stop packet</button>
                <Link to="/dev" className="btn btn-primary" onClick={() => log('Opened pull request', pkt.id)}>Open pull request</Link>
              </div>
            </Card>
          </div>
        </div>
      </div>

      <Modal open={confirmStop} title={`Stop ${pkt.id}?`} onClose={() => setConfirmStop(false)}>
        <div className="stack">
          <p>The agent halts within 10 seconds. Work so far stays on its branch.</p>
          <div className="btn-row">
            <button className="btn btn-danger" onClick={stop}>Stop packet</button>
            <button className="btn btn-secondary" onClick={() => setConfirmStop(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </>
  )
}
