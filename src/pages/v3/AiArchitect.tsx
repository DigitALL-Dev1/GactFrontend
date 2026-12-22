import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Modal, Page, Sparkle, askAi } from '../../components/ui'
import {
  ARCH_IDEAS, BOX, MODS, VIEW_W, architectFromBrd, diagramHeight, extraUsd, outsideDx1, parseArchChange,
  type Comp, type Diagram, type ModId,
} from '../../data/archDiagram'
import { currentBrdHtml, readBrd } from '../../data/screenGen'
import { useStore } from '../../state/store'
import '../../styles/screens.css'
import '../../styles/aiArch.css'

/* ---------- Diagram ---------- */
function anchor(a: Comp, b: Comp) {
  const ac = [a.x + BOX.w / 2, a.y + BOX.h / 2], bc = [b.x + BOX.w / 2, b.y + BOX.h / 2]
  const dx = bc[0] - ac[0], dy = bc[1] - ac[1]
  if (Math.abs(dx) > BOX.w * 0.75) {
    const s = Math.sign(dx)
    return { x1: ac[0] + (s * BOX.w) / 2, y1: ac[1], x2: bc[0] - (s * BOX.w) / 2, y2: bc[1], h: true }
  }
  const s = Math.sign(dy) || 1
  return { x1: ac[0], y1: ac[1] + (s * BOX.h) / 2, x2: bc[0], y2: bc[1] - (s * BOX.h) / 2, h: false }
}

function ArchDiagram({ diagram, highlight, selected, onSelect }: {
  diagram: Diagram; highlight: Set<string>; selected: string | null; onSelect: (id: string | null) => void
}) {
  const byId = new Map(diagram.comps.map((c) => [c.id, c]))
  const h = diagramHeight(diagram)
  return (
    <svg className="aa-diagram" viewBox={`0 0 ${VIEW_W} ${h}`} role="img" aria-label={`Architecture: ${diagram.comps.map((c) => c.name).join(', ')}`} onClick={() => onSelect(null)}>
      <defs>
        <marker id="aa-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#7d858d" />
        </marker>
      </defs>
      {diagram.zones.map((z) => (
        <g key={z.id} className={`aa-zone aa-zone-${z.tone}`}>
          <rect x={z.x} y={z.y} width={z.w} height={z.h} rx={14} />
          <text x={z.x + 12} y={z.y + 18}>{z.name}</text>
        </g>
      ))}
      {diagram.edges.map((e, i) => {
        const a = byId.get(e.from), b = byId.get(e.to)
        if (!a || !b) return null
        const p = anchor(a, b)
        const mx = (p.x1 + p.x2) / 2, my = (p.y1 + p.y2) / 2
        const d = p.h ? `M${p.x1},${p.y1} C${mx},${p.y1} ${mx},${p.y2} ${p.x2},${p.y2}` : `M${p.x1},${p.y1} C${p.x1},${my} ${p.x2},${my} ${p.x2},${p.y2}`
        const isNew = highlight.has(e.from) || highlight.has(e.to)
        const on = selected && (e.from === selected || e.to === selected)
        return (
          <g key={i} className={`aa-edge ${isNew ? 'new' : ''} ${on ? 'on' : ''}`}>
            <path d={d} markerEnd="url(#aa-arrow)" />
            {e.label && <text x={mx} y={my - 5} textAnchor="middle">{e.label}</text>}
          </g>
        )
      })}
      {diagram.comps.map((c) => (
        <g key={c.id} className={`aa-comp aa-kind-${c.kind ?? 'service'} ${highlight.has(c.id) ? 'new' : ''} ${selected === c.id ? 'sel' : ''} ${c.dx1 === false ? 'off' : ''}`}
          transform={`translate(${c.x},${c.y})`} tabIndex={0} role="button" aria-label={`${c.name}, ${c.tech}`}
          onClick={(e) => { e.stopPropagation(); onSelect(c.id) }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(c.id) } }}>
          <rect width={BOX.w} height={BOX.h} rx={c.kind === 'user' ? 29 : 10} />
          <text x={12} y={24} className="n">{c.name.length > 22 ? `${c.name.slice(0, 21)}…` : c.name}</text>
          <text x={12} y={43} className="t">{c.tech.length > 26 ? `${c.tech.slice(0, 25)}…` : c.tech}</text>
          {highlight.has(c.id) && <g transform={`translate(${BOX.w - 38},-9)`}><rect width={40} height={18} rx={9} className="tag" /><text x={20} y={13} textAnchor="middle" className="tag-t">NEW</text></g>}
          {c.dx1 === false && !highlight.has(c.id) && <g transform={`translate(${BOX.w - 52},-9)`}><rect width={54} height={18} rx={9} className="tag off" /><text x={27} y={13} textAnchor="middle" className="tag-t">NOT DX1</text></g>}
        </g>
      ))}
    </svg>
  )
}

