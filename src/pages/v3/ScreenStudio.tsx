import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Page, Sparkle } from '../../components/ui'
import { SecondFactorModal } from '../../components/Decision'
import { useStore } from '../../state/store'
import {
  CHANGE_IDEAS, aiChange, currentBrdHtml, deadEnds, newScreen, planFromBrd, readBrd, screensForFeature,
  type El, type GenScreen, type ScreenSpec, type ScreenStatus,
} from '../../data/screenGen'
import '../../styles/screens.css'

const STORE_KEY = 'gact.screens.v4'
interface Saved { brdHash: string; syncedAt: string; screens: GenScreen[] }
const now = () => new Date().toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const STATUS_TONE: Record<ScreenStatus, 'grey' | 'blue' | 'violet' | 'green'> = { Planned: 'grey', Generated: 'blue', Changed: 'violet', Approved: 'green' }

/* ---------- Drawing a screen from its description ---------- */
function Element({ el, accent, desktop }: { el: El; accent: string; desktop: boolean }) {
  switch (el.t) {
    case 'header': return <div className="sr-header">{el.back && <span className="sr-back">‹</span>}<strong>{el.title}</strong></div>
    case 'search': return <div className="sr-search">⌕ {el.placeholder}</div>
    case 'stats': return <div className="sr-stats">{el.items.map((s) => <div key={s.label} className="sr-stat"><span>{s.label}</span><strong style={{ color: accent }}>{s.value}</strong></div>)}</div>
    case 'list': return <div className="sr-card"><div className="sr-card-title">{el.title}</div>{el.rows.map((r) => <div key={r} className="sr-row"><span>{r}</span><span className="sr-chev">›</span></div>)}</div>
    case 'form': return <div className="sr-card">{el.fields.map((f) => <div key={f} className="sr-field"><span>{f}</span><div className="sr-input" /></div>)}</div>
    case 'map': return (
      <div className="sr-map">
        <svg viewBox="0 0 200 110" preserveAspectRatio="none" aria-hidden="true"><path d="M10 60 L45 25 L90 32 L120 55 L160 48 L190 80 L150 100 L80 96 L30 88 Z" fill="#dcebe0" stroke="#9cc3a6" strokeWidth="1.5" /></svg>
        {Array.from({ length: Math.min(el.pins, 9) }, (_, i) => <span key={i} className="sr-pin" style={{ left: `${18 + ((i * 37) % 64)}%`, top: `${30 + ((i * 23) % 45)}%`, background: i % 4 === 3 ? '#d97706' : accent }} />)}
      </div>
    )
    case 'chart': return <div className="sr-card"><div className="sr-card-title">{el.title}</div><div className="sr-bars">{[40, 65, 50, 80, 72, 90].map((h, i) => <span key={i} style={{ height: `${h}%`, background: accent }} />)}</div></div>
    case 'button': return <div className="sr-button" style={{ background: accent }}>{el.label}</div>
    case 'tabs': return desktop ? null : <div className="sr-tabs">{el.items.map((t, i) => <span key={t} style={i === 0 ? { color: accent, fontWeight: 700 } : undefined}>{t}</span>)}</div>
    case 'banner': return <div className={`sr-banner ${el.tone}`}>{el.text}</div>
    case 'detail': return <div className="sr-card">{el.rows.map(([k, v]) => <div key={k} className="sr-row"><span className="sr-muted">{k}</span><strong>{v}</strong></div>)}</div>
    case 'voice': return <div className="sr-voice"><span className="sr-mic" style={{ background: accent }}>🎤</span><div className="sr-wave">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ height: `${20 + ((i * 47) % 70)}%`, background: accent }} />)}</div><span className="sr-muted">"Mary Kila, six members, Butibam"</span></div>
  }
}

