import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { AiPanel, Badge, Page, Panel, type KeyFigure } from '../../components/ui'
import { canvasSeed, collaborators, palette, usePersisted, type ArchMode, type C4Level, type CanvasEl, type CanvasFlow, type ElKind } from '../../data/arch1'
import { useStore } from '../../state/store'
import '../../styles/arch1.css'

type Model = Record<C4Level, { els: CanvasEl[]; flows: CanvasFlow[] }>
type Tool = 'select' | 'connect' | 'boundary' | 'note'
const LEVELS: C4Level[] = ['Context', 'Container', 'Component', 'Code']
const ZOOMS = [0.75, 1, 1.25]
const LIBRARY_VERSION = 'v3.2'
const PATTERNS: Record<C4Level, string[]> = {
  Context: ['C4 system context'],
  Container: ['P-01 Modular monolith', 'P-07 Worker queue', 'P-11 Offline PWA'],
  Component: ['P-01 Modular monolith, module boundaries'],
  Code: [],
}

interface Suggestion { id: string; text: string; elId?: string; apply: (m: Model, level: C4Level) => Model }
interface Check { id: string; text: string; elId?: string }

const blankProps = (owner: string, kind: ElKind) => ({
  Technology: '', Responsibility: '', Scaling: '', 'Memory limit': kind === 'container' ? '' : 'n/a', NFRs: '', 'Data class': 'D2', Owner: owner, Decisions: '',
})

/** Point where the line from the centre of a toward b leaves a's rectangle. */
function edge(a: CanvasEl, b: CanvasEl) {
  const cx = a.x + a.w / 2, cy = a.y + a.h / 2
  const dx = b.x + b.w / 2 - cx, dy = b.y + b.h / 2 - cy
  if (dx === 0 && dy === 0) return [cx, cy] as const
  const s = Math.min(Math.abs(dx) > 0 ? a.w / 2 / Math.abs(dx) : Infinity, Math.abs(dy) > 0 ? a.h / 2 / Math.abs(dy) : Infinity)
  return [cx + dx * s, cy + dy * s] as const
}

function runChecks(view: { els: CanvasEl[]; flows: CanvasFlow[] }): Check[] {
  const out: Check[] = []
  view.els.forEach((e) => {
    if (e.kind === 'boundary' || e.kind === 'note') return
    if (!e.props.Owner?.trim()) out.push({ id: `own-${e.id}`, text: `${e.name} has no owner`, elId: e.id })
    if (e.kind === 'container' && !e.props['Memory limit']?.trim()) out.push({ id: `mem-${e.id}`, text: `${e.name} has no memory limit`, elId: e.id })
    if (!e.props.NFRs?.trim()) out.push({ id: `nfr-${e.id}`, text: `${e.name} is not linked to an NFR`, elId: e.id })
    if (!view.flows.some((f) => f.from === e.id || f.to === e.id)) out.push({ id: `iso-${e.id}`, text: `${e.name} has no flow in this view`, elId: e.id })
  })
  view.flows.forEach((f) => { if (!f.label.trim()) out.push({ id: `fl-${f.id}`, text: 'A flow has no label' }) })
  return out
}

