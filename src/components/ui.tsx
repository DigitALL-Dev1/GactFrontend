import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import type { Tone } from '../data/mock'
import { screenByCode, screenByPath } from '../data/screens'
import { useStore } from '../state/store'
import { askAi, gcomTake as gcomTakeBus, setPageActions, type PageAction, type PageActions } from '../state/shellBus'
export { askAi, gcomTake } from '../state/shellBus'
export type { PageAction, PageActions } from '../state/shellBus'

export function Badge({ tone = 'grey', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function Card({ title, children, className = '', actions, id }: { title?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode; id?: string }) {
  // A titled card is a GX1X panel with Minimise, Maximise and Hide.
  if (title) return <Panel title={title} className={className} actions={actions} id={id}>{children}</Panel>
  return (
    <section className={`card ${className}`}>
      {actions && <header className="card-head">{actions}</header>}
      {children}
    </section>
  )
}

type PanelState = 'open' | 'min' | 'max' | 'hidden'
function usePanelState(key: string): [PanelState, (s: PanelState) => void] {
  const storageKey = `gact.panel.${key}`
  const [state, setState] = useState<PanelState>(() => (localStorage.getItem(storageKey) as PanelState) || 'open')
  const set = (s: PanelState) => {
    setState(s)
    if (s === 'max') return
    localStorage.setItem(storageKey, s)
  }
  return [state, set]
}

/** GX1X panel: Minimise, Maximise (until Esc) and Hide (leaves a Restore chip). Layout is saved per person and screen. */
export function Panel({ title, sub, badge, children, className = '', actions, id }: {
  title: ReactNode; sub?: ReactNode; badge?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode; id?: string
}) {
  const { pathname } = useLocation()
  const { user } = useStore()
  const label = typeof title === 'string' ? title : id ?? 'panel'
  const [state, setState] = usePanelState(`${user.id}|${pathname}|${id ?? label}`)

  useEffect(() => {
    if (state !== 'max') return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setState('open') }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state, setState])

  if (state === 'hidden') {
    return <button className="restore-chip" onClick={() => setState('open')}>Restore {label}</button>
  }
  return (
    <section className={`card panel ${className} ${state === 'max' ? 'panel-max' : ''} ${state === 'min' ? 'panel-min' : ''}`} aria-label={label}>
      <header className="card-head">
        <div className="panel-title">
          <h2 className="card-title">{title}</h2>
          {sub && <span className="muted small">{sub}</span>}
          {state === 'min' && <span className="muted small">Minimised</span>}
        </div>
        <div className="panel-tools">
          {badge}
          {state !== 'min' && actions}
          <button className="tool" aria-label={state === 'min' ? `Restore ${label}` : `Minimise ${label}`} title={state === 'min' ? 'Restore' : 'Minimise'} onClick={() => setState(state === 'min' ? 'open' : 'min')}>{state === 'min' ? '❐' : '–'}</button>
          <button className="tool" aria-label={state === 'max' ? `Restore ${label}` : `Maximise ${label}`} title={state === 'max' ? 'Restore (Esc)' : 'Maximise'} onClick={() => setState(state === 'max' ? 'open' : 'max')}>{state === 'max' ? '❐' : '□'}</button>
          <button className="tool" aria-label={`Hide ${label}`} title="Hide" onClick={() => setState('hidden')}>⊘</button>
        </div>
      </header>
      {state !== 'min' && children}
    </section>
  )
}

export function Stat({ label, value, badge, tone = 'green', to }: { label: string; value: ReactNode; badge?: ReactNode; tone?: Tone; to?: string }) {
  const inner = (
    <>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {badge && <Badge tone={tone}>{badge}</Badge>}
    </>
  )
  return to ? (
    <Link to={to} className="card stat stat-link">{inner}</Link>
  ) : (
    <div className="card stat">{inner}</div>
  )
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 && ' / '}
          {it.to ? <Link to={it.to}>{it.label}</Link> : it.label}
        </span>
      ))}
    </nav>
  )
}

/** Screen code, BRD and PRD references and track badge under every title (GX1X shell V3). */
export function ScreenRefs({ code }: { code?: string }) {
  const { pathname } = useLocation()
  const { track } = useStore()
  const screen = code ? screenByCode(code) : screenByPath(pathname)
  if (!screen) return null
  return (
    <div className="refs" aria-label="Screen references">
      <span className="ref">{screen.code}</span>
      {screen.refs.map((r) => <span key={r} className="ref">{r}</span>)}
      {track && <Badge tone={track === 'Express' ? 'blue' : 'green'}>{track} track</Badge>}
    </div>
  )
}

