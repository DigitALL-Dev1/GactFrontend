// S11 AI architect: draws one architecture from the BRD, and applies AI changes to it.
// No AI model is connected yet; the drawing and the changes follow the rules below.
import type { BrdInfo } from './screenGen'

/* ---------- Diagram model ---------- */
export interface Comp {
  id: string
  name: string
  tech: string
  purpose: string
  /** The BRD feature, role or rule that put this part in the drawing. */
  from: string
  zone: string
  x: number
  y: number
  kind?: 'user' | 'edge' | 'store' | 'service' | 'external'
  /** False when the technology is outside the DX1 stack lock. */
  dx1?: boolean
}
export interface Zone { id: string; name: string; x: number; y: number; w: number; h: number; tone: 'green' | 'blue' | 'grey' | 'red' | 'violet' }
export interface Edge { from: string; to: string; label?: string }
export interface Diagram { zones: Zone[]; comps: Comp[]; edges: Edge[] }

export const BOX = { w: 170, h: 58 }
export const VIEW_W = 1040
const ROW = 85
const COLS = [400, 590]

/* ---------- Changes the AI can make ---------- */
export type ModId = 'cache' | 'standby' | 'search' | 'workers-2'
export interface Mod { id: ModId; label: string; usd: number; outsideDx1?: string }
export const MODS: Record<ModId, Mod> = {
  cache: { id: 'cache', label: 'Add a Redis cache for dashboards', usd: 0 },
  standby: { id: 'standby', label: 'Add a warm standby on VPS2', usd: 40 },
  search: { id: 'search', label: 'Add OpenSearch for search', usd: 20, outsideDx1: 'OpenSearch is not in the DX1 stack; PostgreSQL full-text search is' },
  'workers-2': { id: 'workers-2', label: 'Run a second worker for sync peaks', usd: 0 },
}
export const ARCH_IDEAS = ['Add a Redis cache', 'Add a warm standby', 'Run a second worker', 'Add OpenSearch for search']

const has = (brd: BrdInfo, re: RegExp) => brd.features.find((f) => re.test(f.name))?.name
const userTech = (role: string) => (/officer|field/i.test(role) ? 'Android phone, offline app' : /viewer|read/i.test(role) ? 'Web browser, read only' : 'Web browser')

