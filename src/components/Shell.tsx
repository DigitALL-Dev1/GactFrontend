import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useStore, type Density, type Theme } from '../state/store'
import { alerts, people, projects, tickets as seedTickets } from '../data/mock'
import { EXPRESS_CODES, EXPRESS_MENU, EXPRESS_PATH, GROUPS, SCREENS, aiActions, expressStepIndex, screenByCode, screenByPath, whatYouCanDo, type Screen } from '../data/screens'
import { usePageActions } from '../state/shellBus'
import { Sparkle } from './ui'

/* ---------- Icons (simple line icons, one per menu group) ---------- */
const ICONS: Record<string, string> = {
  Home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  'Prove and define': 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.4 1 2.5h6c0-1.1.4-1.9 1-2.5A6 6 0 0 0 12 3z',
  'Express path': 'M13 2L4 14h7l-1 8 9-12h-7z',
  Architecture: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
  'Design and invest': 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  Build: 'M8 6l-6 6 6 6M16 6l6 6-6 6',
  Develop: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
  'Verify and test': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  'Run and value': 'M3 17l6-6 4 4 8-8M15 7h6v6',
  Programmes: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  GCOM: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5',
  Communicate: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5',
  GDOC: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h8',
  Control: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  Settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h0',
  mic: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 10v2a7 7 0 0 1-14 0v-2M12 19v3',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.4 1 2.5h6c0-1.1.4-1.9 1-2.5A6 6 0 0 0 12 3z',
  pin: 'M12 17v5M5 17h14l-2-4V5H7v8z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  volume: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  cap: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5',
  target: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  grip: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
}
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name] ?? ICONS.Home} />
    </svg>
  )
}

const themeName: Record<Theme, string> = { 'green-light': 'GREEN Light', 'high-contrast': 'High contrast', dark: 'Dark', 'client-brand': 'Client brand' }
const SHELL_REFS = 'Shell BR-UX-001 to 017, BR-GCM-013, FR-UX-01 to 12, FR-GCM-08'

function useCurrentScreen(): Screen | undefined {
  const { pathname } = useLocation()
  return screenByPath(pathname)
}

/* ---------- Left menu: 72 px icon rail, expands to 292 px, Keep menu open pins it ---------- */
function MenuGroups({ expanded, onNavigate }: { expanded: boolean; onNavigate?: () => void }) {
  const { track, can, approvals, modules } = useStore()
  const current = useCurrentScreen()
  const { pathname, search } = useLocation()
  const waiting = approvals.filter((a) => a.status === 'waiting').length
  const stepNow = track === 'Express' ? expressStepIndex(pathname, search) : -1

  interface Item { key: string; screen: Screen; label: string; path: string; on: boolean }
  const groups = useMemo(() => {
    // Each account opens only its own modules (menu groups), as set by the backend.
    const visible = (s: Screen) => !(s.code === 'S47' && !can('seeCosts')) && (!modules || modules.includes(s.group))
    const list: { group: string; items: Item[] }[] = track === 'Express'
      ? EXPRESS_MENU.map((g) => ({
          group: g.group,
          items: g.items.map((it, i) => {
            const screen = screenByCode(it.code)!
            const stepIndex = g.group === 'Express path' ? i : -1
            return {
              key: `${it.code}-${it.doc ?? i}`, screen, label: it.label ?? screen.title, path: it.path ?? screen.path,
              on: stepIndex >= 0 ? stepIndex === stepNow : current?.code === it.code,
            }
          }).filter((x) => visible(x.screen)),
        }))
      : GROUPS.map((g) => ({
          group: g as string,
          items: SCREENS.filter((s) => s.group === g).filter(visible).map((s) => ({ key: s.code, screen: s, label: s.title, path: s.path, on: current?.code === s.code })),
        }))
    return list.filter((g) => g.items.length > 0)
  }, [track, can, modules, current?.code, stepNow])
  const currentGroup = groups.find((g) => g.items.some((x) => x.on))?.group
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const isOpen = (g: string) => open[g] ?? g === currentGroup

  return (
    <nav className="menu-groups" aria-label="Main menu">
      {groups.map(({ group, items }) => {
        const active = group === currentGroup
        return (
          <div key={group} className={`mg ${active ? 'active' : ''}`}>
            <button
              className="mg-head"
              aria-expanded={expanded ? isOpen(group) : undefined}
              title={expanded ? undefined : group}
              onClick={() => (expanded ? setOpen({ ...open, [group]: !isOpen(group) }) : undefined)}
            >
              <span className="mg-icon"><Icon name={group} /></span>
              {expanded && (
                <>
                  <span className="mg-label">{group}</span>
                  <span className="mg-count">{items.length}</span>
                  <span className="mg-chev">{isOpen(group) ? '▾' : '▸'}</span>
                </>
              )}
            </button>
            {expanded && isOpen(group) && (
              <div className="mg-items">
                {items.map((x) => (
                  <Link key={x.key} to={x.path} className={`mi ${x.on ? 'on' : ''}`} aria-current={x.on ? 'page' : undefined} onClick={onNavigate}>
                    <span className="code">{x.screen.code}</span>
                    <span className="mi-label">{x.label}</span>
                    {x.screen.code === 'S04' && waiting > 0 && <span className="nav-count">{waiting}</span>}
                  </Link>
                ))}
              </div>
            )}
            {!expanded && items[0] && (
              <Link className="mg-hit" to={items[0].path} aria-label={group} onClick={onNavigate} />
            )}
          </div>
        )
      })}
    </nav>
  )
}