export function PageHeader({ crumbs, title, children, code }: { crumbs: { label: string; to?: string }[]; title: string; children?: ReactNode; code?: string }) {
  const { toast } = useStore()
  return (
    <div className="page-header">
      <Breadcrumb items={[{ label: 'GACT', to: '/' }, ...crumbs]} />
      <div className="page-title-row">
        <h1 className="page-title">{title}</h1>
        {children}
        <button className="btn btn-secondary btn-sm share-btn" onClick={() => { navigator.clipboard?.writeText(location.href); toast('Link copied to share.', 'blue') }}>Share</button>
      </div>
      <ScreenRefs code={code} />
    </div>
  )
}

function ActionButton({ a, kind }: { a: PageAction; kind: 'primary' | 'secondary' | 'escalate' }) {
  const cls = kind === 'primary' ? 'btn btn-primary' : kind === 'escalate' ? 'btn btn-escalate' : 'btn btn-secondary'
  if (a.to && !a.disabled) return <Link className={cls} to={a.to} onClick={a.onClick}>{a.label}</Link>
  return <button className={cls} disabled={a.disabled} title={a.disabled ? a.reason : undefined} onClick={a.onClick}>{a.label}</button>
}

/** Action bar: secondary actions, escalation in red, one primary action, then Share. */
export function ActionBar({ actions }: { actions: PageActions }) {
  return (
    <div className="action-bar">
      {actions.secondary?.map((a) => <ActionButton key={a.label} a={a} kind="secondary" />)}
      {actions.escalate && <ActionButton a={actions.escalate} kind="escalate" />}
      {actions.primary && <ActionButton a={actions.primary} kind="primary" />}
    </div>
  )
}

export interface KeyFigure {
  label: string
  value: ReactNode
  tone?: Tone
  trend?: string
  to?: string
  /** Present when the figure is low, negative or abnormal: shown by right-click Why. */
  why?: { reasons: string[]; facts: { fact: string; source: string }[]; rationale: string; validation: string }
}

/** Key figures in the narrow right column; hover expands, right-click on a marked figure opens Why. */
export function KeyFigures({ items }: { items: KeyFigure[] }) {
  const [why, setWhy] = useState<KeyFigure | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  return (
    <aside className="key-figures" aria-label="Key figures">
      <div className="kf-head"><span>KEY FIGURES</span><button className="tool" aria-label={collapsed ? 'Show key figures' : 'Collapse key figures'} onClick={() => setCollapsed(!collapsed)}>{collapsed ? '+' : '–'}</button></div>
      {!collapsed && items.map((k) => (
        <div
          key={k.label}
          className={`kf kf-${k.tone ?? 'green'}`}
          tabIndex={0}
          onContextMenu={(e) => { if (k.why) { e.preventDefault(); setWhy(k) } }}
          title={k.why ? 'Right-click for Why' : undefined}
        >
          <div className="kf-label">{k.label}{k.why && <span className="why-marker" aria-label="Abnormal value, Why available">!</span>}</div>
          <div className="kf-value">{k.value}</div>
          <div className="kf-more">
            {k.trend && <div className="muted small">{k.trend}</div>}
            <div className="kf-actions">
              {k.to && <button className="link-btn" onClick={() => navigate(k.to!)}>Open details</button>}
              <button className="link-btn" onClick={() => askAi(`Explain ${k.label}: ${String(k.value)}`)}>Explain</button>
              {k.why && <button className="link-btn" onClick={() => setWhy(k)}>Why</button>}
            </div>
          </div>
        </div>
      ))}
      <Modal open={why !== null} title={`Why: ${why?.label ?? ''}`} onClose={() => setWhy(null)}>
        {why?.why && (
          <div className="stack">
            <div><strong>Reasons</strong><ul>{why.why.reasons.map((r) => <li key={r}>{r}</li>)}</ul></div>
            <div><strong>Facts from records</strong><ul>{why.why.facts.map((f) => <li key={f.fact}>{f.fact} <span className="muted small">Source: {f.source}</span></li>)}</ul></div>
            <div><strong>Rationale</strong><p>{why.why.rationale}</p></div>
            <AiPanel title="AI validation"><p>{why.why.validation}</p></AiPanel>
            <p className="muted small">Why explains a figure. It never changes a record.</p>
          </div>
        )}
      </Modal>
    </aside>
  )
}