/** Draws the architecture the BRD needs, on the DX1 stack, plus any AI changes the person accepted. */
export function architectFromBrd(brd: BrdInfo, mods: ModId[] = []): Diagram {
  const offline = has(brd, /offline|sync|capture/i)
  const map = has(brd, /map|gis|location/i)
  const voice = has(brd, /voice|speech/i)
  const report = has(brd, /report|dashboard/i)
  const upgrade = has(brd, /upgrade|update|push/i)
  const modules = brd.processes.length ? brd.processes : ['Records']

  const comps: Comp[] = []
  const edges: Edge[] = []

  // People, from the BRD roles.
  const people = brd.roles.filter((r) => !/green digitall|vendor|supplier|builder/i.test(r))
  const roles = (people.length ? people : ['User']).slice(0, 4)
  const usersTop = 70
  roles.forEach((r, i) => {
    comps.push({ id: `user-${i}`, name: r, tech: userTech(r), purpose: `Uses the product as a ${r.toLowerCase()}.`, from: `BRD role: ${r}`, zone: 'users', x: 20, y: usersTop + i * 105, kind: 'user' })
    edges.push({ from: `user-${i}`, to: 'cloudflare' })
  })
  const usersH = roles.length * 105 + 20

  // Production server.
  const core: Omit<Comp, 'x' | 'y' | 'zone'>[] = [
    { id: 'web', name: 'Web app', tech: offline ? 'React, offline PWA' : 'React, Vite', purpose: `Every screen from the screen designer${offline ? ', works offline and syncs later' : ''}${upgrade ? ', updates itself when a new version ships' : ''}.`, from: offline ? `BRD: ${offline}` : 'Every product has a front end' },
    { id: 'api', name: 'API', tech: `FastAPI, ${modules.length} modules`, purpose: `One deployable with a module per process: ${modules.join(', ')}.`, from: `BRD processes: ${modules.join(', ')}` },
  ]
  if (offline || report) {
    core.push({ id: 'redis', name: 'Redis queue', tech: 'Redis 7', purpose: 'Job queue for the workers.', from: 'Needed by the workers', kind: 'store' })
    core.push({ id: 'workers', name: 'Workers', tech: 'RQ on Python', purpose: [offline && 'syncs captured records', report && 'builds reports'].filter(Boolean).join(' and ').replace(/^./, (c) => c.toUpperCase()) + ', off the request path.', from: `BRD: ${[offline, report].filter(Boolean).join(', ')}` })
  }
  if (voice) core.push({ id: 'voice', name: 'Voice checks', tech: 'Python, offline speech', purpose: 'Turns speech into fields and flags impossible values before saving.', from: `BRD: ${voice}` })

  const extras: Omit<Comp, 'x' | 'y' | 'zone'>[] = []
  if (mods.includes('cache')) extras.push({ id: 'cache', name: 'Redis cache', tech: 'Redis 7', purpose: 'Caches dashboard queries for 60 seconds.', from: 'AI change you accepted', kind: 'store' })
  if (mods.includes('workers-2')) extras.push({ id: 'workers2', name: 'Workers, second', tech: 'RQ on Python', purpose: 'Handles sync peaks at the end of the day.', from: 'AI change you accepted' })
  if (mods.includes('search')) extras.push({ id: 'search', name: 'OpenSearch', tech: 'OpenSearch 2', purpose: 'Full-text search across records.', from: 'AI change you accepted', kind: 'store', dx1: false })

  const db: Omit<Comp, 'x' | 'y' | 'zone'> = { id: 'db', name: map ? 'PostgreSQL + PostGIS' : 'PostgreSQL', tech: 'PostgreSQL 16', purpose: map ? 'Records and the map layer.' : 'All records.', from: map ? `BRD: ${map}` : 'Every product stores data', kind: 'store' }
  const inVps1 = [...core, ...extras, db]
  inVps1.forEach((c, i) => comps.push({ ...c, zone: 'vps1', x: COLS[i % 2], y: 60 + Math.floor(i / 2) * ROW }))
  const vps1H = Math.ceil(inVps1.length / 2) * ROW + 40

  edges.push({ from: 'cloudflare', to: 'web' }, { from: 'web', to: 'api' }, { from: 'api', to: 'db' })
  if (comps.some((c) => c.id === 'workers')) edges.push({ from: 'api', to: 'redis' }, { from: 'redis', to: 'workers' }, { from: 'workers', to: 'db' })
  if (voice) edges.push({ from: 'api', to: 'voice' })
  if (mods.includes('cache')) edges.push({ from: 'api', to: 'cache', label: 'cache' })
  if (mods.includes('workers-2')) edges.push({ from: comps.some((c) => c.id === 'redis') ? 'redis' : 'api', to: 'workers2' })
  if (mods.includes('search')) edges.push({ from: 'api', to: 'search', label: 'search' })

  // Second server: backups, and the standby if asked for.
  const vps2Y = 20 + vps1H + 20
  const dbX = comps.find((c) => c.id === 'db')!.x
  comps.push({ id: 'backups', name: 'Nightly backups', tech: 'pg_dump, restic', purpose: 'Restore drill proves a 4 hour recovery.', from: 'DX1 rule: every product is backed up', zone: 'vps2', x: dbX, y: vps2Y + 30, kind: 'store' })
  edges.push({ from: 'db', to: 'backups', label: 'nightly' })
  if (mods.includes('standby')) {
    comps.push({ id: 'standby', name: 'Warm standby', tech: 'API copy + replica', purpose: 'Takes over in minutes if VPS1 fails.', from: 'AI change you accepted', zone: 'vps2', x: dbX === COLS[0] ? COLS[1] : COLS[0], y: vps2Y + 30 })
    edges.push({ from: 'db', to: 'standby', label: 'replication' })
  }

  // Outside services.
  const ext: Omit<Comp, 'x' | 'y' | 'zone'>[] = [
    { id: 'google', name: 'Google Workspace', tech: 'OAuth sign-in', purpose: 'Staff sign-in with a second factor.', from: 'DX1 rule: sign-in', kind: 'external' },
  ]
  if (report) ext.push({ id: 'smtp', name: 'Gmail SMTP', tech: 'Email', purpose: 'Sends reports and sign-in codes.', from: `BRD: ${report}`, kind: 'external' })
  ext.push({ id: 'sentry', name: 'Sentry', tech: 'Error tracking', purpose: 'Errors with release and commit links.', from: 'DX1 rule: monitoring', kind: 'external' })
  if (map) ext.push({ id: 'osm', name: 'OpenStreetMap', tech: 'Map tiles', purpose: 'Base map tiles for the map screens.', from: `BRD: ${map}`, kind: 'external' })
  ext.forEach((c, i) => comps.push({ ...c, zone: 'external', x: 850, y: 70 + i * ROW }))
  edges.push({ from: 'api', to: 'google', label: 'sign-in' }, { from: 'api', to: 'sentry' })
  if (report) edges.push({ from: comps.some((c) => c.id === 'workers') ? 'workers' : 'api', to: 'smtp' })
  if (map) edges.push({ from: 'web', to: 'osm' })

  const cloudY = usersTop + ((roles.length - 1) * 105) / 2
  comps.push({ id: 'cloudflare', name: 'Cloudflare', tech: 'DNS, TLS, WAF', purpose: 'DNS, TLS and a web application firewall in front of the servers.', from: 'DX1 rule: every product sits behind Cloudflare', zone: 'edge', x: 210, y: cloudY, kind: 'edge' })

  return {
    zones: [
      { id: 'users', name: 'Users', x: 10, y: 30, w: 190, h: usersH, tone: 'grey' },
      { id: 'vps1', name: 'VPS1, production', x: 380, y: 20, w: 400, h: vps1H, tone: 'green' },
      { id: 'vps2', name: mods.includes('standby') ? 'VPS2, standby and backups' : 'VPS2, backups and restore', x: 380, y: vps2Y, w: 400, h: 108, tone: 'blue' },
      { id: 'external', name: 'External services', x: 830, y: 30, w: 200, h: ext.length * ROW + 30, tone: 'grey' },
    ],
    comps,
    edges,
  }
}