/** Express journey: where this build is on the path, and the next step. */
function ExpressJourney() {
  const { track } = useStore()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  if (track !== 'Express') return null
  const at = expressStepIndex(pathname, search)
  if (at < 0) return null
  const next = EXPRESS_PATH[at + 1]
  return (
    <nav className="journey" aria-label="Express path">
      <ol className="journey-steps">
        {EXPRESS_PATH.map((st, i) => (
          <li key={`${st.code}-${st.doc ?? i}`} className={i < at ? 'done' : i === at ? 'now' : ''}>
            <Link to={st.path} aria-current={i === at ? 'step' : undefined} title={`${st.code} ${st.label}`}>
              <span className="j-dot">{i < at ? '✓' : i + 1}</span>
              <span className="j-label">{st.label}</span>
            </Link>
          </li>
        ))}
      </ol>
      {next && <button className="btn btn-primary btn-sm journey-next" onClick={() => navigate(next.path)}>Next: {next.label} →</button>}
    </nav>
  )
}

function UserBox({ expanded }: { expanded: boolean }) {
  const { user, setUserId, toast, log, track, setTrack, signOut, account } = useStore()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  return (
    <div className="user-box">
      <button className="user-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" title={user.name}>
        <span className="avatar">{user.initials}</span>
        {expanded && <span className="user-text"><strong>{user.name}</strong><span>{user.title}</span></span>}
      </button>
      {open && (
        <div className="user-menu" role="menu">
          <div className="menu-label">Track</div>
          {(['Express', 'Assured'] as const).map((t) => (
            <button key={t} role="menuitemradio" aria-checked={track === t} className={track === t ? 'on' : ''} onClick={() => { setTrack(t); setOpen(false); log('Chose track', t); toast(`${t} track menu shown.`, 'blue') }}>{t} track</button>
          ))}
          {account && <div className="menu-label">{account.email}</div>}
          {/* Prototype role switcher: only when not signed in through the API. */}
          {!account && <div className="menu-label">Switch role (prototype)</div>}
          {!account && people.map((p) => (
            <button key={p.id} role="menuitemradio" aria-checked={p.id === user.id} className={p.id === user.id ? 'on' : ''}
              onClick={() => { setUserId(p.id); setOpen(false); log('Signed in', 'Console', p.name); toast(`Signed in as ${p.name}, ${p.role}`, 'blue') }}>
              {p.name} <span className="muted">· {p.role}</span>
            </button>
          ))}
          <button role="menuitem" onClick={() => { signOut(); navigate('/signin') }}>Sign out</button>
        </div>
      )}
    </div>
  )
}