/** AI tips for the task in hand: two or three tips, with Useful, Why this tip and Dismiss. */
export function AiTips({ tips, basis }: { tips: string[]; basis?: string }) {
  const { log, toast } = useStore()
  const [showWhy, setShowWhy] = useState(false)
  const [voted, setVoted] = useState(false)
  return (
    <Panel title={<span className="ai-tips-title"><Sparkle /> AI tips for this task</span>} id="ai-tips" className="ai-tips">
      <ol className="tips">
        {tips.map((t, i) => <li key={t}><span className="tip-n">{i + 1}</span><span>{t}</span></li>)}
      </ol>
      {showWhy && <p className="muted small">{basis ?? 'Tips are drawn from this screen\'s live records and from confirmed lessons on earlier builds.'}</p>}
      <div className="tips-foot">
        {voted ? <span className="muted small">Thanks, noted.</span> : (
          <>Useful? <button className="link-btn" onClick={() => { setVoted(true); log('Rated AI tip', 'Useful') }}>Yes</button><button className="link-btn" onClick={() => { setVoted(true); log('Rated AI tip', 'Not useful') }}>No</button></>
        )}
        <button className="link-btn" onClick={() => setShowWhy(!showWhy)}>Why this tip</button>
        <button className="link-btn" onClick={() => toast('Tip dismissed. Hide the panel to remove it.', 'violet')}>Dismiss</button>
      </div>
    </Panel>
  )
}

/** Page for a V3 screen: header with references and action bar, AI tips, content and key figures column. */
export function Page({ code, crumbs, title, actions, keyFigures, tips, tipsBasis, headerExtra, children, showHeader = true, floatingActions = true, hideShare = false }: {
  code: string
  crumbs?: { label: string; to?: string }[]
  title?: string
  actions?: PageActions
  keyFigures?: KeyFigure[]
  tips?: string[]
  tipsBasis?: string
  headerExtra?: ReactNode
  children: ReactNode
  /** Hide the breadcrumb, title, action bar and references; the floating Actions button still repeats the actions. */
  showHeader?: boolean
  /** Show the floating Actions button that repeats the action bar. */
  floatingActions?: boolean
  /** Hide the Share button in the header. */
  hideShare?: boolean
}) {
  const screen = screenByCode(code)
  useEffect(() => {
    setPageActions({ ...(actions ?? {}), hideFloating: !floatingActions })
    return () => setPageActions({})
  })
  const head = (
    <div className="page-header">
      <Breadcrumb items={[{ label: 'GACT', to: '/' }, ...(crumbs ?? [{ label: screen?.group ?? '' }, { label: screen?.title ?? '' }])]} />
      <div className="page-title-row">
        <h1 className="page-title">{title ?? screen?.title}</h1>
        {headerExtra}
        {actions && <ActionBar actions={actions} />}
        {!hideShare && <ShareButton />}
      </div>
      <ScreenRefs code={code} />
    </div>
  )
return (
    <>
      {showHeader && head}
      <div className={keyFigures?.length ? 'page-body with-kf' : 'page-body'}>
        <div className="page-main">
          {tips && tips.length > 0 && <AiTips tips={tips} basis={tipsBasis} />}
          {children}
        </div>
        {keyFigures && keyFigures.length > 0 && <KeyFigures items={keyFigures} />}
      </div>
    </>
  )
}

function ShareButton() {
  const { toast } = useStore()
  return <button className="btn btn-secondary btn-sm share-btn" onClick={() => { navigator.clipboard?.writeText(location.href); toast('Link copied to share.', 'blue') }}>Share</button>
}

export interface ColumnDef<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  primary?: boolean
}