export function ScreenRender({ spec, device }: { spec: ScreenSpec; device: 'phone' | 'desktop' }) {
  const desktop = device === 'desktop'
  const tabs = spec.elements.find((e) => e.t === 'tabs')
  const body = spec.elements.filter((e) => e.t !== 'tabs')
  return (
    <div className={`sr-frame ${desktop ? 'desktop' : 'phone'} ${spec.dark ? 'dark' : ''}`}>
      {desktop ? (
        <div className="sr-desk">
          <div className="sr-side" style={{ background: spec.dark ? '#0f1416' : undefined }}>
            <div className="sr-logo" style={{ color: spec.accent }}>Ples SMS</div>
            {(tabs && tabs.t === 'tabs' ? tabs.items : ['Dashboard', 'Records', 'Reports', 'Settings']).map((t, i) => <div key={t} className="sr-side-item" style={i === 0 ? { color: spec.accent, fontWeight: 700 } : undefined}>{t}</div>)}
          </div>
          <div className="sr-desk-body">{body.map((el, i) => <Element key={i} el={el} accent={spec.accent} desktop />)}</div>
        </div>
      ) : (
        <>
          <div className="sr-statusbar"><span>9:41</span><span>▮▮▮ 4G</span></div>
          <div className="sr-body">{body.map((el, i) => <Element key={i} el={el} accent={spec.accent} desktop={false} />)}</div>
          {tabs && <Element el={tabs} accent={spec.accent} desktop={false} />}
        </>
      )}
    </div>
  )
}

/** A screen scaled down to a thumbnail. */
function Thumb({ spec, device = 'phone' }: { spec: ScreenSpec; device?: 'phone' | 'desktop' }) {
  return <div className={`thumb ${device}`}><div className="thumb-inner"><ScreenRender spec={spec} device={device} /></div></div>
}