/* ---------- Top bar ---------- */
function GlobalSearch() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return []
    const all = [
      ...SCREENS.filter((x) => x.group !== 'Start').map((x) => ({ label: `${x.code} ${x.title}`, kind: x.group, to: x.path })),
      ...projects.map((p) => ({ label: p.name, kind: 'Project', to: `/programmes/${p.id}` })),
      ...seedTickets.map((t) => ({ label: `${t.id} ${t.summary}`, kind: 'Ticket', to: `/service-desk?t=${t.id}` })),
      ...people.map((p) => ({ label: p.name, kind: 'Person', to: '/team' })),
    ]
    return all.filter((r) => r.label.toLowerCase().includes(s)).slice(0, 8)
  }, [q])
  const go = (to: string) => { navigate(to); setQ(''); setOpen(false); ref.current?.blur() }
  return (
    <div className="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <span className="search-icon"><Icon name="search" size={18} /></span>
      <input ref={ref} type="search" className="search-input" placeholder="Search projects, tasks, documents, people" aria-label="Search projects, tasks, documents, people"
        value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) go(results[0].to); if (e.key === 'Escape') setOpen(false) }} />
      <kbd className="kbd">Ctrl K</kbd>
      {open && q && (
        <ul className="search-results" role="listbox">
          {results.length === 0 && <li className="muted pad">No matches</li>}
          {results.map((r) => (
            <li key={r.kind + r.label}><button onClick={() => go(r.to)} role="option" aria-selected={false}><span>{r.label}</span><span className="muted small">{r.kind}</span></button></li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DisplayButton() {
  const { display, setDisplay } = useStore()
  const [open, setOpen] = useState(false)
  const timer = useRef<number>()
  const show = () => { window.clearTimeout(timer.current); setOpen(true) }
  const hide = () => { timer.current = window.setTimeout(() => setOpen(false), 250) }
  return (
    <div className="display-wrap" onMouseEnter={show} onMouseLeave={hide}>
      <button className="top-btn" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}><Icon name="sun" size={18} /> Display <span aria-hidden="true">▾</span></button>
      {open && (
        <div className="display-panel" role="dialog" aria-label="Display">
          <div className="dp-label">Theme</div>
          <div className="dp-themes">
            {(Object.keys(themeName) as Theme[]).map((t) => (
              <button key={t} className={`dp-theme ${display.theme === t ? 'on' : ''}`} aria-pressed={display.theme === t} onClick={() => setDisplay({ theme: t })}>
                <span className={`swatch sw-${t}`} />{themeName[t]}
              </button>
            ))}
          </div>
          {([['textSize', 'Text size', 80, 140], ['brightness', 'Brightness', 70, 130], ['contrast', 'Contrast', 80, 140]] as const).map(([k, label, min, max]) => (
            <label key={k} className="dp-slider">
              <span>{label} <strong>{display[k]} per cent</strong></span>
              <input type="range" min={min} max={max} step={5} value={display[k]} onChange={(e) => setDisplay({ [k]: Number(e.target.value) })} />
            </label>
          ))}
          <div className="dp-label">Layout</div>
          <div className="seg static">
            {(['comfortable', 'standard', 'compact'] as Density[]).map((d) => (
              <button key={d} className={display.density === d ? 'on' : ''} onClick={() => setDisplay({ density: d })}>{d[0].toUpperCase() + d.slice(1)}</button>
            ))}
          </div>
          <button className="link-btn" onClick={() => setDisplay({ theme: 'green-light', textSize: 100, brightness: 100, contrast: 100, density: 'standard' })}>Reset display</button>
          <p className="muted small">Saved for you on this device.</p>
        </div>
      )}
    </div>
  )
}

/* ---------- AI answers (prototype: drafted from the screen's AI actions) ---------- */
interface ChatMsg { who: 'You' | 'GACT AI'; text: string; action?: string; done?: boolean }
function draftAnswer(question: string, screen: Screen | undefined): ChatMsg {
  const actions = aiActions(screen)
  const match = actions.find((a) => question.toLowerCase().includes(a.toLowerCase().split(' ')[0]))
  const subject = screen ? `${screen.code} ${screen.title}` : 'this screen'
  return {
    who: 'GACT AI',
    text: match
      ? `${match} for ${subject}: draft prepared from the records on this screen. Nothing changes until you confirm.`
      : `On ${subject}: this prototype has no AI engine connected, so this is a placeholder answer. In GACT the answer cites records on this screen and any action needs your confirmation.`,
    action: match ?? actions[0],
  }
}

/* ---------- Information rail: 56 px closed, opens over content at 340 px ---------- */
function InfoRail({ open, setOpen, chat, setChat, onVoice, onLearn }: {
  open: boolean; setOpen: (v: boolean) => void; chat: ChatMsg[]; setChat: (c: ChatMsg[]) => void; onVoice: () => void; onLearn: () => void
}) {
  const screen = useCurrentScreen()
  const { log, toast } = useStore()
  const [q, setQ] = useState('')
  return (
    <>
      <aside className="info-rail" aria-label="Information rail">
        <button className="rail-icon" aria-label="Open information" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="info" /></button>
        <button className="rail-icon violet" aria-label="AI chat" onClick={() => setOpen(true)}><Sparkle /></button>
        <button className="rail-icon" aria-label="Voice briefing" onClick={onVoice}><Icon name="mic" /></button>
        <button className="rail-icon violet" aria-label="Learn" onClick={onLearn}><Icon name="bulb" /></button>
        <span className="rail-word">INFORMATION</span>
      </aside>
      {open && (
        <aside className="info-panel" aria-label="Information">
          <div className="row between"><h2 className="card-title">Information</h2><button className="tool" aria-label="Close information" onClick={() => setOpen(false)}>×</button></div>
          {screen && (
            <>
              <div className="rail-label">THIS SCREEN</div>
              <div className="refs col"><span className="ref">{screen.code} {screen.title}</span>{screen.refs.map((r) => <span key={r} className="ref">{r}</span>)}</div>
              <div className="rail-label">WHAT YOU CAN DO HERE</div>
              <p className="small">{whatYouCanDo(screen)}</p>
            </>
          )}
          <div className="rail-label">ASK AI</div>
          <div className="chat">
            {chat.map((m, i) => (
              <div key={i} className={`chat-msg ${m.who === 'You' ? 'me' : 'ai'}`}>
                <strong>{m.who}</strong>
                <p>{m.text}</p>
                {m.action && !m.done && (
                  <div className="row" style={{ gap: 6 }}>
                    <button className="btn btn-ai btn-sm" onClick={() => { log('Confirmed AI action', `${m.action}, ${screen?.code ?? ''}`); toast(`${m.action}: confirmed and recorded.`, 'violet'); setChat(chat.map((x, j) => (j === i ? { ...x, done: true } : x))) }}>Confirm: {m.action}</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setChat(chat.map((x, j) => (j === i ? { ...x, done: true } : x)))}>Dismiss</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (!q.trim()) return; setChat([...chat, { who: 'You', text: q.trim() }, draftAnswer(q, screen)]); setQ('') }}>
            <input className="input grow" style={{ flex: 1 }} placeholder="Ask about this screen" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ask about this screen" />
            <button className="btn btn-ai btn-sm" type="submit">Ask</button>
          </form>
        </aside>
      )}
    </>
  )
}

/* ---------- Draggable floating controls ---------- */
function useDrag(key: string) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } })
  const start = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const el = (e.currentTarget as HTMLElement).closest('.floating') as HTMLElement | null
    if (!el) return
    const rect = el.getBoundingClientRect()
    const dx = e.clientX - rect.left, dy = e.clientY - rect.top
    const move = (ev: PointerEvent) => setPos({ x: Math.max(0, Math.min(window.innerWidth - rect.width, ev.clientX - dx)), y: Math.max(0, Math.min(window.innerHeight - rect.height, ev.clientY - dy)) })
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
      localStorage.setItem(key, JSON.stringify({ x: ev.clientX - dx, y: ev.clientY - dy }))
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }, [key])
  const style = pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined
  return { style, start }
}

