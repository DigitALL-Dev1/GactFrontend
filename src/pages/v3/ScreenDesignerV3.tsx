import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Modal, Page, Panel, type KeyFigure, type PageAction } from '../../components/ui'
import { SecondFactorModal } from '../../components/Decision'
import {
  DESIGN_APPROVER, DESIGN_SCREEN, LAYOUT_REGIONS, MENTIONABLE, PEOPLE_ON_SCREEN,
  appendDesignAudit, clock, interpret, loadRevisions, nextLabel, revisionTone, runChecks, saveRevisions, stamp,
  type DesignChange, type DesignNote, type MockLayout, type ScreenRevision,
} from '../../data/design'
import { useStore } from '../../state/store'
import '../../styles/design.css'

/* ------------------------------------------------------------------ Mock screen */

/** Draws a revision of S45 from GX1 atlas parts. Shared with S19 for compare. */
export function MockScreen({ layout: l, phone, diffs, label }: { layout: MockLayout; phone?: boolean; diffs?: (keyof MockLayout)[]; label?: string }) {
  if (phone) return <PhoneMock l={l} label={label} />
  const g = l.panelGap === 20 ? 8 : 3
  const right = l.kfRight ? 326 : 392
  const w = right - 30
  let y = 34
  const tiles: ReactNode[] = []
  if (l.kpiTiles) {
    const tw = (w - 3 * g) / 4
    for (let i = 0; i < 4; i++) {
      const tx = 30 + i * (tw + g)
      tiles.push(<g key={i}><rect x={tx} y={y} width={tw} height={20} rx={3} fill="#fff" stroke="#e1e6e3" /><rect x={tx + 6} y={y + 8} width={tw * 0.4} height={4} rx={1} fill="#56625d" /></g>)
    }
    y += 20 + g
  }
  const chartH = l.kpiTiles ? 86 : 100
  const chartW = l.chartFull || !l.tipsPanel ? w : (w - g) * 0.64
  const cx = 30
  const x1 = cx + 10, x2 = cx + chartW - 14
  const yA1 = y + chartH - 14, yA2 = y + 26
  const bottomY = y + chartH + g
  const labelPts = l.planLabel === 'all' ? [0.33, 0.66, 1] : l.planLabel === 'last' ? [1] : []
  return (
    <svg viewBox="0 0 400 250" className="mock" role="img" aria-label={label ?? 'Screen preview'}>
      <rect width="400" height="250" fill="#ffffff" />
      <rect width="400" height="16" fill="#f5f7f6" />
      <rect x="8" y="5" width="18" height="6" rx="2" fill="#22a94e" />
      <rect x="130" y="5" width="90" height="6" rx="3" fill="#e1e6e3" />
      <rect x="368" y="5" width="24" height="6" rx="2" fill="#22a94e" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <circle key={i} cx="13" cy={30 + i * 14} r="2.5" fill="#e1e6e3" />)}
      <rect x="30" y="22" width="72" height="7" rx="1" fill="#1c2321" />
      {tiles}
      <rect x={cx} y={y} width={chartW} height={chartH} rx="3" fill="#fff" stroke="#e1e6e3" />
      <line x1={x1} y1={yA1 - 4} x2={x2} y2={yA2 - 6} stroke="#8a948f" strokeWidth="1" strokeDasharray="3 2" />
      <polyline points={`${x1},${yA1} ${x1 + (x2 - x1) * 0.35},${yA1 - (yA1 - yA2) * 0.3} ${x1 + (x2 - x1) * 0.7},${yA1 - (yA1 - yA2) * 0.68} ${x2},${yA2}`} fill="none" stroke="#22a94e" strokeWidth="1.8" />
      {labelPts.map((t) => <text key={t} x={x1 + (x2 - x1) * t - 18} y={yA1 - 4 - (yA1 - yA2 + 2) * t - 4} fontSize="6" fill="#56625d">Plan {Math.round(40 + 30 * t)}%</text>)}
      {l.tipsPanel && !l.chartFull && (
        <g>
          <rect x={cx + chartW + g} y={y} width={w - chartW - g} height={chartH} rx="3" fill="#f4f1ff" stroke="#d8cdfd" />
          {[0, 1, 2].map((i) => <rect key={i} x={cx + chartW + g + 10} y={y + 18 + i * 18} width={(w - chartW - g) * 0.7} height="4" rx="2" fill="#c4b5fd" />)}
        </g>
      )}
      {l.kfRight && [0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x="334" y={34 + i * 28} width="58" height="24" rx="3" fill="#fff" stroke="#e1e6e3" />
          <rect x="334" y={34 + i * 28} width="2.5" height="24" fill={['#22a94e', '#1d4ed8', '#d97706', '#22a94e'][i]} />
          <rect x="340" y={44 + i * 28} width="26" height="4" rx="1" fill="#56625d" />
        </g>
      ))}
      <rect x={cx} y={bottomY} width={w} height={244 - bottomY} rx="3" fill="#fff" stroke="#e1e6e3" />
      {[0.3, 0.85, 0.95, 0.55, 0.2].map((f, i) => <rect key={i} x={cx + 16} y={bottomY + 12 + i * 11} width={(w - 40) * f} height="5" rx="1" fill="#22a94e" />)}
      {diffs?.map((k, i) => {
        const r = LAYOUT_REGIONS[k]
        return (
          <g key={k}>
            <rect className="v3-diff-box" x={r.x} y={r.y} width={r.w} height={r.h} rx="3" />
            <circle className="v3-diff-num" cx={r.x + r.w} cy={r.y} r="7" />
            <text x={r.x + r.w} y={r.y + 3} fontSize="8" fill="#fff" textAnchor="middle" fontWeight="700">{i + 1}</text>
          </g>
        )
      })}
    </svg>
  )
}