/** S12 Architecture canvas: manual modelling at C4 levels, pattern palette, live collaborators, properties and AI suggestions (FR-ARC-02, 09). */
export default function ArchCanvas() {
  const { log, toast, can, user } = useStore()
  const [mode] = usePersisted<ArchMode>('mode', 'Hybrid')
  const [model, setModelState] = usePersisted<Model>('canvas', canvasSeed)
  const [version, setVersion] = usePersisted<number>('canvasVersion', 4)
  const [dirty, setDirty] = useState(false)
  const [history, setHistory] = useState<Model[]>([])
  const [level, setLevel] = useState<C4Level>('Container')
  const [tool, setTool] = useState<Tool>('select')
  const [zoom, setZoom] = useState(1)
  const [selectedId, setSelectedId] = useState<string | null>('workers')
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; x: number; y: number; moved: boolean } | null>(null)
  const [showSuggest, setShowSuggest] = useState(false)
  const [dismissed, setDismissed] = useState<string[]>([])
  const [validatedAt, setValidatedAt] = useState<string | null>(null)
  const [cursors, setCursors] = useState(() => collaborators.map((c, i) => ({ ...c, x: 260 + i * 180, y: 140 + i * 150 })))
  const canvasRef = useRef<HTMLDivElement>(null)
  const canEdit = can('edit')

  const view = model[level]
  const others = collaborators.filter((c) => c.initials !== user.initials)
  const selected = view.els.find((e) => e.id === selectedId) ?? null
  const checks = useMemo(() => runChecks(view), [view])
  const totalEls = LEVELS.reduce((s, l) => s + model[l].els.filter((e) => e.kind !== 'note' && e.kind !== 'boundary').length, 0)
  const practices = [
    { name: 'Every element has an owner', ok: !checks.some((c) => c.id.startsWith('own-')) },
    { name: 'Every flow is labelled', ok: !checks.some((c) => c.id.startsWith('fl-')) },
    { name: 'Every element links to an NFR', ok: !checks.some((c) => c.id.startsWith('nfr-')) },
    { name: 'Containers have resource limits', ok: !checks.some((c) => c.id.startsWith('mem-')) },
  ]
  const practicesMet = practices.filter((p) => p.ok).length

  const commit = (next: Model, action: string, object: string) => {
    setHistory((h) => [...h.slice(-29), model])
    setModelState(next)
    setDirty(true)
    log(action, object)
  }
  const updateView = (fn: (v: Model[C4Level]) => Model[C4Level]) => ({ ...model, [level]: fn(model[level]) })

  // Live collaborators: their cursors move between elements; a person, never AI, makes their edits.
  useEffect(() => {
    const t = window.setInterval(() => {
      setCursors((cs) => cs.map((c) => {
        const els = model[level].els.filter((e) => e.kind !== 'boundary')
        const target = els[Math.floor(Math.random() * els.length)]
        return target ? { ...c, x: target.x + target.w * 0.6, y: target.y + target.h + 6, on: target.name } : c
      }))
    }, 2600)
    return () => window.clearInterval(t)
  }, [model, level])

  // Suggestions: AI proposes, the architect applies. Nothing changes until Apply is pressed.
  const suggestions: Suggestion[] = useMemo(() => {
    const out: Suggestion[] = []
    view.els.forEach((e) => {
      if (e.kind === 'container' && !e.props['Memory limit']?.trim()) {
        out.push({
          id: `mem-${e.id}`, elId: e.id, text: `${e.name}: memory limit 1 GB, restart on failure. The soak test showed growth.`,
          apply: (m, l) => ({ ...m, [l]: { ...m[l], els: m[l].els.map((x) => (x.id === e.id ? { ...x, props: { ...x.props, 'Memory limit': '1 GB, restart on failure' } } : x)) } }),
        })
      }
      if (e.kind !== 'boundary' && e.kind !== 'note' && !e.props.Owner?.trim()) {
        out.push({ id: `own-${e.id}`, elId: e.id, text: `${e.name}: owner Zain Israr, who owns the other application containers.`, apply: (m, l) => ({ ...m, [l]: { ...m[l], els: m[l].els.map((x) => (x.id === e.id ? { ...x, props: { ...x.props, Owner: 'Zain Israr' } } : x)) } }) })
      }
    })
    if (level === 'Container' && view.els.some((e) => e.id === 'workers') && !view.els.some((e) => e.name === 'Redis')) {
      out.push({
        id: 'add-redis', text: 'Add Redis as the job queue between API and Workers (pattern P-07, library ' + LIBRARY_VERSION + ').',
        apply: (m, l) => ({
          ...m, [l]: {
            els: [...m[l].els, { id: 'redis', name: 'Redis', tech: 'Job queue, cache', kind: 'store', x: 40, y: 200, w: 110, h: 44, props: { Technology: 'Redis 7', Responsibility: 'Job queue', Scaling: 'Single node', 'Memory limit': 'n/a', NFRs: 'NFR-009', 'Data class': 'D2', Owner: 'Janet James', Decisions: 'ADR-004' } }],
            flows: [...m[l].flows, { id: `fr-${Date.now()}`, from: 'api', to: 'redis', label: 'enqueue' }],
          },
        }),
      })
    }
    if (level === 'Container' && view.els.some((e) => e.id === 'sentry') && !view.flows.some((f) => f.to === 'sentry')) {
      out.push({
        id: 'flow-sentry', elId: 'sentry', text: 'Connect API to Sentry with an "errors, HTTPS" flow; NFR-043 depends on it.',
        apply: (m, l) => ({ ...m, [l]: { ...m[l], flows: [...m[l].flows, { id: `fs-${Date.now()}`, from: 'api', to: 'sentry', label: 'errors, HTTPS' }] } }),
      })
    }
    return out.filter((s) => !dismissed.includes(s.id))
  }, [view, level, dismissed])
  const forSelected = suggestions.filter((s) => s.elId && s.elId === selectedId)

  const applySuggestion = (s: Suggestion) => {
    if (!canEdit) return
    commit(s.apply(model, level), 'Applied AI suggestion', `${level} view: ${s.text}`)
    toast('Suggestion applied by you. Undo is available.', 'violet')
  }

  const pos = (clientX: number, clientY: number) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: (clientX - r.left + canvasRef.current!.scrollLeft) / zoom, y: (clientY - r.top + canvasRef.current!.scrollTop) / zoom }
  }

  const addElement = (name: string, kind: ElKind, tech: string, x: number, y: number) => {
    if (!canEdit) { toast('You cannot edit this model.', 'red'); return }
    const size = kind === 'boundary' ? { w: 260, h: 160 } : kind === 'note' ? { w: 150, h: 54 } : { w: 140, h: 50 }
    const el: CanvasEl = { id: `${kind}-${Date.now().toString(36)}`, name, tech, kind, x: Math.max(0, Math.round(x - size.w / 2)), y: Math.max(0, Math.round(y - size.h / 2)), ...size, props: blankProps(user.name, kind) }
    commit(updateView((v) => ({ ...v, els: [...v.els, el] })), 'Added architecture element', `${name} on ${level} view`)
    setSelectedId(el.id)
  }

  const onElPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, el: CanvasEl) => {
    e.stopPropagation()
    if (tool === 'connect') {
      if (!connectFrom) { setConnectFrom(el.id); return }
      if (connectFrom === el.id) { setConnectFrom(null); return }
      const from = view.els.find((x) => x.id === connectFrom)
      const label = window.prompt(`Label for the flow from ${from?.name} to ${el.name}`, 'HTTPS') ?? ''
      if (canEdit) commit(updateView((v) => ({ ...v, flows: [...v.flows, { id: `f-${Date.now().toString(36)}`, from: connectFrom, to: el.id, label }] })), 'Added architecture flow', `${from?.name} to ${el.name}${label ? `, ${label}` : ''}`)
      setConnectFrom(null)
      return
    }
    setSelectedId(el.id)
    if (!canEdit) return
    const p = pos(e.clientX, e.clientY)
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ id: el.id, dx: p.x - el.x, dy: p.y - el.y, x: el.x, y: el.y, moved: false })
  }
  const onElPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag) return
    const p = pos(e.clientX, e.clientY)
    const x = Math.max(0, Math.round(p.x - drag.dx)), y = Math.max(0, Math.round(p.y - drag.dy))
    const el = view.els.find((v) => v.id === drag.id)
    setDrag({ ...drag, x, y, moved: drag.moved || (!!el && (Math.abs(x - el.x) > 2 || Math.abs(y - el.y) > 2)) })
  }
  const onElPointerUp = () => {
    if (!drag) return
    if (drag.moved) {
      const el = view.els.find((v) => v.id === drag.id)
      commit(updateView((v) => ({ ...v, els: v.els.map((x) => (x.id === drag.id ? { ...x, x: drag.x, y: drag.y } : x)) })), 'Moved architecture element', `${el?.name} on ${level} view`)
    }
    setDrag(null)
  }
  const onElKey = (e: KeyboardEvent<HTMLButtonElement>, el: CanvasEl) => {
    const step = e.shiftKey ? 40 : 10
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (moves[e.key] && canEdit) {
      e.preventDefault()
      const [dx, dy] = moves[e.key]
      commit(updateView((v) => ({ ...v, els: v.els.map((x) => (x.id === el.id ? { ...x, x: Math.max(0, x.x + dx), y: Math.max(0, x.y + dy) } : x)) })), 'Moved architecture element', `${el.name} on ${level} view`)
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && canEdit) {
      e.preventDefault()
      commit(updateView((v) => ({ els: v.els.filter((x) => x.id !== el.id), flows: v.flows.filter((f) => f.from !== el.id && f.to !== el.id) })), 'Removed architecture element', `${el.name} from ${level} view`)
      setSelectedId(null)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setSelectedId(el.id)
    }
  }

  const onCanvasClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (tool === 'boundary' || tool === 'note') {
      const p = pos(e.clientX, e.clientY)
      addElement(tool === 'boundary' ? 'Trust boundary' : 'Note', tool, tool === 'note' ? 'Note' : '', p.x, p.y)
      setTool('select')
      return
    }
    setSelectedId(null)
    setConnectFrom(null)
  }
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const raw = e.dataTransfer.getData('application/x-gact-palette')
    if (!raw) return
    const item = JSON.parse(raw) as { name: string; kind: ElKind; tech: string }
    const p = pos(e.clientX, e.clientY)
    addElement(item.name, item.kind, item.tech, p.x, p.y)
  }

  const undo = () => {
    const prev = history[history.length - 1]
    if (!prev) return
    setHistory(history.slice(0, -1))
    setModelState(prev)
    log('Undid canvas change', `${level} view`)
  }

  const setProp = (key: string, val: string) => {
    if (!selected) return
    setModelState(updateView((v) => ({ ...v, els: v.els.map((x) => (x.id === selected.id ? (key === '__name' ? { ...x, name: val } : key === '__tech' ? { ...x, tech: val } : { ...x, props: { ...x.props, [key]: val } }) : x)) })))
    setDirty(true)
  }

  const shown = (el: CanvasEl) => (drag && drag.id === el.id ? { ...el, x: drag.x, y: drag.y } : el)
  const byId = (id: string) => { const e = view.els.find((x) => x.id === id); return e ? shown(e) : undefined }
  const ordered = [...view.els.filter((e) => e.kind === 'boundary'), ...view.els.filter((e) => e.kind !== 'boundary')]
  const warnIds = new Set(checks.map((c) => c.elId).filter(Boolean) as string[])

  const keyFigures: KeyFigure[] = [
    { label: 'Level', value: level, tone: 'blue' },
    { label: 'Elements', value: totalEls, tone: 'green', trend: `${view.els.length} in this view, all C4 levels counted` },
    {
      label: 'Live checks', value: checks.length ? `${checks.length} warning${checks.length === 1 ? '' : 's'}` : 'All pass', tone: checks.length ? 'amber' : 'green',
      why: checks.length ? {
        reasons: checks.map((c) => c.text),
        facts: [{ fact: `${view.els.length} elements and ${view.flows.length} flows in the ${level.toLowerCase()} view`, source: `Model V0.${version}` }],
        rationale: 'Live checks run on every change. Warnings do not stop editing but block Submit for G2 on S17.',
        validation: 'AI suggestions beside the canvas fix most of these; each needs Apply.',
      } : undefined,
    },
    { label: 'Editors', value: `${others.length + 1} live`, tone: 'green', trend: others.map((o) => o.name).join(', ') },
    { label: 'Version', value: `V0.${version}${dirty ? ' + changes' : ''}`, tone: dirty ? 'amber' : 'green' },
  ]

  return (
    <Page
      code="S12"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'Canvas' }, { label: `GACT 2.0, ${level.toLowerCase()} level` }]}
      title="Architecture canvas"
      actions={{
        primary: {
          label: 'Save version', disabled: !dirty || !canEdit, reason: !canEdit ? 'You cannot edit this model.' : `No changes since V0.${version}.`,
          onClick: () => { const v = version + 1; setVersion(v); setDirty(false); log('Saved architecture version', `GACT 2.0 model V0.${v}, ${totalEls} elements`); toast(`Version V0.${v} saved. Earlier versions stay readable.`) },
        },
        secondary: [
          { label: showSuggest ? 'Hide AI suggestions' : 'AI suggest', onClick: () => { setShowSuggest(!showSuggest); if (!showSuggest) log('Asked AI for canvas suggestions', `${level} view, ${suggestions.length} suggestions`) } },
          {
            label: 'Validate', onClick: () => {
              const t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
              setValidatedAt(t)
              log('Validated architecture view', `${level} view: ${checks.length} warnings`)
              toast(checks.length ? `${checks.length} warning${checks.length === 1 ? '' : 's'} in the ${level.toLowerCase()} view.` : 'All checks pass.', checks.length ? 'blue' : 'green')
            },
          },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        suggestions.some((s) => s.id === 'mem-workers') ? 'Workers have no memory limit; the soak test showed growth. Set 1 GB and a restart policy.' : 'Every container has a memory limit.',
        'Drag from the palette onto the canvas, or select an item and press Enter to add it. Arrow keys move the selected element.',
        mode === 'Manual' ? 'Manual mode: AI only checks and suggests. Nothing changes until you press Apply.' : `${mode} mode: switch to Manual on S09 at any time without losing this model.`,
      ]}
    >
      <div className="a1-g-canvas">
        <Panel title="Palette" id="canvas-palette">
          {palette.map((g) => (
            <div key={g.group}>
              <div className="a1-palette-group">{g.group}</div>
              {g.items.map((it) => (
                <button
                  key={it.name}
                  className="a1-palette-item"
                  draggable={canEdit}
                  onDragStart={(e) => e.dataTransfer.setData('application/x-gact-palette', JSON.stringify(it))}
                  onClick={() => addElement(it.name, it.kind, it.tech, 380, 220)}
                  aria-label={`Add ${it.name}${it.pattern ? `, pattern ${it.pattern}` : ''} to the canvas`}
                >
                  <span className="a1-grip" aria-hidden="true">⠿</span>{it.name}
                </button>
              ))}
            </div>
          ))}
          <p className="a1-hint">Library {LIBRARY_VERSION}. Library changes need the IT and Digital Head and CEO approval.</p>
        </Panel>

        <Panel
          title={`GACT 2.0, ${level.toLowerCase()} view, V0.${version}`}
          id="canvas-main"
          badge={<span className="row" style={{ gap: 8 }}>
            <span className="a1-presence" aria-label={`Editing now: ${others.map((o) => o.name).join(', ')} and you`}>
              {others.map((o) => <span key={o.initials} className="a1-av" style={{ borderColor: o.color, color: o.color }} title={`${o.name}, on ${o.on}`}>{o.initials}</span>)}
            </span>
            <Badge tone={mode === 'Manual' ? 'blue' : 'violet'}>{mode === 'Manual' ? 'Manual editing' : `${mode} editing`}</Badge>
          </span>}
        >
          <div className="a1-toolbar" role="toolbar" aria-label="Canvas tools">
            {LEVELS.map((l) => (
              <button key={l} className="a1-tool" aria-pressed={level === l} onClick={() => { setLevel(l); setSelectedId(null); setConnectFrom(null) }}>{l}</button>
            ))}
            <span className="a1-sep" aria-hidden="true" />
            {(['select', 'connect', 'boundary', 'note'] as Tool[]).map((t) => (
              <button key={t} className="a1-tool" aria-pressed={tool === t} disabled={t !== 'select' && !canEdit} onClick={() => { setTool(t); setConnectFrom(null) }}>{t[0].toUpperCase() + t.slice(1)}</button>
            ))}
            <button className="a1-tool" onClick={undo} disabled={!history.length}>Undo</button>
            <button className="a1-tool" onClick={() => setZoom(ZOOMS[(ZOOMS.indexOf(zoom) + 1) % ZOOMS.length])} aria-label={`Zoom ${Math.round(zoom * 100)} per cent, change`}>{Math.round(zoom * 100)}%</button>
          </div>
          {tool === 'connect' && <p className="small muted" role="status">{connectFrom ? `From ${view.els.find((e) => e.id === connectFrom)?.name}: now select the target element.` : 'Select the element the flow starts from.'}</p>}
          {(tool === 'boundary' || tool === 'note') && <p className="small muted" role="status">Click on the canvas to place the {tool === 'boundary' ? 'trust boundary' : 'note'}.</p>}

          <div className="a1-canvas" ref={canvasRef} onClick={onCanvasClick} onDragOver={(e) => e.preventDefault()} onDrop={onDrop} aria-label={`${level} view canvas with ${view.els.length} elements and ${view.flows.length} flows`}>
            <div className="a1-canvas-inner" style={{ transform: `scale(${zoom})`, width: 760, height: 440 }}>
              <svg className="a1-flows" aria-hidden="true">
                <defs>
                  <marker id="a1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0,0 L10,5 L0,10 z" fill="#6b7671" />
                  </marker>
                </defs>
                {view.flows.map((f) => {
                  const a = byId(f.from), b = byId(f.to)
                  if (!a || !b) return null
                  const [x1, y1] = edge(a, b)
                  const [x2, y2] = edge(b, a)
                  return (
                    <g key={f.id}>
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#6b7671" strokeWidth={1.4} markerEnd="url(#a1-arrow)" />
                      {f.label && <text x={(x1 + x2) / 2 + 4} y={(y1 + y2) / 2 - 4}>{f.label}</text>}
                    </g>
                  )
                })}
              </svg>
              {ordered.map((raw) => {
                const el = shown(raw)
                return (
                  <button
                    key={el.id}
                    type="button"
                    className={`a1-el k-${el.kind} ${selectedId === el.id ? 'selected' : ''} ${connectFrom === el.id ? 'connect-from' : ''}`}
                    style={{ left: el.x, top: el.y, width: el.w, height: el.h, zIndex: el.kind === 'boundary' ? 0 : 1 }}
                    onPointerDown={(e) => onElPointerDown(e, raw)}
                    onPointerMove={onElPointerMove}
                    onPointerUp={onElPointerUp}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => onElKey(e, raw)}
                    aria-pressed={selectedId === el.id}
                    aria-label={`${el.name}${el.tech ? `, ${el.tech}` : ''}${warnIds.has(el.id) ? ', has a warning' : ''}`}
                  >
                    <strong>{el.name}</strong>
                    {el.tech && <span>{el.tech}</span>}
                    {warnIds.has(el.id) && <span className="a1-warn" aria-hidden="true">!</span>}
                  </button>
                )
              })}
              {others.map((o) => {
                const c = cursors.find((x) => x.initials === o.initials)
                if (!c) return null
                return (
                  <div key={o.initials} className="a1-collab" style={{ left: c.x, top: c.y, color: o.color, zIndex: 3 }} aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 16 16"><path d="M1 1 L14 7 L8 8.5 L6 15 Z" fill={o.color} /></svg>
                    <span style={{ marginLeft: 10 }}>{o.initials}</span>
                  </div>
                )
              })}
            </div>
          </div>
          <p className="a1-hint">Drag from the palette; connect to add a flow; every element keeps its inputs, NFRs and decisions.</p>
        </Panel>

        <div className="stack">
          <Panel title={selected ? `Properties: ${selected.name}` : 'Properties'} id="canvas-props">
            {selected ? (
              <>
                <table className="a1-props">
                  <tbody>
                    <tr><th scope="row"><label htmlFor="pp-name">Name</label></th><td><input id="pp-name" value={selected.name} disabled={!canEdit} onFocus={() => setHistory((h) => [...h.slice(-29), model])} onChange={(e) => setProp('__name', e.target.value)} onBlur={() => log('Edited element property', `${selected.name}: name`)} /></td></tr>
                    {selected.kind !== 'boundary' && selected.kind !== 'note' && Object.entries(selected.props).map(([k, v]) => {
                      const unset = !v.trim()
                      const id = `pp-${k.replace(/\s/g, '-')}`
                      return (
                        <tr key={k}>
                          <th scope="row"><label htmlFor={id}>{k}</label></th>
                          <td><input id={id} className={unset ? 'unset' : ''} value={v} placeholder="Not set" disabled={!canEdit}
                            onFocus={() => setHistory((h) => [...h.slice(-29), model])}
                            onChange={(e) => setProp(k, e.target.value)}
                            onBlur={() => log('Edited element property', `${selected.name}: ${k} = ${v || 'not set'}`)} /></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {selected.kind !== 'boundary' && selected.kind !== 'note' && (
                  <p className="a1-hint">Inputs that shaped it: {selected.props.NFRs || 'no NFR yet'}{selected.props.Decisions ? `; ${selected.props.Decisions}` : ''}; data class {selected.props['Data class'] || 'not set'}.</p>
                )}
                {forSelected.map((s) => (
                  <div key={s.id} className="a1-mt">
                    <AiPanel title="Suggestion" onConfirm={canEdit ? () => applySuggestion(s) : undefined} confirmLabel="Apply" onDismiss={() => { setDismissed([...dismissed, s.id]); log('Dismissed AI suggestion', s.text) }}>
                      <p className="small">{s.text}</p>
                    </AiPanel>
                  </div>
                ))}
              </>
            ) : <p className="muted small">Select an element to see and edit its properties, NFRs and decisions.</p>}
          </Panel>

          {showSuggest && (
            <AiPanel title={`AI suggestions for the ${level.toLowerCase()} view (${suggestions.length})`} onDismiss={() => setShowSuggest(false)}>
              {suggestions.length ? (
                <ul className="list-plain">
                  {suggestions.map((s) => (
                    <li key={s.id} className="a1-row">
                      <span className="a1-grow small">{s.text}</span>
                      <button className="btn btn-ai btn-sm" disabled={!canEdit} onClick={() => applySuggestion(s)}>Apply</button>
                    </li>
                  ))}
                </ul>
              ) : <p className="small">No suggestions for this view.</p>}
              <p className="muted small" style={{ marginTop: 6 }}>AI never changes the model unless you press Apply.</p>
            </AiPanel>
          )}

          <Panel title="Live checks" id="canvas-checks" sub={validatedAt ? `Validated ${validatedAt}` : 'Run on every change'} badge={<Badge tone={checks.length ? 'amber' : 'green'}>{checks.length ? `${checks.length} warnings` : 'Pass'}</Badge>}>
            <ul className="list-plain">
              {checks.length === 0 && <li className="a1-row small">All checks pass.</li>}
              {checks.map((c) => (
                <li key={c.id} className="a1-row">
                  <span className="small a1-grow">{c.text}</span>
                  {c.elId && <button className="btn btn-secondary btn-sm" onClick={() => setSelectedId(c.elId!)}>Show</button>}
                </li>
              ))}
            </ul>
            <div className="a1-palette-group">Patterns and practices, library {LIBRARY_VERSION}</div>
            <p className="small">{PATTERNS[level].length ? PATTERNS[level].join('; ') : 'No library pattern applied'}</p>
            <ul className="list-plain">
              {practices.map((p) => <li key={p.name} className="a1-row small"><span>{p.name}</span><Badge tone={p.ok ? 'green' : 'amber'}>{p.ok ? 'Met' : 'Not met'}</Badge></li>)}
            </ul>
            {practicesMet === 0 && <p className="disabled-reason">This view meets none of the required practices.</p>}
          </Panel>
        </div>
      </div>
    </Page>
  )
}