type Recognition = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; start: () => void; stop: () => void }
function getRecognition(): Recognition | null {
  const W = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition
  return C ? new C() : null
}

function AskBar({ onAsk }: { onAsk: (q: string) => void }) {
  const screen = useCurrentScreen()
  const [q, setQ] = useState('')
  const [listening, setListening] = useState(false)
  const { style, start } = useDrag('gact.pos.ask')
  const recRef = useRef<Recognition | null>(null)
  const voice = typeof window !== 'undefined' && getRecognition() !== null
  function mic() {
    if (listening) { recRef.current?.stop(); return }
    const r = getRecognition(); if (!r) return
    r.lang = 'en-AU'; r.interimResults = true
    r.onresult = (e) => setQ(Array.from(e.results).map((x) => x[0].transcript).join(' '))
    r.onend = () => setListening(false)
    recRef.current = r; setListening(true); r.start()
  }
  return (
    <form className="floating ask-bar" style={style} onSubmit={(e) => { e.preventDefault(); if (q.trim()) { onAsk(q.trim()); setQ('') } }}>
      <Sparkle />
      <input aria-label="Ask GACT AI" placeholder={`Ask GACT AI about ${screen?.title ?? 'this screen'}`} value={q} onChange={(e) => setQ(e.target.value)} />
      <span className="drag" onPointerDown={start} title="Drag" aria-hidden="true"><Icon name="grip" size={16} /></span>
      {voice && <button type="button" className={`tool ${listening ? 'live' : ''}`} aria-label={listening ? 'Stop listening' : 'Speak your question'} onClick={mic}><Icon name="mic" size={18} /></button>}
      <button type="submit" className="send" aria-label="Send"><Icon name="send" size={16} /></button>
    </form>
  )
}

function FloatingActions() {
  const actions = usePageActions()
  const screen = useCurrentScreen()
  const [open, setOpen] = useState(false)
  const { style, start } = useDrag('gact.pos.actions')
  const navigate = useNavigate()
  const has = actions.primary || actions.secondary?.length || actions.escalate
  if (actions.hideFloating) return null
  return (
    <div className="floating actions-fab" style={style}>
      {open && (
        <div className="fab-menu" role="menu">
          {has ? (
            <>
              {actions.primary && <button className="btn btn-primary btn-sm" disabled={actions.primary.disabled} onClick={() => { actions.primary?.onClick?.(); if (actions.primary?.to) navigate(actions.primary.to); setOpen(false) }}>{actions.primary.label}</button>}
              {actions.secondary?.map((a) => <button key={a.label} className="btn btn-secondary btn-sm" disabled={a.disabled} onClick={() => { a.onClick?.(); if (a.to) navigate(a.to); setOpen(false) }}>{a.label}</button>)}
              {actions.escalate && <button className="btn btn-escalate btn-sm" disabled={actions.escalate.disabled} onClick={() => { actions.escalate?.onClick?.(); setOpen(false) }}>{actions.escalate.label}</button>}
            </>
          ) : (
            aiActions(screen).map((a) => <button key={a} className="btn btn-secondary btn-sm" onClick={() => { window.dispatchEvent(new CustomEvent('gact:ask', { detail: a })); setOpen(false) }}>{a}</button>)
          )}
        </div>
      )}
      <span className="drag" onPointerDown={start} aria-hidden="true"><Icon name="grip" size={16} /></span>
      <button className="fab-btn" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="bolt" size={18} /> Actions</button>
    </div>
  )
}

/* ---------- Voice briefing: device voices ranked for a news-reader voice, pronunciation rules ---------- */
function speakable(text: string) {
  return text
    .replace(/USD ([\d,.]+)/g, '$1 US dollars')
    .replace(/PGK ([\d,.]+)/g, '$1 kina')
    .replace(/\bK([\d,.]+)\b/g, '$1 kina')
    .replace(/\bGACT\b/g, 'gact')
    .replace(/\bVPS(\d)\b/g, 'V P S $1')
    .replace(/\bS(\d)(\d)\b/g, 'screen $1$2')
    .replace(/\bP-0(\d+)/g, 'packet $1')
    .replace(/\bCEO\b/g, 'C E O')
    .replace(/\b(\d+) Dec\b/g, '$1 December')
    .replace(/\bAI\b/g, 'A I')
}
function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? []
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|online/i.test(v.name) ? 4 : 0) + (/en-(GB|AU)/i.test(v.lang) ? 2 : /^en/i.test(v.lang) ? 1 : -10) + (/google/i.test(v.name) ? 1 : 0)
  return [...voices].sort((a, b) => score(b) - score(a))[0]
}