function PhoneMock({ l, label }: { l: MockLayout; label?: string }) {
  let y = 22
  const parts: ReactNode[] = []
  const g = l.panelGap === 20 ? 8 : 4
  parts.push(<rect key="t" x="10" y="8" width="70" height="6" rx="1" fill="#1c2321" />)
  if (l.kfRight || l.kpiTiles) {
    for (let i = 0; i < 2; i++) parts.push(<rect key={`k${i}`} x={10 + i * 72} y={y} width="68" height="22" rx="3" fill="#fff" stroke="#e1e6e3" />)
    y += 22 + g
  }
  parts.push(<rect key="c" x="10" y={y} width="140" height="80" rx="3" fill="#fff" stroke="#e1e6e3" />)
  parts.push(<polyline key="cl" points={`18,${y + 66} 60,${y + 50} 100,${y + 34} 140,${y + 14}`} fill="none" stroke="#22a94e" strokeWidth="2" />)
  if (l.planLabel !== 'none') parts.push(<text key="pl" x="104" y={y + 10} fontSize="7" fill="#56625d">Plan 70%</text>)
  y += 80 + g
  if (l.tipsPanel && !l.chartFull) {
    parts.push(<rect key="tp" x="10" y={y} width="140" height="40" rx="3" fill="#f4f1ff" stroke="#d8cdfd" />)
    y += 40 + g
  }
  parts.push(<rect key="b" x="10" y={y} width="140" height={Math.max(40, 290 - y)} rx="3" fill="#fff" stroke="#e1e6e3" />)
  return (
    <svg viewBox="0 0 160 300" role="img" aria-label={label ? `${label}, phone` : 'Phone preview'}>
      <rect width="160" height="300" fill="#ffffff" />
      {parts}
    </svg>
  )
}

/* ------------------------------------------------------------------ Voice (Web Speech API, hidden when missing) */

interface SpeechRec {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}
type SpeechCtor = new () => SpeechRec
export function speechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function MicButton({ onText, label }: { onText: (t: string) => void; label: string }) {
  const [live, setLive] = useState(false)
  const ref = useRef<SpeechRec | null>(null)
  const Ctor = speechCtor()
  if (!Ctor) return null
  function toggle() {
    if (live) { ref.current?.stop(); return }
    const r = new Ctor!()
    r.lang = 'en-GB'
    r.interimResults = false
    r.continuous = false
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(' '))
    r.onend = () => setLive(false)
    r.onerror = () => setLive(false)
    ref.current = r
    r.start()
    setLive(true)
  }
  return (
    <button type="button" className={`v3-mic ${live ? 'live' : ''}`} aria-label={live ? 'Stop listening' : label} aria-pressed={live} title={label} onClick={toggle}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-2.1A7 7 0 0 0 19 12z" /></svg>
    </button>
  )
}

/* ------------------------------------------------------------------ Helpers */

type Tool = 'none' | 'pin' | 'area' | 'arrow' | 'text' | 'voice'
type Draft = { kind: DesignNote['kind']; x: number; y: number; x2?: number; y2?: number; voice?: boolean }
const clamp = (v: number) => Math.max(0, Math.min(100, v))
const num = (r: ScreenRevision) => Number(r.label.slice(1)) || 0
const initials = (name: string) => name.startsWith('AI') ? 'AI' : name.split(' ').map((p) => p[0]).join('').slice(0, 2)
const personColor = (name: string) => PEOPLE_ON_SCREEN.find((p) => p.name === name)?.color ?? (name.startsWith('AI') ? '#6440f5' : '#56625d')

function mentionsIn(text: string): string[] {
  return MENTIONABLE.filter((n) => text.includes(`@${n}`) || new RegExp(`@${n.split(' ')[0]}\\b`).test(text))
}
function withMentions(text: string): ReactNode {
  return text.split(/(@[A-Z][a-z]+(?: [A-Z][a-z]+)?)/).map((part, i) => part.startsWith('@') ? <span key={i} className="v3-mention">{part}</span> : part)
}

function Pin({ note, onOpen }: { note: Pick<DesignNote, 'n' | 'ai' | 'accepted' | 'state' | 'text'>; onOpen?: () => void }) {
  const cls = `v3-pin ${note.ai && !note.accepted ? 'ai' : ''} ${note.state === 'Resolved' ? 'resolved' : ''}`
  const content = note.state === 'Resolved' ? '✓' : note.ai && !note.accepted ? 'AI' : note.n
  if (!onOpen) return <span className={cls} aria-hidden="true">{content}</span>
  return <button type="button" className={cls} aria-label={`Note ${note.n}, ${note.state}: ${note.text}`} onClick={(e) => { e.stopPropagation(); onOpen() }}>{content}</button>
}

function stateBadge(n: DesignNote) {
  if (n.state === 'Resolved') return <Badge tone="green">Resolved</Badge>
  if (n.state === 'Answered') return <Badge tone="violet">Answered in {n.answeredIn}, confirm</Badge>
  if (n.ai && !n.accepted) return <Badge tone="violet">AI proposal</Badge>
  return <Badge tone="amber">Open</Badge>
}

/* ------------------------------------------------------------------ Page */