/** Table on wide screens, cards on phones (GX1X: tables become cards). */
export function DataTable<T>({ columns, rows, onRowClick, rowKey, selectedKey, caption }: {
  columns: ColumnDef<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  selectedKey?: string
  caption?: string
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col">{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = rowKey(r)
            return (
              <tr
                key={k}
                className={`${onRowClick ? 'clickable' : ''} ${selectedKey === k ? 'selected' : ''}`}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick(r) } } : undefined}
                tabIndex={onRowClick ? 0 : undefined}
              >
                {columns.map((c) => (
                  <td key={c.key} data-label={c.header} className={c.primary ? 'primary' : ''}>{c.render(r)}</td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export interface BarDatum { label: string; value: number; plan?: number; insight?: string }

/** Bar chart with chart intelligence: tooltip with value, plan or limit, AI insight, and Drill down, Explain, GCOM, Ask AI. */
export function BarChart({ data, color = 'var(--chart-green)', unit = '', height = 220, label, onDrill }: {
  data: BarDatum[]
  color?: string
  unit?: string
  height?: number
  label: string
  onDrill?: (d: BarDatum) => void
}) {
  const max = Math.max(...data.map((d) => Math.max(d.value, d.plan ?? 0)), 1)
  const avg = data.reduce((s, d) => s + d.value, 0) / data.length
  const [tip, setTip] = useState<string | null>(null)
  const insight = (d: BarDatum) => d.insight ?? (d.plan !== undefined
    ? `${d.value >= d.plan ? 'At or above' : 'Below'} plan by ${unit}${Math.abs(d.value - d.plan).toFixed(0)}.`
    : `${d.value >= avg ? 'Above' : 'Below'} the average of ${unit}${avg.toFixed(0)} across ${data.length} items.`)
  return (
    <figure className="bar-chart" style={{ height }} role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${unit}${d.value}`).join(', ')}`} onMouseLeave={() => setTip(null)}>
      {data.map((d) => (
        <div className="bar-col" key={d.label} onMouseEnter={() => setTip(d.label)} onFocus={() => setTip(d.label)}>
          <div className="bar-track">
            {d.plan !== undefined && <div className="bar-plan" style={{ bottom: `${(d.plan / max) * 100}%` }} aria-hidden="true" />}
            <button className="bar" style={{ height: `${(d.value / max) * 100}%`, background: color }} aria-label={`${d.label}: ${unit}${d.value}`}>
              <span className="bar-value">{unit}{d.value}</span>
            </button>
          </div>
          <div className="bar-label">{d.label}</div>
          {tip === d.label && (
            <div className="chart-tip" role="tooltip">
              <strong>{d.label}: {unit}{d.value}</strong>
              {d.plan !== undefined && <span className="muted small">Plan or limit {unit}{d.plan}</span>}
              <span className="chart-insight"><Sparkle /> {insight(d)}</span>
              <span className="chart-tip-actions">
                {onDrill && <button className="link-btn" onClick={() => onDrill(d)}>Drill down</button>}
                <button className="link-btn" onClick={() => askAi(`Explain ${label}, ${d.label}: ${unit}${d.value}`)}>Explain</button>
                <button className="link-btn" onClick={() => gcomTakeBus(`${label}, ${d.label}: ${unit}${d.value}`)}>GCOM</button>
                <button className="link-btn" onClick={() => askAi(`${label}, ${d.label}`)}>Ask AI</button>
              </span>
            </div>
          )}
        </div>
      ))}
    </figure>
  )
}

export function Sparkle() {
  return (
    <svg className="sparkle" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" />
    </svg>
  )
}

/** AI output: always violet, always labelled, and needs a person to confirm before it changes a record. */
export function AiPanel({ title, children, onConfirm, confirmLabel = 'Confirm', onDismiss, className = '' }: {
  title: string
  children: ReactNode
  onConfirm?: () => void
  confirmLabel?: string
  onDismiss?: () => void
  className?: string
}) {
  return (
    <section className={`ai-panel ${className}`} aria-label={`AI: ${title}`}>
      <h2 className="ai-title"><Sparkle /> {title}</h2>
      <div className="ai-body">{children}</div>
      {(onConfirm || onDismiss) && (
        <div className="ai-actions">
          {onConfirm && <button className="btn btn-ai" onClick={onConfirm}>{confirmLabel}</button>}
          {onDismiss && <button className="btn btn-ghost" onClick={onDismiss}>Dismiss</button>}
        </div>
      )}
    </section>
  )
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // showModal focuses the close button; move focus to the first field instead.
      d.querySelector<HTMLElement>('input, textarea, select')?.focus()
    }
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="modal" onClose={onClose} onCancel={onClose} aria-labelledby="modal-title">
      <div className="modal-head">
        <h2 id="modal-title">{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
      </div>
      {open && children}
    </dialog>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`toggle ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="knob" />
      </button>
    </label>
  )
}

export function OptionList<T extends string>({ options, value, onChange, name }: {
  options: { value: T; label: string; swatch?: string }[]
  value: T
  onChange: (v: T) => void
  name: string
}) {
  return (
    <div className="option-list" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={`option ${value === o.value ? 'selected' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.swatch && <span className="swatch" style={{ background: o.swatch }} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, error, children, htmlFor }: { label: string; error?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  )
}

/** Second-level tabs inside an area such as Development or GCOM. */
export function SubNav({ items }: { items: { to: string; label: string }[] }) {
  return (
    <nav className="seg static subnav" aria-label="Section">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end className={({ isActive }) => (isActive ? 'on' : '')}>{i.label}</NavLink>
      ))}
    </nav>
  )
}

export const DEV_TABS = [
  { to: '/dev', label: 'Repositories' },
  { to: '/dev/agents', label: 'Agents' },
  { to: '/dev/environments', label: 'Environments' },
  { to: '/dev/live', label: 'Live build' },
]
export const GCOM_TABS = [
  { to: '/gcom/meetings', label: 'Meetings' },
  { to: '/gcom/objectives', label: 'Objectives' },
]
export const REG_TABS = [
  { to: '/registers', label: 'Registers' },
  { to: '/registers/rca', label: 'RCA-002' },
]