/* ---------- Page ---------- */
/** S18 Screen designer: screens planned from the BRD, generated as a set, changed with AI (FR-DEF-03, 06 to 08). */
export default function ScreenStudio() {
  const { log, toast, can, user, addDecision } = useStore()
  const [brdHtml] = useState(currentBrdHtml)
  const brd = useMemo(() => readBrd(brdHtml), [brdHtml])
  const plan = useMemo(() => planFromBrd(brd), [brd])

  const [saved, setSaved] = useState<Saved>(() => {
    try { const s = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null') as Saved | null; if (s?.screens?.length) return s } catch { /* fresh start */ }
    return { brdHash: brd.hash, syncedAt: now(), screens: plan.map(newScreen) }
  })
  useEffect(() => { localStorage.setItem(STORE_KEY, JSON.stringify(saved)) }, [saved])
  const screens = saved.screens

  const [generating, setGenerating] = useState<number | null>(null)
  const [filter, setFilter] = useState<'All' | 'Officer app' | 'Manager web'>('All')
  const [view, setView] = useState<'canvas' | 'grid'>(() => (localStorage.getItem('gact.screens.view') as 'canvas' | 'grid') || 'canvas')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  useEffect(() => { localStorage.setItem('gact.screens.view', view) }, [view])
  const [openId, setOpenId] = useState<string | null>(null)
  const [twoFactor, setTwoFactor] = useState(false)
  const stop = useRef(false)

  // Sync with the BRD: which screens it now needs that we do not have, and the reverse.
  const planIds = plan.map((p) => p.id)
  const toAdd = plan.filter((p) => !screens.some((s) => s.id === p.id))
  const toRemove = screens.filter((s) => !planIds.includes(s.id))
  const brdChanged = saved.brdHash !== brd.hash && (toAdd.length > 0 || toRemove.length > 0)

  function syncWithBrd() {
    const kept = screens.filter((s) => planIds.includes(s.id))
    const added = toAdd.map((p) => newScreen(p, 0))
    const ordered = planIds.map((id) => [...kept, ...added].find((s) => s.id === id)!).map((s, i) => ({ ...s, code: `P${String(i + 1).padStart(2, '0')}` }))
    setSaved({ brdHash: brd.hash, syncedAt: now(), screens: ordered })
    log('Synced screens with BRD', `${brd.product} BRD ${brd.version}: ${added.length} added, ${toRemove.length} removed`)
    toast(`Synced with the BRD: ${added.length} added, ${toRemove.length} removed.`)
  }

  const counts = {
    planned: screens.length,
    generated: screens.filter((s) => s.status !== 'Planned').length,
    changed: screens.filter((s) => s.history.length > 1).length,
    approved: screens.filter((s) => s.status === 'Approved').length,
  }
  // A feature is covered when every screen it needs has been generated.
  const isCovered = (name: string) => screensForFeature(name).every((id) => screens.some((s) => s.id === id && s.status !== 'Planned'))
  const coveredFeatures = brd.features.filter((f) => isCovered(f.name)).length
  const dead = deadEnds(screens)
  const pending = screens.filter((s) => s.status === 'Planned')

  async function generateAll() {
    const ids = pending.map((s) => s.id)
    if (!ids.length) return
    stop.current = false
    log('Started generating screens', `${ids.length} screens from ${brd.product} BRD ${brd.version}`)
    for (let i = 0; i < ids.length; i++) {
      if (stop.current) break
      setGenerating(i)
      await new Promise((r) => setTimeout(r, 350))
      setSaved((sv) => ({ ...sv, screens: sv.screens.map((s) => s.id === ids[i] ? { ...s, status: 'Generated', revision: 1, history: [{ r: 1, note: `Generated from ${s.source}`, at: now(), spec: s.spec }] } : s) }))
    }
    setGenerating(null)
    toast(stop.current ? 'Generation stopped.' : `${ids.length} screens generated.`)
    log('Generated screens', `${ids.length} screens, GX1X`)
  }

  function approveAll() {
    setSaved((sv) => ({ ...sv, screens: sv.screens.map((s) => ({ ...s, status: 'Approved' })) }))
    log('Approved screen set', `${screens.length} screens, ${brd.product}`)
    addDecision({ decision: `Approve ${brd.product} screen set, ${screens.length} screens`, options: 'Approve, return', review: 'PRD' })
    toast('Screen set approved. It is now the design baseline.')
  }

  const visible = screens.filter((s) => filter === 'All' || s.audience === filter)
  const open = screens.find((s) => s.id === openId) ?? null
  const updateScreen = (id: string, fn: (s: GenScreen) => GenScreen) => setSaved((sv) => ({ ...sv, screens: sv.screens.map((s) => (s.id === id ? fn(s) : s)) }))

  const allGenerated = pending.length === 0
  const approveBlock = !allGenerated ? 'Generate every screen first.' : dead.length ? 'Fix the dead ends first.' : counts.approved === screens.length ? 'Already approved.' : !can('approve') ? `Only the CEO approves the set. You are ${user.role}.` : ''

  return (
    <Page
      code="S18"
      crumbs={[{ label: 'Design and invest' }, { label: brd.product }, { label: 'Screens' }]}
      title={`Screen designer, ${brd.product}`}
      actions={{
        primary: pending.length
          ? { label: generating !== null ? `Generating ${generating + 1} of ${pending.length + generating}…` : `Generate all ${pending.length === screens.length ? '' : 'remaining '}screens`, onClick: generateAll, disabled: generating !== null }
          : { label: 'Approve screen set', onClick: () => setTwoFactor(true), disabled: !!approveBlock, reason: approveBlock },
        secondary: [{ label: 'Sync with BRD', onClick: syncWithBrd, disabled: !brdChanged && saved.brdHash === brd.hash }, { label: 'Screen history', to: '/design/history' }],
      }}
      keyFigures={[
        { label: 'Screens planned', value: counts.planned, tone: 'blue' },
        { label: 'Generated', value: `${counts.generated} of ${counts.planned}`, tone: counts.generated === counts.planned ? 'green' : 'amber' },
        { label: 'Changed by AI', value: counts.changed, tone: 'violet' },
        { label: 'Approved', value: counts.approved, tone: counts.approved === counts.planned ? 'green' : 'grey' },
        { label: 'BRD features covered', value: `${coveredFeatures} of ${brd.features.length}`, tone: coveredFeatures === brd.features.length ? 'green' : 'amber' },
      ]}
    >
      {/* Where the screens come from */}
      <section className="card brd-source">
        <div className="brd-source-head">
          <div>
            <h2 className="card-title">Source: {brd.product} BRD {brd.version && `V${brd.version}`}</h2>
            <p className="muted small">Synced {saved.syncedAt}. Each screen comes from a feature in the BRD's scope, USPs or processes.</p>
          </div>
          {brdChanged
            ? <span className="badge badge-amber">BRD changed: {toAdd.length} to add, {toRemove.length} to remove</span>
            : <span className="badge badge-green">In sync with the BRD</span>}
          <Link to="/define?doc=brd" className="link-btn">Open BRD</Link>
        </div>
        <div className="feature-chips">
          {brd.features.map((f) => {
            const done = isCovered(f.name)
            return <span key={f.name} className={`feature-chip ${done ? 'done' : ''}`} title={`From ${f.source}`}>{done ? '✓ ' : ''}{f.name}</span>
          })}
        </div>
        {brdChanged && (
          <div className="sync-diff">
            {toAdd.map((p) => <span key={p.id} className="badge badge-green">+ {p.name}</span>)}
            {toRemove.map((s) => <span key={s.id} className="badge badge-red">− {s.name}</span>)}
            <button className="btn btn-secondary btn-sm" onClick={syncWithBrd}>Sync now</button>
          </div>
        )}
      </section>

      {generating !== null && (
        <div className="gen-progress" role="status" aria-live="polite">
          <div className="row between"><span><Sparkle /> Generating <strong>{pending[0]?.name ?? 'screens'}</strong> from the BRD with GX1X components…</span><button className="btn btn-ghost btn-sm" onClick={() => { stop.current = true }}>Stop</button></div>
          <div className="ready-bar"><span style={{ width: `${(counts.generated / counts.planned) * 100}%` }} /></div>
        </div>
      )}

      <div className="gallery-head">
        <div className="seg static" role="tablist" aria-label="View">
          <button role="tab" aria-selected={view === 'canvas'} className={view === 'canvas' ? 'on' : ''} onClick={() => setView('canvas')}>Canvas</button>
          <button role="tab" aria-selected={view === 'grid'} className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}>Grid</button>
        </div>
        <div className="seg static" role="tablist" aria-label="Filter screens">
          {(['All', 'Officer app', 'Manager web'] as const).map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
              {f} <span className="muted">{f === 'All' ? screens.length : screens.filter((s) => s.audience === f).length}</span>
            </button>
          ))}
        </div>
        <span className={`badge badge-${dead.length ? 'red' : 'green'}`} title={dead.map((d) => `${d.from} → ${d.to}`).join(', ')}>
          {dead.length ? `${dead.length} dead ends` : 'Route check: no dead ends'}
        </span>
      </div>

      {view === 'canvas' ? (
        <ScreenCanvas
          title={`${brd.product} screens`}
          screens={visible}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpen={(id) => setOpenId(id)}
        />
      ) : (
      <div className="gallery">
        {visible.map((s) => (
          <button key={s.id} className={`screen-card ${s.status === 'Planned' ? 'planned' : ''}`} onClick={() => s.status !== 'Planned' && setOpenId(s.id)} disabled={s.status === 'Planned'} aria-label={`${s.code} ${s.name}, ${s.status}`}>
            <div className="screen-card-thumb">
              {s.status === 'Planned' ? <div className="thumb-empty"><span>Not generated yet</span></div> : <Thumb spec={s.spec} device={s.audience === 'Manager web' ? 'desktop' : 'phone'} />}
            </div>
            <div className="screen-card-meta">
              <div className="row between"><span className="code">{s.code}</span><Badge tone={STATUS_TONE[s.status]}>{s.status}</Badge></div>
              <strong>{s.name}</strong>
              <span className="muted small">{s.audience} · {s.revision ? `R${s.revision}` : 'No revision'}</span>
              <span className="muted small src">From {s.source}</span>
            </div>
          </button>
        ))}
      </div>
      )}

      {open && <ScreenPanel screen={open} onClose={() => setOpenId(null)} onUpdate={(fn) => updateScreen(open.id, fn)} />}

      <SecondFactorModal open={twoFactor} action={`Approve the ${brd.product} screen set, ${screens.length} screens`} onClose={() => setTwoFactor(false)} onVerified={() => { setTwoFactor(false); approveAll() }} />
    </Page>
  )
}