/** Height the diagram needs. */
export const diagramHeight = (d: Diagram) => Math.max(...d.zones.map((z) => z.y + z.h), ...d.comps.map((c) => c.y + BOX.h)) + 20

/** Reads a change request and returns which changes to add or remove. Unknown parts are listed. */
export function parseArchChange(text: string, current: ModId[]): { add: ModId[]; remove: ModId[]; notes: string[]; unknown: string[] } {
  const add: ModId[] = []
  const remove: ModId[] = []
  const notes: string[] = []
  const unknown: string[] = []
  const parts = text.split(/\s*(?:;|\n|\.\s+|,?\s+and\s+(?=(?:add|remove|run|use|drop|take|put)\b))\s*/i).map((p) => p.trim()).filter(Boolean)
  for (const raw of parts) {
    const p = raw.toLowerCase()
    const isRemove = /remove|drop|take out|without|delete/.test(p)
    let mod: ModId | null = null
    if (/cache/.test(p)) mod = 'cache'
    else if (/standby|replica|failover/.test(p)) mod = 'standby'
    else if (/search|opensearch|elastic/.test(p)) mod = 'search'
    else if (/worker/.test(p)) mod = 'workers-2'
    if (!mod) { unknown.push(raw); continue }
    if (isRemove) {
      if (current.includes(mod)) remove.push(mod); else notes.push(`Nothing to remove: ${MODS[mod].label.toLowerCase()} is not in the drawing`)
      continue
    }
    if (current.includes(mod)) { notes.push(`Already there: ${MODS[mod].label.toLowerCase()}`); continue }
    add.push(mod)
  }
  return { add, remove, notes, unknown }
}

export const extraUsd = (mods: ModId[]) => mods.reduce((a, m) => a + MODS[m].usd, 0)
export const outsideDx1 = (mods: ModId[]) => mods.map((m) => MODS[m].outsideDx1).filter(Boolean) as string[]