function useBriefs() {
  const { approvals, tasks, user } = useStore()
  const screen = useCurrentScreen()
  const waiting = approvals.filter((a) => a.status === 'waiting')
  return {
    project: `Project brief for ${user.name}. GACT 2.0 is at G5 Build, 44 per cent complete against a plan of 40. Cost is USD 640 of a USD 1,480 budget. ${waiting.length} decisions are waiting, the oldest for 3 hours. H'FORCE is at risk at G4. Packet P-0220 has failed twice on a pipeline timeout.`,
    task: `Task brief. You have ${tasks.filter((t) => t.column !== 'Done').length} open tasks on the GACT 2.0 board. ${waiting[0] ? `First, ${waiting[0].title}, ${waiting[0].due.toLowerCase()}.` : 'No decisions are waiting.'} Then set the hourly rates, due 17 Dec.`,
    screen: screen ? `This is ${screen.code}, ${screen.title}. It shows ${screen.summary}. It serves ${screen.refs.join(', ')}.` : 'This screen has no description.',
  }
}

function speakNow(text: string) {
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(speakable(text))
  const v = pickVoice()
  if (v) u.voice = v
  window.speechSynthesis.speak(u)
}

function VoiceCard({ onClose }: { onClose: () => void }) {
  const briefs = useBriefs()
  const [caption, setCaption] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const [rate, setRate] = useState(1)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const voice = supported ? pickVoice() : undefined
  useEffect(() => () => { if (supported) window.speechSynthesis.cancel() }, [supported])
  function play(text: string) {
    setCaption(text)
    if (!supported) return
    window.speechSynthesis.cancel()
    const sentences = text.split(/(?<=\.)\s+/)
    sentences.forEach((s, i) => {
      const u = new SpeechSynthesisUtterance(speakable(s))
      if (voice) u.voice = voice
      u.rate = rate
      u.onstart = () => { setCaption(s); setSpeaking(true) }
      if (i === sentences.length - 1) u.onend = () => setSpeaking(false)
      window.speechSynthesis.speak(u)
    })
  }
  return (
    <div className="assist-card" role="dialog" aria-label="Voice briefing">
      <div className="row between"><strong><Icon name="volume" size={18} /> Voice briefing</strong><button className="tool" aria-label="Close" onClick={onClose}>×</button></div>
      <div className="btn-row" style={{ gap: 8 }}>
        <button className="btn btn-primary btn-sm" onClick={() => play(briefs.project)}>Play project brief</button>
        <button className="btn btn-secondary btn-sm" onClick={() => play(briefs.task)}>Task brief</button>
        <button className="btn btn-secondary btn-sm" onClick={() => play(briefs.screen)}>Explain this screen</button>
      </div>
      <div className={`wave ${speaking ? 'on' : ''}`} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <span key={i} style={{ animationDelay: `${(i % 6) * 0.08}s` }} />)}</div>
      <p className="caption-live" aria-live="polite">{caption || 'Captions appear here while a brief plays.'}</p>
      <div className="row">
        <label className="small">Speed <select value={rate} onChange={(e) => setRate(Number(e.target.value))}>{[0.8, 1, 1.2, 1.5].map((r) => <option key={r} value={r}>{r}x</option>)}</select></label>
        <span className="muted small grow">{supported ? `Voice: ${voice?.name ?? 'device default'}` : 'This browser has no speech; captions only.'}</span>
        <button className="btn btn-secondary btn-sm" disabled={!speaking} onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false) }}>Stop</button>
      </div>
    </div>
  )
}

/* ---------- GCOM point and take ---------- */
const CHANNELS = ['Ping a person', 'Post to room', 'Email', 'Set up meeting', 'Create action point'] as const
function GcomCard({ subject, onPick, onClose }: { subject: string; onPick: () => void; onClose: () => void }) {
  const { log, toast, addTask } = useStore()
  const screen = useCurrentScreen()
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>('Ping a person')
  const [to, setTo] = useState('Janet James')
  const [draft, setDraft] = useState('')
  useEffect(() => {
    setDraft(subject ? `About ${subject} on ${screen?.code ?? ''} ${screen?.title ?? ''}: can you take a look and reply by 12:00 today?` : '')
  }, [subject, screen?.code, screen?.title])
  return (
    <div className="assist-card" role="dialog" aria-label="GCOM point and take">
      <div className="row between"><strong><Icon name="chat" size={18} /> GCOM, point and take</strong><button className="tool" aria-label="Close" onClick={onClose}>×</button></div>
      {!subject ? (
        <>
          <p className="small">Point at any row, card or field on the screen and GCOM takes it as the subject.</p>
          <button className="btn btn-primary btn-sm" onClick={onPick}>Point at something</button>
        </>
      ) : (
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => {
          e.preventDefault()
          if (channel === 'Create action point') addTask({ title: subject.slice(0, 60), assignee: to.split(' ').map((w) => w[0]).join(''), due: 'This week', column: 'To do', tag: 'From GCOM', tagTone: 'violet' })
          log(`GCOM ${channel}`, `${subject.slice(0, 60)} to ${to}`)
          toast(channel === 'Create action point' ? 'Action point created on the board.' : `${channel}: sent to ${to}.`)
          onClose()
        }}>
          <div className="gcom-subject"><span className="muted small">Subject</span><strong>{subject}</strong><button type="button" className="link-btn" onClick={onPick}>Point again</button></div>
          <select className="input" value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)} aria-label="Channel">{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To">{people.slice(0, 4).map((p) => <option key={p.id}>{p.name}</option>)}<option>GACT 2.0 project room</option></select>
          <label className="small ai-label"><Sparkle /> AI draft, edit before sending</label>
          <textarea className="input ai-draft" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button className="btn btn-primary btn-sm" type="submit">Send</button>
        </form>
      )}
    </div>
  )
}