/* ---------- Page ---------- */
interface Saved { brdHash: string; mods: ModId[]; approved: boolean }
const KEY = 'gact.arch.v2'
const load = (): Saved | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }

/** S11 AI architect: draws the architecture from the BRD; a person can change it with AI, then approve it (FR-ARC-09, 10). */
export default function AiArchitect() {
  const { log, toast, can, user, addDecision } = useStore()
  const brd = useMemo(() => readBrd(currentBrdHtml()), [])
  const [saved, setSavedState] = useState<Saved>(() => load() ?? { brdHash: brd.hash, mods: [], approved: false })
  const save = (s: Saved) => { setSavedState(s); localStorage.setItem(KEY, JSON.stringify(s)) }
  const [generating, setGenerating] = useState(false)
  const [comp, setComp] = useState<string | null>(null)
  const [prompt, setPrompt] = useState('')
  const [thinking, setThinking] = useState(false)
  const [proposal, setProposal] = useState<{ add: ModId[]; remove: ModId[]; notes: string[] } | null>(null)
  const [message, setMessage] = useState('')
  const [confirm, setConfirm] = useState(false)

  const brdChanged = saved.brdHash !== brd.hash
  const shownMods = proposal ? [...saved.mods.filter((m) => !proposal.remove.includes(m)), ...proposal.add] : saved.mods
  const diagram = useMemo(() => architectFromBrd(brd, shownMods), [brd, shownMods.join(',')])
  const highlight = useMemo(() => {
    if (!proposal) return new Set<string>()
    const old = new Set(architectFromBrd(brd, saved.mods).comps.map((c) => c.id))
    return new Set(diagram.comps.filter((c) => !old.has(c.id)).map((c) => c.id))
  }, [proposal, diagram, brd, saved.mods])
  const part = diagram.comps.find((c) => c.id === comp) ?? null
  const blockedBy = outsideDx1(saved.mods)

  const regenerate = () => {
    setGenerating(true)
    setProposal(null)
    setComp(null)
    window.setTimeout(() => {
      setGenerating(false)
      save({ brdHash: brd.hash, mods: [], approved: false })
      log('Drew the architecture from the BRD', `${brd.features.length} features, ${brd.roles.length} roles`)
      toast('Architecture drawn again from the BRD.')
    }, 1200)
  }

  const submit = (text = prompt) => {
    const q = text.trim()
    if (!q || thinking) return
    setThinking(true)
    setMessage('')
    window.setTimeout(() => {
      setThinking(false)
      const r = parseArchChange(q, saved.mods)
      if (r.add.length || r.remove.length) { setProposal({ add: r.add, remove: r.remove, notes: [...r.notes, ...r.unknown.map((u) => `Could not apply: "${u}"`)] }); return }
      setMessage(`${[...r.notes, ...r.unknown.map((u) => `I could not read "${u}" as a change.`)].join(' ')} Try adding or removing a cache, a standby, a second worker or search.`)
      askAi(`AI architect: ${q}`)
    }, 600)
  }

  const accept = () => {
    if (!proposal) return
    save({ ...saved, mods: shownMods, approved: false })
    log('Changed the architecture with AI', [...proposal.add.map((m) => `added ${MODS[m].label.toLowerCase()}`), ...proposal.remove.map((m) => `removed ${MODS[m].label.toLowerCase()}`)].join('; '))
    toast(saved.approved ? 'Architecture changed. It needs approving again.' : 'Architecture changed.')
    setProposal(null)
    setPrompt('')
  }

  let approveBlock = ''
  if (!can('edit')) approveBlock = `A ${user.role.toLowerCase()} cannot approve the architecture.`
  else if (generating) approveBlock = 'Wait for the drawing to finish.'
  else if (proposal) approveBlock = 'Accept or discard the AI change first.'
  else if (brdChanged) approveBlock = 'The BRD changed. Draw again first.'
  else if (blockedBy.length) approveBlock = `${blockedBy[0]}. Remove it first.`
  else if (saved.approved) approveBlock = 'Already approved.'

  const cost = extraUsd(shownMods)

  return (
    <Page
      code="S11"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'AI architect' }, { label: brd.product }]}
      title="AI architect"
      actions={{
        primary: { label: saved.approved ? 'Architecture approved' : 'Approve architecture', onClick: () => setConfirm(true), disabled: !!approveBlock, reason: approveBlock },
        secondary: [{ label: generating ? 'Drawing…' : 'Draw again from BRD', onClick: regenerate, disabled: generating, reason: 'Already drawing.' }],
      }}
      headerExtra={saved.approved ? <Badge tone="green">Approved</Badge> : <Badge tone="violet">Draft</Badge>}
    >
      <div className="aa-source">
        <Sparkle />
        <span>Drawn from <Link to="/define?doc=brd"><strong>{brd.product} BRD{brd.version && ` v${brd.version}`}</strong></Link>: {brd.features.length} features, {brd.roles.length} roles, {brd.processes.length} processes, on the DX1 stack.</span>
        {brdChanged && <span className="aa-changed">BRD changed since this was drawn <button className="btn btn-secondary btn-sm" onClick={regenerate} disabled={generating}>Draw again</button></span>}
        {!brdChanged && <span className="muted small aa-cost">Extra hosting: USD {cost} a month</span>}
      </div>

      <section className="canvas aa-canvas" aria-label="Architecture diagram">
        <div className="canvas-bar">
          <span className="canvas-title">{brd.product} architecture{proposal && <span className="aa-proposed-pill">Proposed change</span>}</span>
          <span className="canvas-hint">{proposal ? 'New parts shown in purple' : 'Click a part to see why it is there'}</span>
        </div>
        <div className={`aa-canvas-area ${generating ? 'drawing' : ''}`}>
          <ArchDiagram diagram={diagram} highlight={highlight} selected={comp} onSelect={setComp} />
          {generating && <div className="aa-drawing"><Sparkle /> Reading the BRD and drawing…</div>}
          {part && (
            <div className="aa-pop" role="dialog" aria-label={part.name}>
              <div className="row between"><strong>{part.name}</strong><button className="link-btn" aria-label="Close" onClick={() => setComp(null)}>×</button></div>
              <p className="small muted">{part.tech}</p>
              <p>{part.purpose}</p>
              <p className="small aa-from">Why: {part.from}</p>
              {part.dx1 === false && <Badge tone="red">Outside DX1</Badge>}
            </div>
          )}
        </div>
        <div className="aa-legend">
          <span><i className="k-user" /> People</span>
          <span><i className="k-service" /> Service</span>
          <span><i className="k-store" /> Data store</span>
          <span><i className="k-external" /> External</span>
          <span><i className="k-off" /> Outside DX1</span>
        </div>
      </section>

      <section className="aa-ai aa-ai-bar" aria-label="Change with AI">
        <form onSubmit={(e) => { e.preventDefault(); submit() }} className="aa-ai-form">
          <label htmlFor="aa-prompt" className="aa-ai-label"><Sparkle /> Change with AI</label>
          <input id="aa-prompt" className="input" value={prompt} disabled={!!proposal || thinking || generating}
            placeholder="For example: add a Redis cache and a warm standby" onChange={(e) => setPrompt(e.target.value)} />
          <button className="btn btn-ai" type="submit" disabled={!prompt.trim() || !!proposal || thinking || generating}>{thinking ? 'Thinking…' : 'Apply'}</button>
        </form>
        {!proposal && (
          <div className="chips idea-chips">
            {ARCH_IDEAS.map((t) => <button key={t} type="button" className="chip" disabled={thinking || generating} onClick={() => { setPrompt(t); submit(t) }}>{t}</button>)}
            {saved.mods.length > 0 && <button type="button" className="link-btn small" onClick={() => { save({ ...saved, mods: [], approved: false }); toast('AI changes removed.', 'blue') }}>Undo AI changes</button>}
          </div>
        )}
        {proposal && (
          <div className="aa-proposal-row" aria-live="polite">
            <div>
              {proposal.add.map((m) => <div key={m}>+ {MODS[m].label}{MODS[m].usd ? `, USD ${MODS[m].usd} a month` : ''}</div>)}
              {proposal.remove.map((m) => <div key={m}>− {MODS[m].label.replace(/^(Add|Run) /, '')}</div>)}
              {proposal.notes.map((n) => <div key={n} className="muted small">{n}</div>)}
              {outsideDx1(proposal.add).map((n) => <div key={n} className="disabled-reason">{n}.</div>)}
            </div>
            <div className="btn-row">
              <button className="btn btn-primary btn-sm" onClick={accept} disabled={!can('edit')}>Accept</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setProposal(null)}>Discard</button>
            </div>
          </div>
        )}
        {message && <p className="small">{message}</p>}
      </section>

      <Modal open={confirm} title="Approve this architecture?" onClose={() => setConfirm(false)}>
        <div className="stack">
          <p>{diagram.comps.filter((c) => c.zone === 'vps1').length} parts on VPS1, backups on VPS2{saved.mods.includes('standby') ? ' with a warm standby' : ''}. Extra hosting USD {extraUsd(saved.mods)} a month.</p>
          <p>Approving drafts the decision records and threat model for review before G2.</p>
          <div className="btn-row">
            <button className="btn btn-primary" onClick={() => {
              save({ ...saved, approved: true })
              setConfirm(false)
              log('Approved the architecture', `${brd.product}: ${diagram.comps.length} parts${saved.mods.length ? `, ${saved.mods.length} AI changes` : ''}`)
              addDecision({ decision: `Approve the ${brd.product} architecture`, options: 'Drawn from the BRD', review: 'G2' })
              toast(`Architecture approved by ${user.name}.`)
            }}>Approve</button>
            <button className="btn btn-secondary" onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        </div>
      </Modal>
    </Page>
  )
}