/* ---------- Canvas: every screen at full size on a pannable, zoomable board ---------- */
const FRAME = { phone: { w: 360, h: 760 }, desktop: { w: 1280, h: 800 } }
const GAP_X = 120
const GAP_Y = 170
const LABEL_H = 56

interface Placed { s: GenScreen; device: 'phone' | 'desktop'; x: number; y: number; w: number; h: number }

function layout(screens: GenScreen[]): { items: Placed[]; width: number; height: number } {
  const rows: { device: 'phone' | 'desktop'; list: GenScreen[] }[] = [
    { device: 'phone' as const, list: screens.filter((s) => s.audience === 'Officer app') },
    { device: 'desktop' as const, list: screens.filter((s) => s.audience === 'Manager web') },
  ].filter((r) => r.list.length)
  const items: Placed[] = []
  let y = 0
  let width = 0
  for (const r of rows) {
    const f = FRAME[r.device]
    let x = 0
    for (const s of r.list) { items.push({ s, device: r.device, x, y: y + LABEL_H, w: f.w, h: f.h }); x += f.w + GAP_X }
    width = Math.max(width, x - GAP_X)
    y += LABEL_H + f.h + GAP_Y
  }
  return { items, width, height: y - GAP_Y }
}

function ScreenCanvas({ title, screens, selectedId, onSelect, onOpen }: { title: string; screens: GenScreen[]; selectedId: string | null; onSelect: (id: string | null) => void; onOpen: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const { items, width, height } = useMemo(() => layout(screens), [screens])
  const [view, setView] = useState({ x: 40, y: 40, z: 0.25 })
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null)

  const fit = () => {
    const el = box.current
    if (!el || !width) return
    const pad = 60
    const z = Math.min(1, (el.clientWidth - pad * 2) / width, (el.clientHeight - pad * 2) / height)
    setView({ z, x: (el.clientWidth - width * z) / 2, y: Math.max(pad, (el.clientHeight - height * z) / 2) })
  }
  useEffect(() => { fit() }, [width, height]) // eslint-disable-line react-hooks/exhaustive-deps

  const zoomAt = (factor: number, cx?: number, cy?: number) => setView((v) => {
    const el = box.current!
    const px = cx ?? el.clientWidth / 2, py = cy ?? el.clientHeight / 2
    const z = Math.min(2, Math.max(0.08, v.z * factor))
    return { z, x: px - ((px - v.x) * z) / v.z, y: py - ((py - v.y) * z) / v.z }
  })

  // Wheel zooms toward the cursor; a non-passive listener lets us stop the page scrolling.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top)
      else setView((v) => ({ ...v, x: v.x - e.deltaX }))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="canvas" aria-label="Screens canvas">
      <div className="canvas-bar">
        <span className="canvas-title">☰ {title}</span>
        <span className="canvas-hint">Drag to move · scroll to zoom · double-click a screen to open it</span>
      </div>
      <div
        ref={box}
        className="canvas-area"
        onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false } }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true
          if (d.moved) setView((v) => ({ ...v, x: d.vx + e.clientX - d.x, y: d.vy + e.clientY - d.y }))
        }}
        onPointerUp={(e) => {
          const d = drag.current
          drag.current = null
          if (d && !d.moved) {
            const hit = (e.target as HTMLElement).closest('[data-screen]') as HTMLElement | null
            onSelect(hit?.dataset.screen ?? null)
          }
        }}
        onDoubleClick={(e) => { const hit = (e.target as HTMLElement).closest('[data-screen]') as HTMLElement | null; if (hit && hit.dataset.ready === '1') onOpen(hit.dataset.screen!) }}
      >
        <div className="canvas-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          {items.map(({ s, device, x, y, w, h }) => {
            const ready = s.status !== 'Planned'
            return (
              <div key={s.id} className="cv-item" style={{ left: x, top: y - LABEL_H, width: w }} data-screen={s.id} data-ready={ready ? '1' : '0'}>
                <div className="cv-label" style={{ fontSize: Math.min(40, Math.max(20, 11 / view.z)), width: w + GAP_X - 24 }}>
                  <span className="cv-icon">{device === 'phone' ? '▯' : '▭'}</span>
                  <span className="cv-name">{s.code} {s.name}</span>
                  {selectedId === s.id && ready && <button className="cv-open" style={{ fontSize: 'inherit' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => onOpen(s.id)}>Open ›</button>}
                </div>
                <div className={`cv-frame ${selectedId === s.id ? 'selected' : ''} ${ready ? '' : 'pending'}`} style={{ width: w, height: h }}>
                  {ready ? <ScreenRender spec={s.spec} device={device} /> : <div className="cv-pending"><span>Not generated yet</span></div>}
                </div>
              </div>
            )
          })}
        </div>
        <div className="canvas-zoom" onPointerDown={(e) => e.stopPropagation()}>
          <button aria-label="Zoom out" onClick={() => zoomAt(1 / 1.25)}>−</button>
          <button aria-label="Fit all screens" onClick={fit}>Fit</button>
          <button aria-label="Zoom in" onClick={() => zoomAt(1.25)}>+</button>
          <span className="zoom-pct">{Math.round(view.z * 100)}%</span>
        </div>
      </div>
    </section>
  )
}