/* ---------- Learn: fully AI and private ---------- */
function LearnCard({ onClose, onPlay }: { onClose: () => void; onPlay: (t: string) => void }) {
  const screen = useCurrentScreen()
  const { toast } = useStore()
  const [expanded, setExpanded] = useState(false)
  const [quiz, setQuiz] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  if (!screen) return null
  const lesson = `${screen.title} shows ${screen.summary}. Start with the key figures on the right, then the panel that needs your action. The primary action is the green button under the title; AI suggestions are violet and change nothing until you confirm.`
  const more = `This screen serves ${screen.refs.join(', ')}. Every action you take here is written to the hash-chained audit trail on S58, and any figure with a marker can be right-clicked for Why.`
  const answers = ['A person confirms first', 'It changes the record at once', 'Only agents can see it']
  return (
    <div className="assist-card learn" role="dialog" aria-label="Learn">
      <div className="row between"><strong><Icon name="cap" size={18} /> Learn: {screen.code} {screen.title}</strong><button className="tool" aria-label="Close" onClick={onClose}>×</button></div>
      <p className="small">{lesson}</p>
      {expanded && <p className="small">{more}</p>}
      <div className="btn-row" style={{ gap: 8 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => setExpanded(!expanded)}>{expanded ? 'Less' : 'Expand'}</button>
        <button className="btn btn-secondary btn-sm" onClick={() => setQuiz(-1)}>Quiz me</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onPlay(lesson)}>Play by voice</button>
      </div>
      {quiz !== null && (
        <div className="quiz">
          <p className="small"><strong>What happens when AI suggests a change here?</strong></p>
          {answers.map((a, i) => (
            <button key={a} className={`option small ${quiz === i ? (i === 0 ? 'selected' : 'wrong') : ''}`} onClick={() => setQuiz(i)}>{a}</button>
          ))}
          {quiz >= 0 && <p className="small">{quiz === 0 ? 'Correct.' : 'Not quite: a person always confirms first.'}</p>}
        </div>
      )}
      <div className="small muted">Related prompts</div>
      <div className="chips">{aiActions(screen).map((a) => <button key={a} className="badge badge-violet chip" onClick={() => window.dispatchEvent(new CustomEvent('gact:ask', { detail: a }))}>{a}</button>)}</div>
      <label className="small" htmlFor="learn-notes">My notes, private to you</label>
      <textarea id="learn-notes" className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <button className="btn btn-secondary btn-sm" disabled={!notes.trim()} onClick={() => { toast('Notes sent to your own Ping. Never used to rate you.', 'violet'); setNotes('') }}>Send notes to my Ping</button>
    </div>
  )
}