/** S18 Screen designer (PRD V3.0, FR-DEF-03, 06 to 09, 11): screenshot canvas, pins and areas with notes, Generate, approve. */
export default function ScreenDesignerV3() {
  const { user, log, toast, addDecision } = useStore()
  const [revisions, setRevisions] = useState<ScreenRevision[]>(() => loadRevisions().filter((r) => r.screen === DESIGN_SCREEN.code))
  const storageWarned = useRef(false)
  useEffect(() => {
    if (!saveRevisions(revisions) && !storageWarned.current) {
      storageWarned.current = true
      toast('The screenshot is too large to keep in this browser. The revision is kept without it.', 'blue')
    }
  }, [revisions, toast])

  const v27 = revisions.filter((r) => r.version === DESIGN_SCREEN.version).sort((a, b) => num(a) - num(b))
  const latest = v27[v27.length - 1]
  const baseline25 = revisions.find((r) => r.version === 'V2.5' && r.baseline)
  const [selectedId, setSelectedId] = useState(latest.id)
  const selected = revisions.find((r) => r.id === selectedId) ?? latest
  const isLatest = selected.id === latest.id
  const editable = isLatest && selected.status !== 'Approved'

  const [tool, setTool] = useState<Tool>('none')
  const [openNote, setOpenNote] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [draftText, setDraftText] = useState('')
  const [drag, setDrag] = useState<{ x: number; y: number; x2: number; y2: number } | null>(null)
  const [reply, setReply] = useState('')
  const [prompt, setPrompt] = useState('Apply notes 1 and 2. Keep the chart full width and label only the last point.')
  const [generating, setGenerating] = useState(false)
  const [preview, setPreview] = useState<'both' | 'desktop' | 'phone'>('both')
  const [showShot, setShowShot] = useState(false)
  const [approveOpen, setApproveOpen] = useState(false)
  const [twoFactor, setTwoFactor] = useState(false)
  const [crOpen, setCrOpen] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const speech = speechCtor() !== null

  const checks = runChecks(selected.layout)
  const passed = checks.filter((c) => c.passed).length
  const checksPass = passed === checks.length
  const openNotes = selected.notes.filter((n) => n.state !== 'Resolved')
  const next = nextLabel(revisions)
  const rounds = v27.length
  const aiCost = v27.reduce((s, r) => s + r.tokenCost, 0)
  const isApprover = user.name === DESIGN_APPROVER
  const approvedLatest = latest.status === 'Approved'
  const canApprove = isApprover && editable && openNotes.length === 0 && checksPass

  function patchSelected(fn: (r: ScreenRevision) => ScreenRevision) {
    const id = selected.id
    setRevisions((list) => list.map((r) => (r.id === id ? fn(r) : r)))
  }
  function patchNote(noteId: string, fn: (n: DesignNote) => DesignNote) {
    patchSelected((r) => ({ ...r, notes: r.notes.map((n) => (n.id === noteId ? fn(n) : n)) }))
  }
  function audit(action: string, revision: string, detail: string, who = user.name) {
    appendDesignAudit({ who, action, revision, detail })
  }

  /* ---------- Screenshot: file chooser or clipboard paste */
  function takeImage(file: File, name?: string) {
    if (!editable) { toast(`${selected.label} is read only. Reopen it as a draft to change it.`, 'blue'); return }
    const reader = new FileReader()
    reader.onload = () => {
      const shotName = name ?? file.name
      patchSelected((r) => ({ ...r, screenshot: String(reader.result), screenshotName: shotName }))
      setShowShot(true)
      log('Added screenshot', `S45 ${selected.label}, ${shotName}`)
      toast(`${shotName} added to the canvas.`)
    }
    reader.readAsDataURL(file)
  }
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'))
      const file = item?.getAsFile()
      if (!file) return
      e.preventDefault()
      takeImage(file, `screenshot-${clock().replace(':', '')}.png`)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })

  /* ---------- Canvas drawing */
  function point(clientX: number, clientY: number) {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: clamp(((clientX - r.left) / r.width) * 100), y: clamp(((clientY - r.top) / r.height) * 100) }
  }
  function startDraft(d: Draft) {
    setDraft(d)
    setDraftText('')
    setOpenNote('draft')
  }
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (tool === 'none' || !editable) return
    if ((e.target as HTMLElement).closest('.v3-pin, .v3-area, .v3-thread, .v3-text-note')) return
    const p = point(e.clientX, e.clientY)
    if (tool === 'area' || tool === 'arrow') {
      e.currentTarget.setPointerCapture(e.pointerId)
      setDrag({ x: p.x, y: p.y, x2: p.x, y2: p.y })
      return
    }
    startDraft({ kind: tool === 'voice' ? 'pin' : tool, x: p.x, y: p.y, voice: tool === 'voice' })
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag) return
    const p = point(e.clientX, e.clientY)
    setDrag({ ...drag, x2: p.x, y2: p.y })
  }
  function onPointerUp() {
    if (!drag) return
    const d = drag
    setDrag(null)
    if (Math.abs(d.x2 - d.x) < 2 && Math.abs(d.y2 - d.y) < 2) { toast('Drag to draw an area or arrow.', 'blue'); return }
    if (tool === 'area') startDraft({ kind: 'area', x: Math.min(d.x, d.x2), y: Math.min(d.y, d.y2), x2: Math.max(d.x, d.x2), y2: Math.max(d.y, d.y2) })
    else startDraft({ kind: 'arrow', x: d.x, y: d.y, x2: d.x2, y2: d.y2 })
  }
  function onCanvasKey(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget || tool === 'none' || !editable) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const kind: DesignNote['kind'] = tool === 'voice' ? 'pin' : tool
      startDraft(kind === 'area' || kind === 'arrow' ? { kind, x: 40, y: 40, x2: 60, y2: 60 } : { kind, x: 50, y: 50, voice: tool === 'voice' })
    }
  }

  function saveDraft() {
    if (!draft || !draftText.trim()) return
    const n = Math.max(0, ...selected.notes.map((x) => x.n)) + 1
    const note: DesignNote = { id: `n${Date.now()}`, n, ...draft, text: draftText.trim(), author: user.name, time: clock(), state: 'Open', replies: [] }
    patchSelected((r) => ({ ...r, notes: [...r.notes, note] }))
    log('Added design note', `S45 ${selected.label}, note ${n}`)
    audit('Added note', selected.label, `Note ${n}, ${draft.kind}`)
    mentionsIn(note.text).forEach((m) => toast(`Ping sent to ${m}.`, 'blue'))
    setDraft(null)
    setOpenNote(note.id)
    setTool('none')
  }

  /* ---------- Thread actions */
  function sendReply(note: DesignNote) {
    const text = reply.trim()
    if (!text) return
    patchNote(note.id, (n) => ({ ...n, replies: [...n.replies, { who: user.name, text, time: clock() }] }))
    setReply('')
    log('Replied to design note', `S45 ${selected.label}, note ${note.n}`)
    const who = mentionsIn(text).filter((m) => m !== user.name)
    who.forEach((m) => { toast(`Ping sent to ${m}.`, 'blue'); log('Mentioned in design note', `${m}, note ${note.n}`) })
    if (who[0]) {
      // Simulated colleague on the same screen: the reply arrives for everyone within 2 seconds.
      const id = selected.id
      setTimeout(() => {
        setRevisions((list) => list.map((r) => (r.id !== id ? r : { ...r, notes: r.notes.map((n) => (n.id === note.id ? { ...n, replies: [...n.replies, { who: who[0], text: 'Seen. Confirmed from my side.', time: clock() }] } : n)) })))
        toast(`${who[0]} replied on note ${note.n}.`, 'blue')
      }, 1500)
    }
  }
  function assign(note: DesignNote, who: string) {
    patchNote(note.id, (n) => ({ ...n, assignee: who }))
    log('Assigned design note', `Note ${note.n} to ${who}`)
    toast(`Note ${note.n} assigned to ${who}. Ping sent.`, 'blue')
  }
  function resolve(note: DesignNote) {
    patchNote(note.id, (n) => ({ ...n, state: 'Resolved', replies: [...n.replies, { who: user.name, text: n.ai && !n.accepted ? 'Dismissed.' : 'Resolved.', time: clock() }] }))
    log(note.ai && !note.accepted ? 'Dismissed AI proposal' : 'Resolved design note', `S45 ${selected.label}, note ${note.n}`)
    audit('Resolved note', selected.label, `Note ${note.n}`)
  }
  function reopen(note: DesignNote) {
    patchNote(note.id, (n) => ({ ...n, state: 'Open' }))
    log('Reopened design note', `S45 ${selected.label}, note ${note.n}`)
  }
  function askAiToApply(note: DesignNote) {
    patchNote(note.id, (n) => ({ ...n, accepted: n.ai ? true : n.accepted, state: 'Open', replies: [...n.replies, { who: 'AI, designer agent', ai: true, text: `I will apply this in ${next}, using GX1 atlas parts only.`, time: clock() }] }))
    log(note.ai ? 'Accepted AI proposal' : 'Asked AI to apply note', `Note ${note.n}`)
  }
  function aiReview() {
    if (!editable) return
    const fails = checks.filter((c) => !c.passed)
    const ideas: { text: string; x: number; y: number }[] = fails.map((c) =>
      c.name.startsWith('20 px') ? { text: 'Set 20 px between panels, as GX1X.', x: 10, y: 66 }
        : c.name.startsWith('Key figures') ? { text: 'Move key figures to a narrow right column.', x: 88, y: 30 }
        : { text: 'Label the last point of the plan line.', x: 40, y: 22 })
    if (ideas.length === 0) ideas.push({ text: 'Give the tips list a title so screen readers announce it.', x: 66, y: 40 })
    let n = Math.max(0, ...selected.notes.map((x) => x.n))
    const added: DesignNote[] = ideas
      .filter((i) => !selected.notes.some((x) => x.text === i.text && x.state !== 'Resolved'))
      .map((i) => ({ id: `ai${Date.now()}${++n}`, n, kind: 'pin', x: i.x, y: i.y, text: i.text, author: 'AI, designer agent', time: clock(), ai: true, state: 'Open', replies: [] }))
    if (added.length === 0) { toast('No new AI proposals for this revision.', 'violet'); return }
    patchSelected((r) => ({ ...r, notes: [...r.notes, ...added] }))
    log('AI proposed design notes', `S45 ${selected.label}, ${added.length} proposals`)
    toast(`AI proposed ${added.length} note${added.length > 1 ? 's' : ''} in violet. Accept or dismiss each one.`, 'violet')
  }

  /* ---------- Generate the next revision */
  const genReason = generating ? 'Generating now.'
    : !isLatest ? `You are viewing ${selected.label}. Select ${latest.label} or reopen ${selected.label} as a draft.`
    : approvedLatest && !crOpen ? `${latest.label} is the approved baseline. A later change needs a change request.`
    : undefined

  function generate() {
    if (genReason) return
    setGenerating(true)
    const baseId = latest.id
    const label = next
    const text = prompt.trim()
    const cr = crOpen
    setTimeout(() => {
      setRevisions((list) => {
        const prev = list.find((r) => r.id === baseId)!
        let layout = { ...prev.layout }
        const changes: DesignChange[] = []
        const notes = prev.notes.map((n): DesignNote => {
          if (n.state !== 'Open' || (n.ai && !n.accepted)) return n
          const res = interpret(n.text, layout)
          if (res) { layout = { ...layout, ...res.patch }; changes.push({ note: n.n, change: res.change }) }
          else changes.push({ note: n.n, change: `Applied: ${n.text.replace(/^AI proposal: /, '')}` })
          return { ...n, state: 'Answered', answeredIn: label }
        })
        text.split(/[.;\n]/).map((s) => s.trim()).filter(Boolean).forEach((s) => {
          const res = interpret(s, layout)
          if (res) { layout = { ...layout, ...res.patch }; changes.push({ note: null, change: `From the prompt: ${res.change.charAt(0).toLowerCase()}${res.change.slice(1)}` }) }
        })
        if (changes.length === 0) changes.push({ note: null, change: 'No open notes; regenerated with the latest GX1 atlas parts' })
        const rev: ScreenRevision = {
          id: `S45-${label}-${Date.now()}`, screen: DESIGN_SCREEN.code, label, version: DESIGN_SCREEN.version,
          author: `AI, for ${user.name}`, time: stamp(), status: 'In review', prompt: text, layout,
          screenshot: prev.screenshot, screenshotName: prev.screenshotName, notes, changes,
          tokenCost: 0.18 + ((Number(label.slice(1)) * 7) % 5) * 0.02, from: prev.id, cr: cr ?? undefined,
        }
        return [...list.map((r) => (r.id === baseId && r.status !== 'Approved' ? { ...r, status: 'Superseded' as const } : r)), rev]
      })
      setGenerating(false)
      setPrompt('')
      setCrOpen(null)
      setOpenNote(null)
      log('Generated revision', `S45 ${label}${cr ? `, ${cr}` : ''}`)
      audit('Generated', label, `From ${latest.label}${cr ? `, ${cr}` : ''}`, `AI, for ${user.name}`)
      toast(`${label} generated. Each change is listed against its note.`, 'violet')
    }, 1600)
  }
  // Follow the newest revision after Generate or Reopen.
  const latestId = latest.id
  const prevLatest = useRef(latestId)
  useEffect(() => {
    if (prevLatest.current !== latestId) { prevLatest.current = latestId; setSelectedId(latestId) }
  }, [latestId])

  function reopenAsDraft() {
    if (approvedLatest && !crOpen) { toast(`${latest.label} is the approved baseline. Raise a change request first.`, 'blue'); return }
    const src = selected
    const label = next
    const rev: ScreenRevision = {
      id: `S45-${label}-${Date.now()}`, screen: DESIGN_SCREEN.code, label, version: DESIGN_SCREEN.version, author: user.name, time: stamp(),
      status: 'Draft', prompt: `Reopened from ${src.version} ${src.label}`, layout: { ...src.layout }, notes: [], changes: [{ note: null, change: `Reopened from ${src.version} ${src.label}` }],
      tokenCost: 0, from: src.id, cr: crOpen ?? undefined, screenshot: src.screenshot, screenshotName: src.screenshotName,
    }
    setRevisions((list) => [...list.map((r) => (r.id === latest.id && r.status !== 'Approved' ? { ...r, status: 'Superseded' as const } : r)), rev])
    setCrOpen(null)
    log('Reopened revision as draft', `S45 ${src.label} as ${label}`)
    audit('Reopened as draft', label, `From ${src.version} ${src.label}`)
    toast(`${label} started from ${src.label}.`)
  }

  /* ---------- Send for approval, approve, change request */
  const sendReason = !isLatest ? `Select ${latest.label} first.`
    : selected.status === 'Approved' ? 'Already approved.'
    : selected.status === 'Ready to approve' ? 'Already sent for approval.'
    : !checksPass ? `${checks.length - passed} check${checks.length - passed > 1 ? 's' : ''} failing. A failing check blocks Send for approval.`
    : openNotes.length > 0 ? `${openNotes.length} note${openNotes.length > 1 ? 's' : ''} still open. Resolve every note first.`
    : undefined
  function sendForApproval() {
    if (sendReason) return
    patchSelected((r) => ({ ...r, status: 'Ready to approve' }))
    log('Sent design for approval', `S45 ${selected.label} to ${DESIGN_APPROVER}`)
    audit('Sent for approval', selected.label, `To ${DESIGN_APPROVER}`)
    toast(`${selected.label} sent to ${DESIGN_APPROVER}, the named design approver.`)
  }
  const approveReason = !isApprover ? `Only ${DESIGN_APPROVER}, the named design approver, can approve. You are signed in as ${user.name}.`
    : !editable ? 'Select the latest revision that is not yet approved.'
    : openNotes.length > 0 ? `${openNotes.length} note${openNotes.length > 1 ? 's' : ''} still open.`
    : !checksPass ? 'Every check must pass.'
    : undefined
  function approve() {
    const label = selected.label
    patchSelected((r) => ({ ...r, status: 'Approved', baseline: true }))
    setTwoFactor(false)
    log('Approved design baseline', `S45 ${label}, second factor`)
    audit('Approved, second factor', label, `Baseline ${DESIGN_SCREEN.version}`)
    addDecision({ decision: `Approve S45 ${DESIGN_SCREEN.name} ${label} as the design baseline`, options: 'Approve, ask changes', review: 'Change request', source: `S18, ${DESIGN_SCREEN.refs}` })
    toast(`${label} is now the design baseline for S45.`)
  }
  function askChanges() {
    patchSelected((r) => ({ ...r, status: 'Changes asked' }))
    setApproveOpen(false)
    log('Asked design changes', `S45 ${selected.label}`)
    audit('Asked changes', selected.label, 'From the approval check')
    toast(`Changes asked on ${selected.label}.`, 'blue')
  }
  function raiseCr() {
    const id = `CR-${String(8 + v27.filter((r) => r.cr).length).padStart(4, '0')}`
    setCrOpen(id)
    log('Raised change request', `${id} on S45 baseline ${latest.label}`)
    audit('Raised change request', latest.label, id)
    toast(`${id} raised. You can now generate ${next} against it.`, 'blue')
  }
  function runAllChecks() {
    setChecking(true)
    setTimeout(() => { setChecking(false); log('Ran design checks', `S45 ${selected.label}, ${passed} of ${checks.length}`); toast(`Checks: ${passed} of ${checks.length} passed.`, passed === checks.length ? 'green' : 'blue') }, 700)
  }

  /* ---------- Page actions: exactly one primary */
  const genAction: PageAction = { label: `Generate ${next} from notes`, onClick: generate, disabled: !!genReason, reason: genReason }
  const approveAction: PageAction = { label: `Approve ${selected.label}`, onClick: () => setApproveOpen(true), disabled: !!approveReason, reason: approveReason }
  const secondary: PageAction[] = [
    { label: 'Open history', to: '/design/history' },
    { label: 'Send for approval', onClick: sendForApproval, disabled: !!sendReason, reason: sendReason },
  ]
  if (approvedLatest && !crOpen) secondary.push({ label: 'Raise change request', onClick: raiseCr })
  if (canApprove) secondary.push(genAction)
  else if (editable && selected.status === 'Ready to approve') secondary.push(approveAction)

  const keyFigures: KeyFigure[] = [
    { label: 'Revision', value: selected.label, tone: selected.status === 'Approved' ? 'green' : 'blue', trend: selected.status },
    { label: 'Rounds', value: rounds, tone: rounds >= 5 && !approvedLatest ? 'amber' : 'grey', ...(rounds >= 5 && !approvedLatest ? { why: { reasons: [`${rounds} rounds without approval`], facts: [{ fact: `${rounds} revisions of S45 in V2.7`, source: 'S19 history' }], rationale: 'After 5 rounds a short review call usually closes notes faster than more rounds.', validation: 'Round count read from the revision store.' } } : {}) },
    { label: 'Checks', value: `${passed} of ${checks.length}`, tone: checksPass ? 'green' : 'red', ...(checksPass ? {} : { why: { reasons: checks.filter((c) => !c.passed).map((c) => c.name), facts: [{ fact: `${checks.length - passed} failing on ${selected.label}`, source: 'GX1X check run' }], rationale: 'A failing check blocks Send for approval.', validation: 'Checks recomputed from the revision layout.' } }) },
    { label: 'Open notes', value: openNotes.length, tone: openNotes.length ? 'amber' : 'green', ...(openNotes.length ? { why: { reasons: openNotes.map((n) => `Note ${n.n}: ${n.text}`), facts: [{ fact: `${openNotes.length} of ${selected.notes.length} notes not resolved`, source: `S45 ${selected.label} notes` }], rationale: 'Approval needs every note resolved.', validation: 'Counted from the note threads on this revision.' } } : {}) },
    { label: 'AI cost', value: `USD ${aiCost.toFixed(2)}`, tone: 'grey', trend: `${rounds} rounds in V2.7` },
  ]
  const tips = [
    openNotes.length >= 2
      ? `Notes ${openNotes[0].n} and ${openNotes[1].n} are both open: Generate ${next} answers them together and lists which change meets which note.`
      : openNotes.length === 1 ? `One note is left. Resolve note ${openNotes[0].n} and every check passes, so ${selected.label} can go for approval.` : `No open notes. Send ${selected.label} for approval.`,
    rounds >= 5 && !approvedLatest
      ? `This is round ${rounds} without approval. A 10 minute call with Janet and Zain will close it faster than more rounds.`
      : `This is round ${rounds}. If ${next} still leaves notes open, a 10 minute call with Janet and Zain will close it faster than more rounds.`,
    `Only ${DESIGN_APPROVER}, the named design approver, can approve, with a fresh second factor. Agents cannot approve.`,
  ]

  const openN = openNote && openNote !== 'draft' ? selected.notes.find((n) => n.id === openNote) : undefined
  const threadPos = (x: number, y: number) => ({ left: `${Math.min(Math.max(x - 10, 2), 52)}%`, top: `${Math.min(y + 5, 40)}%` })
  const shotVisible = showShot && !!selected.screenshot

  return (
    <Page
      code="S18"
      title="Screen designer"
      crumbs={[{ label: 'Prove and define', to: '/define' }, { label: 'Screen designer' }, { label: `${DESIGN_SCREEN.code} ${DESIGN_SCREEN.name}` }]}
      actions={{ primary: canApprove ? approveAction : genAction, secondary }}
      keyFigures={keyFigures}
      tips={tips}
      tipsBasis="Tips come from the open notes, the round count on S19 and the approval rule FR-DEF-09."
    >
      <p className="sr-only" aria-live="polite">{generating ? `Generating ${next} from notes and the prompt.` : ''}</p>
      <div className="v3-grid v3-designer">
        <div className="stack">
          <Panel
            id="s18-canvas"
            title={`Canvas: ${DESIGN_SCREEN.code} ${DESIGN_SCREEN.name}, ${selected.label}`}
            badge={<Badge tone="green">4 on this screen</Badge>}
          >
            {!isLatest && (
              <div className="row" style={{ marginBottom: 10 }}>
                <Badge tone="grey">Viewing {selected.version} {selected.label}, read only</Badge>
                <button className="btn btn-secondary btn-sm" onClick={reopenAsDraft}>Reopen as draft</button>
                <button className="link-btn" onClick={() => setSelectedId(latest.id)}>Back to {latest.label}</button>
              </div>
            )}
            <div className="v3-tools" role="toolbar" aria-label="Drawing tools">
              {([['pin', 'Pin'], ['area', 'Area'], ['arrow', 'Arrow'], ['text', 'Text'], ...(speech ? [['voice', 'Voice note']] : [])] as [Tool, string][]).map(([t, l]) => (
                <button key={t} type="button" className="v3-tool" aria-pressed={tool === t} disabled={!editable} onClick={() => setTool(tool === t ? 'none' : t)}>{l}</button>
              ))}
              <button type="button" className="v3-tool" disabled={!editable} onClick={() => fileRef.current?.click()} title="Choose an image, or paste one with Ctrl+V">Paste screenshot</button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) takeImage(f); e.target.value = '' }} />
              {selected.screenshotName && <span className="v3-file-chip">{selected.screenshotName} {selected.screenshot ? 'pasted' : 'attached'}</span>}
              {selected.screenshot && <button type="button" className="v3-tool" aria-pressed={shotVisible} onClick={() => setShowShot(!showShot)}>{shotVisible ? 'Show revision' : 'Show screenshot'}</button>}
              <span className="v3-avatars" aria-label="People on this screen: Jahir Hussain, Zain Israr, Janet James, Bernard George">
                {PEOPLE_ON_SCREEN.map((p) => <span key={p.initials} className="v3-avatar" style={{ background: p.color }} title={p.name}>{p.initials}</span>)}
              </span>
            </div>
            <div className="row" style={{ marginBottom: 10 }} role="radiogroup" aria-label="Preview">
              {([['both', 'Desktop and phone'], ['desktop', 'Desktop, 1920 px'], ['phone', 'Phone, 390 px']] as const).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={preview === v} className={`v3-tool ${preview === v ? 'on' : ''}`} onClick={() => setPreview(v)}>{l}</button>
              ))}
              {tool !== 'none' && <span className="muted small">{tool === 'area' || tool === 'arrow' ? 'Drag on the canvas to draw.' : 'Click the canvas to place it.'} Press Enter on the canvas to place one at the centre.</span>}
            </div>

            <div className={`v3-canvas-row ${preview === 'desktop' ? 'desktop-only' : preview === 'phone' ? 'phone-only' : ''}`}>
              {preview !== 'phone' && (
                <div>
                  <div
                    ref={canvasRef}
                    className={`v3-canvas ${tool !== 'none' && editable ? 'tool-active' : ''}`}
                    tabIndex={0}
                    aria-label={`Canvas for ${selected.label}. ${selected.notes.length} notes. ${tool !== 'none' ? `Tool ${tool} selected.` : 'Choose a tool to add a note.'}`}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onKeyDown={onCanvasKey}
                  >
                    {shotVisible ? <img className="shot" src={selected.screenshot} alt={`Screenshot ${selected.screenshotName ?? ''}`} /> : <MockScreen layout={selected.layout} label={`${DESIGN_SCREEN.code} ${selected.label}`} />}
                    <svg className="v3-overlay-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <defs><marker id="v3-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#d97706" /></marker></defs>
                      {[...selected.notes.filter((n) => n.kind === 'arrow'), ...(draft?.kind === 'arrow' ? [draft] : [])].map((n, i) => (
                        <line key={i} x1={n.x} y1={n.y} x2={n.x2} y2={n.y2} stroke="#d97706" strokeWidth="0.6" markerEnd="url(#v3-arrow)" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 2 }} />
                      ))}
                      {drag && tool === 'arrow' && <line x1={drag.x} y1={drag.y} x2={drag.x2} y2={drag.y2} stroke="#2563eb" style={{ strokeWidth: 2 }} vectorEffect="non-scaling-stroke" markerEnd="url(#v3-arrow)" />}
                    </svg>
                    <div className="v3-overlay">
                      {selected.notes.map((n) => {
                        const cls = `${n.ai && !n.accepted ? 'ai' : ''} ${n.state === 'Resolved' ? 'resolved' : ''}`
                        if (n.kind === 'area') {
                          return (
                            <div key={n.id} className={`v3-area ${cls}`} style={{ left: `${n.x}%`, top: `${n.y}%`, width: `${(n.x2 ?? n.x) - n.x}%`, height: `${(n.y2 ?? n.y) - n.y}%` }} onClick={() => setOpenNote(n.id)}>
                              <Pin note={n} onOpen={() => setOpenNote(n.id)} />
                            </div>
                          )
                        }
                        if (n.kind === 'text') {
                          return <button key={n.id} type="button" className="v3-text-note" style={{ left: `${n.x}%`, top: `${n.y}%` }} onClick={() => setOpenNote(n.id)} aria-label={`Text note ${n.n}: ${n.text}`}>{n.n}. {n.text}</button>
                        }
                        const px = n.kind === 'arrow' ? n.x2 ?? n.x : n.x
                        const py = n.kind === 'arrow' ? n.y2 ?? n.y : n.y
                        return <span key={n.id} style={{ position: 'absolute', left: `${px}%`, top: `${py}%` }}><Pin note={n} onOpen={() => setOpenNote(n.id)} /></span>
                      })}
                      {drag && tool === 'area' && <div className="v3-draft-rect" style={{ left: `${Math.min(drag.x, drag.x2)}%`, top: `${Math.min(drag.y, drag.y2)}%`, width: `${Math.abs(drag.x2 - drag.x)}%`, height: `${Math.abs(drag.y2 - drag.y)}%` }} />}
                      {draft && draft.kind === 'area' && <div className="v3-draft-rect" style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${(draft.x2 ?? draft.x) - draft.x}%`, height: `${(draft.y2 ?? draft.y) - draft.y}%` }} />}
                      {draft && draft.kind !== 'area' && draft.kind !== 'arrow' && <span style={{ position: 'absolute', left: `${draft.x}%`, top: `${draft.y}%` }}><Pin note={{ n: Math.max(0, ...selected.notes.map((x) => x.n)) + 1, state: 'Open', text: '' }} /></span>}

                      {openNote === 'draft' && draft && (
                        <div className="v3-thread" style={threadPos(draft.x, draft.y)} role="dialog" aria-label="New note">
                          <div className="v3-thread-head">New {draft.voice ? 'voice note' : draft.kind === 'pin' ? 'pinned note' : `${draft.kind} note`}, {user.name}</div>
                          <div className="v3-reply-box">
                            <textarea className="input" rows={3} autoFocus value={draftText} onChange={(e) => setDraftText(e.target.value)} placeholder="Write the note. @mention to Ping a colleague." aria-label="Note text" />
                            <MicButton label="Speak the note" onText={(t) => setDraftText((v) => `${v}${v ? ' ' : ''}${t}`)} />
                          </div>
                          <div className="btn-row">
                            <button type="button" className="btn btn-secondary btn-sm" onClick={saveDraft} disabled={!draftText.trim()}>Save note</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(null); setOpenNote(null) }}>Cancel</button>
                          </div>
                        </div>
                      )}
                      {openN && (
                        <div className={`v3-thread ${openN.ai && !openN.accepted ? 'ai' : ''}`} style={threadPos(openN.kind === 'arrow' ? openN.x2 ?? openN.x : openN.x, openN.kind === 'arrow' ? openN.y2 ?? openN.y : openN.y)} role="dialog" aria-label={`Note ${openN.n} thread`}>
                          <div className="v3-thread-head">
                            <Pin note={openN} />
                            <span>Note {openN.n}, {openN.author}, {openN.time}</span>
                            <button type="button" className="icon-btn" style={{ marginLeft: 'auto' }} aria-label="Close thread" onClick={() => setOpenNote(null)}>×</button>
                          </div>
                          <div className="row">{stateBadge(openN)}{openN.assignee && <Badge tone="blue">Assigned to {openN.assignee}</Badge>}{openN.voice && <Badge tone="grey">Voice note</Badge>}</div>
                          <p style={{ margin: 0 }}>{withMentions(openN.text)}</p>
                          {openN.replies.map((r, i) => (
                            <div key={i} className="v3-reply">
                              <span className="v3-avatar" style={{ background: personColor(r.who) }}>{initials(r.who)}</span>
                              <span style={r.ai ? { color: 'var(--violet-fg)' } : undefined}>{withMentions(r.text)} <span className="muted small">{r.who}, {r.time}</span></span>
                            </div>
                          ))}
                          {editable && (
                            <>
                              <form className="v3-reply-box" onSubmit={(e) => { e.preventDefault(); sendReply(openN) }}>
                                <input className="input" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply, @mention to Ping" aria-label="Reply" list="v3-mentions" />
                                <MicButton label="Speak the reply" onText={(t) => setReply((v) => `${v}${v ? ' ' : ''}${t}`)} />
                                <button type="submit" className="btn btn-secondary btn-sm" disabled={!reply.trim()}>Send</button>
                              </form>
                              {reply.endsWith('@') && (
                                <div className="row" aria-label="Mention a colleague">
                                  {MENTIONABLE.map((m) => <button key={m} type="button" className="link-btn" onClick={() => setReply(`${reply}${m} `)}>@{m}</button>)}
                                </div>
                              )}
                              <div className="btn-row">
                                <label className="sr-only" htmlFor={`assign-${openN.id}`}>Assign note {openN.n}</label>
                                <select id={`assign-${openN.id}`} className="input" style={{ minHeight: 36, width: 'auto', padding: '4px 8px', fontSize: 14 }} value="" onChange={(e) => e.target.value && assign(openN, e.target.value)}>
                                  <option value="">Assign</option>
                                  {MENTIONABLE.map((m) => <option key={m} value={m}>{m}</option>)}
                                </select>
                                {openN.state === 'Resolved'
                                  ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => reopen(openN)}>Reopen</button>
                                  : <button type="button" className="btn btn-secondary btn-sm" onClick={() => resolve(openN)}>{openN.ai && !openN.accepted ? 'Dismiss' : openN.state === 'Answered' ? 'Confirm and resolve' : 'Resolve'}</button>}
                                {openN.state === 'Open' && <button type="button" className="btn btn-ai btn-sm" onClick={() => askAiToApply(openN)}>{openN.ai && !openN.accepted ? 'Accept' : 'Ask AI to apply'}</button>}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <datalist id="v3-mentions">{MENTIONABLE.map((m) => <option key={m} value={`@${m} `} />)}</datalist>
                  <p className="v3-caption">Built from GX1 atlas components; amber pins are people's notes, violet is an AI proposal, green is resolved.</p>
                </div>
              )}
              {preview !== 'desktop' && (
                <div>
                  <div className="v3-phone"><MockScreen layout={selected.layout} phone label={`${DESIGN_SCREEN.code} ${selected.label}`} /></div>
                  <p className="v3-caption" style={{ textAlign: 'center' }}>390 px phone</p>
                </div>
              )}
            </div>
          </Panel>

          <Panel id="s18-revisions" title={`Revisions of ${DESIGN_SCREEN.code}`} sub="correct as many times as needed">
            <div className="v3-strip" role="listbox" aria-label="Revisions">
              {[...(baseline25 ? [baseline25] : []), ...v27].map((r) => (
                <button key={r.id} type="button" role="option" aria-selected={r.id === selected.id} className={`v3-rev ${r.id === selected.id ? 'on' : ''}`} onClick={() => { setSelectedId(r.id); setOpenNote(null); setShowShot(false) }}>
                  <MockScreen layout={r.layout} label={`${r.version} ${r.label}`} />
                  <strong>{r.version === 'V2.5' ? 'V2.5 baseline' : r.label}{r.cr ? `, ${r.cr}` : ''}</strong>
                  <Badge tone={revisionTone(r.status)}>{r.baseline && r.version !== 'V2.5' ? 'Approved baseline' : r.status}</Badge>
                </button>
              ))}
              <div className="stack" style={{ gap: 8 }}>
                <button type="button" className="v3-rev-next" onClick={generate} disabled={!!genReason} title={genReason}>
                  {generating ? `Generating ${next}` : `${next} from notes`}
                  <span className="small" style={{ fontWeight: 400 }}>{generating ? 'working' : 'about 90 s'}</span>
                </button>
                <Link to="/design/history" className="small" style={{ fontWeight: 700 }}>Open history, S19</Link>
              </div>
            </div>
          </Panel>
        </div>

        <div className="stack">
          <Panel
            id="s18-notes"
            title="Notes and prompt"
            badge={<Badge tone="green">Live, 4 people</Badge>}
            actions={editable ? <button className="link-btn" onClick={aiReview}>Ask AI to review</button> : undefined}
          >
            {selected.notes.length === 0 && <p className="muted">No notes on {selected.label}. Choose Pin or Area and click the canvas.</p>}
            {selected.notes.map((n) => (
              <button key={n.id} type="button" className="v3-note-row" onClick={() => setOpenNote(n.id)} aria-label={`Open note ${n.n} thread`}>
                <Pin note={n} />
                <span className="grow">
                  <strong>{n.text.length > 60 ? `${n.text.slice(0, 58)}...` : n.text}</strong>{n.replies.length > 0 && <span className="muted">, {n.replies.length} {n.replies.length === 1 ? 'reply' : 'replies'}</span>}
                  <br /><span className="muted small">{n.author}{n.assignee ? `, assigned to ${n.assignee}` : ''}</span>
                </span>
                {stateBadge(n)}
              </button>
            ))}
            {editable && selected.notes.some((n) => n.state === 'Answered') && (
              <button className="btn btn-secondary btn-sm mt" onClick={() => selected.notes.filter((n) => n.state === 'Answered').forEach(resolve)}>Confirm all answered notes</button>
            )}

            <form className="v3-prompt" onSubmit={(e) => { e.preventDefault(); generate() }} aria-label="Prompt">
              <div className="row">
                {selected.screenshotName && <span className="v3-file-chip">{selected.screenshotName}</span>}
                {openNotes.filter((n) => n.state === 'Open' && (!n.ai || n.accepted)).length > 0 && <span className="v3-file-chip">Notes {openNotes.filter((n) => n.state === 'Open' && (!n.ai || n.accepted)).map((n) => n.n).join(', ')}</span>}
                {crOpen && <span className="v3-file-chip">{crOpen}</span>}
              </div>
              <label className="sr-only" htmlFor="s18-prompt">Prompt for the next revision</label>
              <textarea id="s18-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Say what to change. Open notes are always included." />
              <div className="v3-prompt-foot">
                <MicButton label="Speak the prompt" onText={(t) => setPrompt((v) => `${v}${v ? ' ' : ''}${t}`)} />
                <button type="button" className="v3-mic" aria-label="Choose a screenshot" title="Choose a screenshot" onClick={() => fileRef.current?.click()} disabled={!editable}>
                  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /></svg>
                </button>
                <button type="submit" className="btn btn-ai btn-sm" disabled={!!genReason} title={genReason}>{generating ? `Generating ${next}` : `Generate ${next}`}</button>
              </div>
            </form>
          </Panel>

          <Panel id="s18-changes" title={`What changed in ${selected.label}`} sub={`${selected.author}, ${selected.time}`}>
            <ul className="list-plain">
              {selected.changes.map((c, i) => (
                <li key={i} className="list-row">
                  <span>{c.change}</span>
                  {c.note !== null ? <Badge tone="amber">Note {c.note}</Badge> : <Badge tone="grey">Prompt</Badge>}
                </li>
              ))}
            </ul>
            {selected.prompt && <p className="muted small mt">Prompt: {selected.prompt}</p>}
            <p className="muted small">Token cost USD {selected.tokenCost.toFixed(2)}{selected.cr ? `, against ${selected.cr}` : ''}.</p>
          </Panel>

          <Panel id="s18-checks" title={`Checks, ${passed} of ${checks.length}`} badge={<Badge tone={checksPass ? 'green' : 'red'}>{checksPass ? 'All pass' : 'Blocks approval'}</Badge>} actions={<button className="link-btn" onClick={runAllChecks} disabled={checking}>{checking ? 'Running' : 'Run checks'}</button>}>
            <ul className="v3-checklist">
              {checks.map((c) => (
                <li key={c.name}><span className={`v3-tick ${c.passed ? 'ok' : 'bad'}`} aria-hidden="true">{c.passed ? '✓' : '!'}</span>{c.name}<span className="v3-val">{c.passed ? 'Passed' : 'Failing'}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Modal open={approveOpen} title={`Approve ${selected.label} as the design baseline`} onClose={() => setApproveOpen(false)}>
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>{DESIGN_SCREEN.code} {DESIGN_SCREEN.name}, {DESIGN_SCREEN.product}, {DESIGN_SCREEN.version}</p>
          <ul className="v3-checklist">
            {[
              { k: 'GX1X checks', v: `${passed} of ${checks.length} passed`, ok: checksPass },
              { k: 'Route check', v: checks[8].passed ? 'No dead ends' : 'Dead ends found', ok: checks[8].passed },
              { k: 'Widths', v: checks[6].passed && checks[7].passed ? '390 to 1920 px passed' : 'Failing', ok: checks[6].passed && checks[7].passed },
              { k: 'Notes', v: `${selected.notes.length - openNotes.length} of ${selected.notes.length} resolved`, ok: openNotes.length === 0 },
              { k: 'References', v: DESIGN_SCREEN.refs, ok: true },
              { k: 'Approver', v: isApprover ? `${DESIGN_APPROVER}, design approver` : `Needs ${DESIGN_APPROVER}; you are ${user.name}`, ok: isApprover },
              { k: 'Second factor', v: 'Required now', ok: true },
            ].map((row) => (
              <li key={row.k}><span className={`v3-tick ${row.ok ? 'ok' : 'bad'}`} aria-hidden="true">{row.ok ? '✓' : '!'}</span>{row.k}<span className="v3-val">{row.v}</span></li>
            ))}
          </ul>
          <p className="muted small" style={{ margin: 0 }}>Agents cannot approve. Later changes need a change request. The baseline links to {DESIGN_SCREEN.figure} and {DESIGN_SCREEN.refs}.</p>
          <div className="btn-row">
            <button type="button" className="btn btn-secondary" onClick={() => setApproveOpen(false)}>Cancel</button>
            <button type="button" className="btn btn-secondary" onClick={askChanges} disabled={!editable}>Ask changes</button>
            <button type="button" className="btn btn-primary" disabled={!canApprove} title={approveReason} onClick={() => { setApproveOpen(false); setTwoFactor(true) }}>Approve with code</button>
          </div>
        </div>
      </Modal>
      <SecondFactorModal open={twoFactor} action={`Approve S45 ${selected.label} as the design baseline`} onClose={() => setTwoFactor(false)} onVerified={approve} />
    </Page>
  )
}