/* ---------- One screen: preview, details and AI changes ---------- */
function ScreenPanel({ screen, onClose, onUpdate }: { screen: GenScreen; onClose: () => void; onUpdate: (fn: (s: GenScreen) => GenScreen) => void }) {
  const { log, toast } = useStore()
  const [device, setDevice] = useState<'phone' | 'desktop'>(screen.audience === 'Manager web' ? 'desktop' : 'phone')
  const [prompt, setPrompt] = useState('')
  const [proposal, setProposal] = useState<{ prompt: string; spec: ScreenSpec; changes: string[]; unknown: string[] } | null>(null)
  const [thinking, setThinking] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function ask(text: string) {
    if (!text.trim()) return
    setThinking(true)
    await new Promise((r) => setTimeout(r, 600))
    setProposal({ prompt: text.trim(), ...aiChange(screen.spec, text) })
    setThinking(false)
  }

  function accept() {
    if (!proposal) return
    const r = screen.revision + 1
    onUpdate((s) => ({ ...s, spec: proposal.spec, revision: r, status: 'Changed', history: [...s.history, { r, note: proposal.changes.join('; '), at: now(), spec: proposal.spec }] }))
    log('Accepted AI screen change', `${screen.code} ${screen.name} R${r}: ${proposal.changes.join('; ')}`)
    toast(`${screen.name} updated to R${r}.`, 'violet')
    setProposal(null)
    setPrompt('')
  }

  function restore(r: number) {
    const h = screen.history.find((x) => x.r === r)
    if (!h) return
    const next = screen.revision + 1
    onUpdate((s) => ({ ...s, spec: h.spec, revision: next, status: 'Changed', history: [...s.history, { r: next, note: `Restored R${r}`, at: now(), spec: h.spec }] }))
    log('Restored screen revision', `${screen.code} ${screen.name}: R${r} as R${next}`)
  }

  return (
    <div className="panel-overlay" onClick={onClose}>
      <aside className="screen-panel" role="dialog" aria-label={`${screen.code} ${screen.name}`} onClick={(e) => e.stopPropagation()}>
        <header className="sp-head">
          <div>
            <span className="code dark">{screen.code}</span> <strong className="sp-title">{screen.name}</strong> <Badge tone={STATUS_TONE[screen.status]}>{screen.status}</Badge>
            <p className="muted small">R{screen.revision} · {screen.audience} · from {screen.source}</p>
          </div>
          <div className="row">
            <div className="seg static" role="tablist" aria-label="Device">
              <button role="tab" aria-selected={device === 'phone'} className={device === 'phone' ? 'on' : ''} onClick={() => setDevice('phone')}>Phone</button>
              <button role="tab" aria-selected={device === 'desktop'} className={device === 'desktop' ? 'on' : ''} onClick={() => setDevice('desktop')}>Desktop</button>
            </div>
            <button className="tool" aria-label="Close" onClick={onClose}>×</button>
          </div>
        </header>

        <div className="sp-body">
          <div className="sp-preview">
            {proposal && proposal.changes.length ? (
              <div className="before-after">
                <div><span className="ba-label">Before, R{screen.revision}</span><div className={`ba-frame ${device}`}><ScreenRender spec={screen.spec} device={device} /></div></div>
                <div><span className="ba-label violet">After, AI proposal</span><div className={`ba-frame ${device} proposed`}><ScreenRender spec={proposal.spec} device={device} /></div></div>
              </div>
            ) : (
              <div className={`big-frame ${device}`}><ScreenRender spec={screen.spec} device={device} /></div>
            )}
          </div>

          <div className="sp-side">
            <section className="ai-panel">
              <h3 className="ai-title"><Sparkle /> Change with AI</h3>
              <form onSubmit={(e) => { e.preventDefault(); ask(prompt) }}>
                <label htmlFor="ai-change" className="sr-only">Describe the change</label>
                <textarea id="ai-change" className="input" rows={3} placeholder="Describe the change, for example: add a search bar and make it blue" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
                <div className="chips idea-chips">
                  {CHANGE_IDEAS.map((c) => <button type="button" key={c} className="badge badge-violet chip" onClick={() => { setPrompt(c); ask(c) }}>{c}</button>)}
                </div>
                <button className="btn btn-ai btn-sm" type="submit" disabled={thinking || !prompt.trim()}>{thinking ? 'Working…' : 'Apply with AI'}</button>
              </form>
              {proposal && (
                <div className="proposal">
                  {proposal.changes.length > 0 && (
                    <>
                      <p className="small"><strong>Proposed changes</strong></p>
                      <ul className="small">{proposal.changes.map((c) => <li key={c}>{c}</li>)}</ul>
                    </>
                  )}
                  {proposal.unknown.length > 0 && (
                    <p className="small proposal-unknown">I could not apply: {proposal.unknown.map((u) => `"${u}"`).join(', ')}. Try add or remove a search bar, map, chart, list, button, field, tabs or notice; rename the title; or change the colour.</p>
                  )}
                  <div className="row" style={{ gap: 8 }}>
                    {proposal.changes.length > 0 && <button className="btn btn-ai btn-sm" onClick={accept}>Accept, make R{screen.revision + 1}</button>}
                    <button className="btn btn-ghost btn-sm" onClick={() => setProposal(null)}>Discard</button>
                  </div>
                </div>
              )}
              <p className="muted small">Sample AI rules until an AI model is connected. Nothing changes until you accept.</p>
            </section>

            <section className="card sp-card">
              <h3 className="card-title">On this screen</h3>
              <ul className="list-plain small">
                {screen.spec.elements.map((e, i) => <li key={i} className="list-row"><span>{ELEMENT_NAME[e.t]}</span><span className="muted">{elementNote(e)}</span></li>)}
              </ul>
            </section>

            <section className="card sp-card">
              <h3 className="card-title">Revisions</h3>
              <ul className="list-plain small">
                {[...screen.history].reverse().map((h) => (
                  <li key={h.r} className="list-row">
                    <span><strong>R{h.r}</strong> {h.note}<br /><span className="muted">{h.at}</span></span>
                    {h.r !== screen.revision && <button className="link-btn" onClick={() => restore(h.r)}>Restore</button>}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </aside>
    </div>
  )
}

const ELEMENT_NAME: Record<El['t'], string> = { header: 'Title', search: 'Search bar', stats: 'Key figures', list: 'List', form: 'Form', map: 'Map', chart: 'Chart', button: 'Main button', tabs: 'Bottom tabs', banner: 'Notice', detail: 'Details', voice: 'Voice entry' }
function elementNote(e: El): string {
  switch (e.t) {
    case 'header': return e.title
    case 'button': return e.label
    case 'form': return `${e.fields.length} fields`
    case 'list': return e.title
    case 'chart': return e.title
    case 'stats': return `${e.items.length} figures`
    case 'tabs': return e.items.join(', ')
    case 'banner': return e.text
    case 'map': return `${e.pins} pins`
    default: return ''
  }
}