type AssistCard = null | 'voice' | 'gcom' | 'learn'
function Assist({ card, setCard, gcomSubject, setGcomSubject, focus, setFocus }: {
  card: AssistCard; setCard: (c: AssistCard) => void; gcomSubject: string; setGcomSubject: (s: string) => void; focus: boolean; setFocus: (f: boolean) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setExpanded(false); setPicking(false) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Point and take: the next click on a row, card or field becomes the subject.
  useEffect(() => {
    if (!picking) return
    document.body.classList.add('picking')
    const over = (e: MouseEvent) => {
      document.querySelectorAll('.pick-hover').forEach((x) => x.classList.remove('pick-hover'))
      const t = (e.target as HTMLElement).closest('main tr, main .card, main .select-card, main .task, main .kf, main .field, main li')
      t?.classList.add('pick-hover')
    }
    const click = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest('main tr, main .card, main .select-card, main .task, main .kf, main .field, main li') as HTMLElement | null
      if (!t) return
      e.preventDefault(); e.stopPropagation()
      const text = (t.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120)
      setGcomSubject(text); setPicking(false); setCard('gcom')
    }
    window.addEventListener('mouseover', over)
    window.addEventListener('click', click, true)
    return () => {
      document.body.classList.remove('picking')
      document.querySelectorAll('.pick-hover').forEach((x) => x.classList.remove('pick-hover'))
      window.removeEventListener('mouseover', over)
      window.removeEventListener('click', click, true)
    }
  }, [picking, setCard, setGcomSubject])

  const items: { key: string; label: string; icon: string; run: () => void }[] = [
    { key: 'focus', label: focus ? 'Leave focus mode' : 'Focus mode', icon: 'target', run: () => setFocus(!focus) },
    { key: 'learn', label: 'Learn', icon: 'cap', run: () => setCard('learn') },
    { key: 'gcom', label: 'GCOM, point and take', icon: 'chat', run: () => { setGcomSubject(''); setCard('gcom') } },
    { key: 'voice', label: 'Voice briefing', icon: 'volume', run: () => setCard('voice') },
  ]
  return (
    <div className="assist" onMouseLeave={() => setExpanded(false)}>
      {picking && <div className="pick-banner" role="status">Point at a row, card or field. Esc to cancel.</div>}
      {card === 'voice' && <VoiceCard onClose={() => setCard(null)} />}
      {card === 'gcom' && <GcomCard subject={gcomSubject} onPick={() => { setCard(null); setPicking(true) }} onClose={() => setCard(null)} />}
      {card === 'learn' && <LearnCard onClose={() => setCard(null)} onPlay={speakNow} />}
      {expanded && (
        <div className="assist-items">
          {items.map((it) => (
            <button key={it.key} className="assist-item" onClick={() => { it.run(); setExpanded(false) }}>
              <span className="assist-label">{it.label}</span><span className="assist-icon"><Icon name={it.icon} size={18} /></span>
            </button>
          ))}
        </div>
      )}
      <button className={`assist-btn ${expanded ? 'open' : ''}`} aria-label="Assist" aria-expanded={expanded} onMouseEnter={() => setExpanded(true)} onClick={() => setExpanded(!expanded)}>
        {expanded ? '×' : <Sparkle />}
      </button>
      <span className="assist-name">Assist</span>
    </div>
  )
}

/** FR-TRK-04: in Express, an Assured-only screen opened from a link names its track. */
function TrackNote({ screen }: { screen: Screen | undefined }) {
  const { track, setTrack } = useStore()
  if (track !== 'Express' || !screen) return null
  if (EXPRESS_CODES.has(screen.code)) return null
  return (
    <div className="track-note" role="note">
      <span className="badge badge-green">Assured track</span>
      <span>{screen.code} {screen.title} belongs to the Assured track. It is not in your Express menu.</span>
      <button className="link-btn" onClick={() => setTrack('Assured')}>Switch to Assured</button>
    </div>
  )
}

/** A screen outside the account's modules is not shown, even when opened by link. */
function ModuleGuard({ screen, children }: { screen: Screen | undefined; children: ReactNode }) {
  const { modules, account } = useStore()
  if (!screen || !modules || modules.includes(screen.group)) return <>{children}</>
  return (
    <div className="card empty no-module" role="alert">
      <h1 className="page-title">No access to {screen.group}</h1>
      <p className="mt">{screen.code} {screen.title} is part of the {screen.group} module, which your {account?.account_type ?? ''} account does not include. Ask your GREEN administrator if you need it.</p>
      <p className="mt"><Link to="/" className="btn btn-secondary">Back to Portfolio</Link></p>
    </div>
  )
}

/* ---------- Shell ---------- */
const TABS = [
  { to: '/', label: 'Home' },
  { to: '/inbox', label: 'Inbox' },
  { to: '/programmes', label: 'Projects' },
  { to: '/gcom/ping', label: 'Ping' },
]

export function Shell({ children }: { children: ReactNode }) {
  const { display, setDisplay, toasts } = useStore()
  const screen = useCurrentScreen()
  const { pathname } = useLocation()
  const [hoverOpen, setHoverOpen] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [card, setCard] = useState<AssistCard>(null)
  const [gcomSubject, setGcomSubject] = useState('')
  const [focus, setFocus] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const pinned = display.keepMenuOpen
  const expanded = pinned || hoverOpen

  useEffect(() => { setDrawer(false); setHoverOpen(false); window.scrollTo(0, 0) }, [pathname])
  useEffect(() => { document.title = screen ? `${screen.code} ${screen.title}, GACT` : 'GACT 2.0' }, [screen])

  // Pages and charts ask AI or start GCOM through the shell bus.
  useEffect(() => {
    const onAsk = (e: Event) => { const q = (e as CustomEvent<string>).detail; setInfoOpen(true); setChat((c) => [...c, { who: 'You', text: q }, draftAnswer(q, screenByPath(location.pathname))]) }
    const onGcom = (e: Event) => { setGcomSubject((e as CustomEvent<string>).detail); setCard('gcom') }
    window.addEventListener('gact:ask', onAsk)
    window.addEventListener('gact:gcom', onGcom)
    return () => { window.removeEventListener('gact:ask', onAsk); window.removeEventListener('gact:gcom', onGcom) }
  }, [])

  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setPresenting(false) }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  const waitingAlerts = alerts.length - 1
  const style = { '--ws-zoom': display.textSize / 100 } as React.CSSProperties

  // Brightness and contrast go on <html>: a filter on any other ancestor would make the
  // fixed top bar, menu and rails scroll with the page (CSS exempts only the root element).
  useEffect(() => {
    const root = document.documentElement
    const on = display.brightness !== 100 || display.contrast !== 100
    root.style.filter = on ? `brightness(${display.brightness / 100}) contrast(${display.contrast / 100})` : ''
    return () => { root.style.filter = '' }
  }, [display.brightness, display.contrast])

  return (
    <div className={`shell3 ${pinned ? 'pinned' : ''} ${focus ? 'focus' : ''} ${presenting ? 'presenting' : ''} ${display.bottomTabs ? 'with-tabs' : ''}`} style={style}>
      <a href="#main" className="skip-link">Skip to content</a>
      <header className="top3">
        <button className="icon-btn menu-toggle" aria-label="Menu" aria-expanded={expanded || drawer} onClick={() => (window.innerWidth < 1024 ? setDrawer(true) : setDisplay({ keepMenuOpen: !pinned }))}>
          <span className="burger" />
        </button>
        <Link to="/" className="brand"><span className="brand-name">GACT</span></Link>
        {screen && <span className="screen-chip"><span className="code dark">{screen.code}</span><span className="screen-title">{screen.title}</span></span>}
        <GlobalSearch />
        <Link to="/alerts" className="top-btn bell" aria-label={`Alerts, ${waitingAlerts} new`}><Icon name="bell" size={18} /><span className="bell-count">{waitingAlerts}</span></Link>
        <button className="top-btn hide-sm" aria-pressed={presenting} onClick={() => {
          if (!presenting) { document.documentElement.requestFullscreen?.().catch(() => undefined); setPresenting(true) }
          else { if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined); setPresenting(false) }
        }}>{presenting ? 'Stop presenting' : 'Present'}</button>
        <span className="hide-sm"><DisplayButton /></span>
        <button className="top-btn hide-sm" onClick={() => setCard('learn')}>Guide</button>
        <button className="icon-btn ai-top" aria-label="Ask GACT AI" onClick={() => setInfoOpen(true)}><Sparkle /></button>
        <img src="/green-digitall-logo.png" alt="GREEN DigitALL" className="logo" />
      </header>

      <nav
        className={`menu3 ${expanded ? 'expanded' : ''}`}
        aria-label="Main"
        onMouseEnter={() => setHoverOpen(true)}
        onMouseLeave={() => setHoverOpen(false)}
        onFocus={() => setHoverOpen(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHoverOpen(false) }}
      >
        <div className="menu-scroll">
          {expanded && (
            <label className="keep-open">
              <Icon name="pin" size={16} /> Keep menu open
              <button type="button" role="switch" aria-checked={pinned} className={`toggle ${pinned ? 'on' : ''}`} onClick={() => setDisplay({ keepMenuOpen: !pinned })}><span className="knob" /></button>
            </label>
          )}
          <MenuGroups expanded={expanded} />
        </div>
        {!expanded && <button className="pin-btn" aria-label="Keep menu open" onClick={() => setDisplay({ keepMenuOpen: true })}><Icon name="pin" size={18} /></button>}
        <UserBox expanded={expanded} />
      </nav>

      <main id="main" className="workspace3" tabIndex={-1}>
        <div className="ws-zoom">
          <TrackNote screen={screen} />
          <ExpressJourney />
          <ModuleGuard screen={screen}>{children}</ModuleGuard>
        </div>
        {screen && (
          <footer className="screen-footer">
            <span>{screen.code} {screen.title} | Serves {screen.refs.join(', ')} | {SHELL_REFS} | GX1X shell V3</span>
            <span>Synthetic data | GACT 2.0 Alpha</span>
          </footer>
        )}
      </main>

      <InfoRail open={infoOpen} setOpen={setInfoOpen} chat={chat} setChat={setChat} onVoice={() => setCard('voice')} onLearn={() => setCard('learn')} />

      <FloatingActions />
      <AskBar onAsk={(q) => { setInfoOpen(true); setChat((c) => [...c, { who: 'You', text: q }, draftAnswer(q, screen)]) }} />
      <Assist card={card} setCard={setCard} gcomSubject={gcomSubject} setGcomSubject={setGcomSubject} focus={focus} setFocus={setFocus} />

      {display.bottomTabs && (
        <nav className="bottom-tabs" aria-label="Tabs">
          {TABS.map((t) => <NavLink key={t.to} to={t.to} end={t.to === '/'} className="tab"><span className="tab-dot" />{t.label}</NavLink>)}
          <button className={`tab ${drawer ? 'active' : ''}`} onClick={() => setDrawer(true)}><span className="tab-dot" />More</button>
        </nav>
      )}

      {drawer && (
        <div className="sheet-backdrop" onClick={() => setDrawer(false)}>
          <nav className="drawer" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head"><span className="brand-name">GACT</span><button className="icon-btn" aria-label="Close menu" onClick={() => setDrawer(false)}>×</button></div>
            <div className="menu-scroll"><MenuGroups expanded onNavigate={() => setDrawer(false)} /></div>
            <UserBox expanded />
          </nav>
        </div>
      )}

      {focus && <button className="focus-exit" onClick={() => setFocus(false)}>Leave focus mode</button>}

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast toast-${t.tone}`}>{t.text}</div>)}
      </div>
    </div>
  )
}
