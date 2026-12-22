// S18 Screen designer: plan screens from the BRD, generate them, and change them with (rule-based) AI.
// No AI model is connected yet; generation and changes follow the rules below.
import { BRD_HTML } from './studioDocs'

/* ---------- Screen description ---------- */
export type El =
  | { t: 'header'; title: string; back?: boolean }
  | { t: 'search'; placeholder: string }
  | { t: 'stats'; items: { label: string; value: string }[] }
  | { t: 'list'; title: string; rows: string[] }
  | { t: 'form'; fields: string[] }
  | { t: 'map'; pins: number }
  | { t: 'chart'; title: string }
  | { t: 'button'; label: string }
  | { t: 'tabs'; items: string[] }
  | { t: 'banner'; text: string; tone: 'info' | 'warn' }
  | { t: 'detail'; rows: [string, string][] }
  | { t: 'voice' }

export interface ScreenSpec { title: string; accent: string; dark?: boolean; elements: El[] }
export type ScreenStatus = 'Planned' | 'Generated' | 'Changed' | 'Approved'
export type Audience = 'Officer app' | 'Manager web'

export interface GenScreen {
  id: string
  code: string
  name: string
  audience: Audience
  source: string
  links: string[]
  status: ScreenStatus
  revision: number
  spec: ScreenSpec
  history: { r: number; note: string; at: string; spec: ScreenSpec }[]
}

export const ACCENTS: Record<string, string> = {
  green: '#15763a', blue: '#1d4ed8', red: '#c62828', purple: '#6d28d9', orange: '#c2410c', teal: '#0f766e', black: '#1c2321',
}

/* ---------- Reading the BRD ---------- */
export interface BrdInfo { product: string; version: string; features: { name: string; source: string }[]; processes: string[]; roles: string[]; hash: string }

export function currentBrdHtml(): string {
  return localStorage.getItem('gact.studio.doc.brd') ?? BRD_HTML
}

function hashOf(s: string): string {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(16)
}

function splitList(text: string): string[] {
  return text.replace(/\.$/, '').split(/,| and /).map((x) => x.trim().replace(/^(the|a|an) /i, '')).filter(Boolean)
}

export function readBrd(html: string): BrdInfo {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const h1 = doc.querySelector('h1')?.textContent ?? 'Product'
  const product = h1.split(',')[0].trim()
  const version = /Version ([\d.]+)/.exec(doc.body.textContent ?? '')?.[1] ?? ''
  const sections = new Map<string, Element[]>()
  let current = ''
  doc.body.childNodes.forEach((n) => {
    if (!(n instanceof Element)) return
    if (n.tagName === 'H2') { current = n.textContent?.trim() ?? ''; sections.set(current, []) } else if (current) sections.get(current)!.push(n)
  })
  const text = (name: string) => (sections.get(name) ?? []).map((e) => e.textContent ?? '').join(' ')
  const features: { name: string; source: string }[] = []
  const add = (name: string, source: string) => { if (name && !features.some((f) => f.name.toLowerCase() === name.toLowerCase())) features.push({ name, source }) }

  // Scope: the "In scope" line lists features.
  for (const el of sections.get('Scope') ?? []) {
    const t = el.textContent ?? ''
    const m = /in scope:?\s*(.*)/i.exec(t)
    if (m) splitList(m[1]).forEach((f) => add(f, 'Scope'))
  }
  // USPs: the first column of the table.
  for (const el of sections.get('USPs') ?? []) {
    el.querySelectorAll('tr').forEach((tr, i) => { if (i > 0) add(tr.children[0]?.textContent?.trim() ?? '', 'USPs') })
  }
  const processes = splitList(text('Processes'))
  processes.forEach((p) => add(p, 'Processes'))
  // Roles: the first column of the roles table, else the stakeholder list.
  const roles: string[] = []
  for (const el of sections.get('Roles and permissions') ?? []) {
    el.querySelectorAll('tr').forEach((tr, i) => { const r = tr.children[0]?.textContent?.trim(); if (i > 0 && r) roles.push(r) })
  }
  if (!roles.length) roles.push(...splitList(text('Stakeholders')).map((r) => r.charAt(0).toUpperCase() + r.slice(1)))
  return { product, version, features, processes, roles, hash: hashOf(html) }
}

/* ---------- Screen templates ---------- */
type Template = { name: string; audience: Audience; links: string[]; build: (p: string) => El[] }
const officerTabs: El = { t: 'tabs', items: ['Home', 'Households', 'Map', 'Sync'] }

const TEMPLATES: Record<string, Template> = {
  'sign-in': { name: 'Sign in', audience: 'Officer app', links: ['home'], build: (p) => [{ t: 'header', title: p }, { t: 'banner', text: 'Sign in with your officer ID', tone: 'info' }, { t: 'form', fields: ['Officer ID', 'PIN'] }, { t: 'button', label: 'Sign in' }] },
  home: { name: 'Home', audience: 'Officer app', links: ['household-list', 'capture-form', 'sync-status', 'map'], build: () => [{ t: 'header', title: 'Today' }, { t: 'stats', items: [{ label: 'Visits', value: '12' }, { label: 'To sync', value: '3' }] }, { t: 'list', title: 'Next visits', rows: ['House 14, Lae', 'House 22, Lae', 'House 31, Lae'] }, { t: 'button', label: 'New household' }, officerTabs] },
  'household-list': { name: 'Household list', audience: 'Officer app', links: ['household-detail', 'capture-form'], build: () => [{ t: 'header', title: 'Households' }, { t: 'search', placeholder: 'Search households' }, { t: 'list', title: '212 households', rows: ['H-2231, Kamkumung', 'H-2232, Butibam', 'H-2233, Eriku', 'H-2234, Chinatown'] }, officerTabs] },
  'household-detail': { name: 'Household detail', audience: 'Officer app', links: ['capture-form', 'map'], build: () => [{ t: 'header', title: 'H-2231', back: true }, { t: 'detail', rows: [['Head', 'Mary Kila'], ['Members', '6'], ['Last visit', '12 Dec'], ['Province', 'Morobe']] }, { t: 'map', pins: 1 }, { t: 'button', label: 'Edit household' }] },
  'capture-form': { name: 'Capture form', audience: 'Officer app', links: ['household-detail'], build: () => [{ t: 'header', title: 'New household', back: true }, { t: 'form', fields: ['Head of household', 'Members', 'Village', 'Phone'] }, { t: 'button', label: 'Save offline' }] },
  'voice-entry': { name: 'Voice entry', audience: 'Officer app', links: ['capture-form'], build: () => [{ t: 'header', title: 'Speak the details', back: true }, { t: 'voice' }, { t: 'banner', text: 'Age 140 looks wrong. Check it.', tone: 'warn' }, { t: 'button', label: 'Use these details' }] },
  'sync-status': { name: 'Sync status', audience: 'Officer app', links: ['home'], build: () => [{ t: 'header', title: 'Sync' }, { t: 'stats', items: [{ label: 'Waiting', value: '3' }, { label: 'Synced today', value: '9' }] }, { t: 'list', title: 'Waiting to sync', rows: ['H-2231, saved 09:12', 'H-2232, saved 09:40', 'H-2233, saved 10:05'] }, { t: 'button', label: 'Sync now' }, officerTabs] },
  map: { name: 'Map', audience: 'Officer app', links: ['household-detail'], build: () => [{ t: 'header', title: 'Map' }, { t: 'search', placeholder: 'Find a place' }, { t: 'map', pins: 6 }, { t: 'button', label: 'Open household' }, officerTabs] },
  'manager-dashboard': { name: 'Manager dashboard', audience: 'Manager web', links: ['province-dashboard', 'review-queue', 'reports'], build: () => [{ t: 'header', title: 'Dashboard' }, { t: 'stats', items: [{ label: 'Households', value: '4,812' }, { label: 'Visited this week', value: '640' }, { label: 'Errors', value: '1.8%' }] }, { t: 'chart', title: 'Visits by week' }, { t: 'map', pins: 9 }] },
  'province-dashboard': { name: 'Province dashboard', audience: 'Manager web', links: ['manager-dashboard', 'reports'], build: () => [{ t: 'header', title: 'Morobe province', back: true }, { t: 'tabs', items: ['Overview', 'Officers', 'Coverage'] }, { t: 'chart', title: 'Coverage by district' }, { t: 'list', title: 'Officers', rows: ['J. Waim, 42 visits', 'P. Kaupa, 38 visits', 'L. Tomo, 31 visits'] }] },
  'review-queue': { name: 'Review queue', audience: 'Manager web', links: ['household-detail'], build: () => [{ t: 'header', title: 'To review' }, { t: 'search', placeholder: 'Search records' }, { t: 'list', title: '18 records to review', rows: ['H-2231, age flagged', 'H-2240, duplicate?', 'H-2251, missing village'] }, { t: 'button', label: 'Approve selected' }] },
  reports: { name: 'Reports', audience: 'Manager web', links: ['manager-dashboard'], build: () => [{ t: 'header', title: 'Reports' }, { t: 'list', title: 'Weekly province reports', rows: ['Week 50, Morobe', 'Week 49, Morobe', 'Week 48, Morobe'] }, { t: 'button', label: 'Download' }] },
  'app-update': { name: 'App update', audience: 'Officer app', links: ['home'], build: () => [{ t: 'header', title: 'Update ready' }, { t: 'banner', text: 'Version 1.4 adds voice checks.', tone: 'info' }, { t: 'button', label: 'Update now' }] },
  settings: { name: 'Settings', audience: 'Officer app', links: ['home'], build: () => [{ t: 'header', title: 'Settings' }, { t: 'list', title: 'Preferences', rows: ['Language: English', 'Sync on Wi-Fi only', 'Text size'] }, officerTabs] },
}

/** Which screens each kind of BRD feature needs. */
const RULES: { match: RegExp; ids: string[] }[] = [
  { match: /capture|field|form/i, ids: ['household-list', 'capture-form', 'household-detail'] },
  { match: /offline|sync/i, ids: ['sync-status'] },
  { match: /voice/i, ids: ['voice-entry'] },
  { match: /map/i, ids: ['map'] },
  { match: /dashboard/i, ids: ['manager-dashboard', 'province-dashboard'] },
  { match: /review|check|approv/i, ids: ['review-queue'] },
  { match: /report/i, ids: ['reports'] },
  { match: /upgrade|update/i, ids: ['app-update'] },
]

function slug(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }
function titleCase(s: string) { return s.charAt(0).toUpperCase() + s.slice(1) }

export interface PlannedScreen { id: string; name: string; audience: Audience; source: string; links: string[]; build: () => El[] }

/** The screens the BRD needs: sign-in and home always, then one or more per feature. */
export function planFromBrd(info: BrdInfo): PlannedScreen[] {
  const plan: PlannedScreen[] = []
  const push = (id: string, source: string) => {
    if (plan.some((p) => p.id === id)) return
    const t = TEMPLATES[id]
    plan.push({ id, name: t.name, audience: t.audience, source, links: t.links, build: () => t.build(info.product) })
  }
  push('sign-in', 'Every product')
  push('home', 'Every product')
  for (const f of info.features) {
    const rule = RULES.filter((r) => r.match.test(f.name))
    if (rule.length) rule.forEach((r) => r.ids.forEach((id) => push(id, `${f.source}: ${f.name}`)))
    else if (!plan.some((p) => p.id === slug(f.name))) {
      // A feature no template covers gets a generic list screen named after it.
      const id = slug(f.name)
      plan.push({ id, name: titleCase(f.name), audience: 'Officer app', source: `${f.source}: ${f.name}`, links: ['home'],
        build: () => [{ t: 'header', title: titleCase(f.name) }, { t: 'search', placeholder: `Search ${f.name.toLowerCase()}` }, { t: 'list', title: titleCase(f.name), rows: ['Item 1', 'Item 2', 'Item 3'] }, { t: 'button', label: 'Add new' }] })
    }
  }
  push('settings', 'Every product')
  return plan
}

/** The screen ids a BRD feature needs (used to count coverage). */
export function screensForFeature(name: string): string[] {
  const ids = RULES.filter((r) => r.match.test(name)).flatMap((r) => r.ids)
  return ids.length ? ids : [slug(name)]
}

export function newScreen(p: PlannedScreen, index: number): GenScreen {
  return { id: p.id, code: `P${String(index + 1).padStart(2, '0')}`, name: p.name, audience: p.audience, source: p.source, links: p.links,
    status: 'Planned', revision: 0, spec: { title: p.name, accent: ACCENTS.green, elements: p.build() }, history: [] }
}

/* ---------- Changing a screen with AI (rules until a model is connected) ---------- */
export interface ChangeResult { spec: ScreenSpec; changes: string[]; unknown: string[] }

const has = (spec: ScreenSpec, t: El['t']) => spec.elements.some((e) => e.t === t)
function insertAfterHeader(spec: ScreenSpec, el: El): ScreenSpec {
  const i = spec.elements.findIndex((e) => e.t === 'header')
  const els = [...spec.elements]
  els.splice(i + 1, 0, el)
  return { ...spec, elements: els }
}
function insertBeforeTabs(spec: ScreenSpec, el: El): ScreenSpec {
  const i = spec.elements.findIndex((e) => e.t === 'tabs')
  const els = [...spec.elements]
  if (i >= 0) els.splice(i, 0, el); else els.push(el)
  return { ...spec, elements: els }
}
const clean = (s: string) => s.trim().replace(/^["'“”]|["'“”.]$/g, '').trim()

export function aiChange(spec: ScreenSpec, prompt: string): ChangeResult {
  let s: ScreenSpec = JSON.parse(JSON.stringify(spec))
  const changes: string[] = []
  const unknown: string[] = []
  // Split into instructions at ; . newline "then", and at "and" when an action word follows it,
  // so "add a map and make it blue" is two changes but "add fields for name and phone" is one.
  const ACTION = '(?:add|remove|delete|drop|take|make|rename|retitle|change|move|put|show|title|switch|simplify|use|include|call)'
  const parts = prompt
    .split(new RegExp(`\\s*(?:;|\\n|\\.\\s+|,?\\s+(?:and\\s+)?then\\s+|,?\\s+and\\s+(?=${ACTION}\\b))\\s*`, 'i'))
    .map((p) => p.trim()).filter(Boolean)

  for (const raw of parts) {
    const p = raw.toLowerCase()
    let m: RegExpExecArray | null
    if (/remove|delete|drop|take out/.test(p)) {
      const kinds: [RegExp, El['t'], string][] = [[/search/, 'search', 'search bar'], [/map/, 'map', 'map'], [/chart|graph/, 'chart', 'chart'], [/list|table/, 'list', 'list'], [/button/, 'button', 'button'], [/form|field/, 'form', 'form'], [/tab/, 'tabs', 'tabs'], [/banner|notice|warning|message/, 'banner', 'banner'], [/stat|figure|number/, 'stats', 'figures']]
      const k = kinds.find(([re]) => re.test(p))
      if (k && has(s, k[1])) { s = { ...s, elements: s.elements.filter((e) => e.t !== k[1]) }; changes.push(`Removed the ${k[2]}`) }
      else unknown.push(raw)
    } else if ((m = /(?:rename|retitle|title|call it|heading)(?: (?:it|the screen|the title))?(?: to| as)?\s+(.+)/i.exec(raw))) {
      const title = clean(m[1])
      s = { ...s, title, elements: s.elements.map((e) => (e.t === 'header' ? { ...e, title } : e)) }
      changes.push(`Renamed the title to "${title}"`)
    } else if ((m = /(red|blue|green|purple|orange|teal|black)/.exec(p)) && /colou?r|accent|theme|make it|brand/.test(p)) {
      s = { ...s, accent: ACCENTS[m[1]] }
      changes.push(`Changed the accent colour to ${m[1]}`)
    } else if (/dark/.test(p)) { s = { ...s, dark: true }; changes.push('Switched to the dark theme') }
    else if (/light (mode|theme)/.test(p)) { s = { ...s, dark: false }; changes.push('Switched to the light theme') }
    else if (/search/.test(p) && /add|put|include|need/.test(p)) {
      if (has(s, 'search')) unknown.push(`${raw} (it already has one)`)
      else { s = insertAfterHeader(s, { t: 'search', placeholder: 'Search' }); changes.push('Added a search bar under the title') }
    } else if (/map/.test(p) && /add|show|include/.test(p)) {
      s = insertBeforeTabs(s, { t: 'map', pins: 5 }); changes.push('Added a map')
    } else if (/(chart|graph|trend)/.test(p) && /add|show|include/.test(p)) {
      const title = clean(/(?:of|for|showing)\s+(.+)/i.exec(raw)?.[1] ?? 'Trend')
      s = insertBeforeTabs(s, { t: 'chart', title: titleCase(title) }); changes.push(`Added a chart: ${titleCase(title)}`)
    } else if ((m = /button(?: called| named| labelled| saying| for)?\s+(.+)/i.exec(raw)) && /add|put|include/.test(p)) {
      const label = titleCase(clean(m[1]))
      s = insertBeforeTabs(s, { t: 'button', label }); changes.push(`Added a "${label}" button`)
    } else if ((m = /fields?(?: called| named| for)?\s+(.+)/i.exec(raw)) && /add|include|ask for/.test(p)) {
      const names = splitList(clean(m[1])).map(titleCase)
      const form = s.elements.find((e) => e.t === 'form') as Extract<El, { t: 'form' }> | undefined
      if (form) s = { ...s, elements: s.elements.map((e) => (e === form ? { ...form, fields: [...form.fields, ...names] } : e)) }
      else s = insertBeforeTabs(s, { t: 'form', fields: names })
      changes.push(`Added ${names.length > 1 ? 'fields' : 'a field'}: ${names.join(', ')}`)
    } else if (/(tab|navigation|bottom bar)/.test(p) && /add|include/.test(p)) {
      if (has(s, 'tabs')) unknown.push(`${raw} (it already has tabs)`)
      else { s = { ...s, elements: [...s.elements, officerTabs] }; changes.push('Added bottom tabs') }
    } else if ((m = /(?:banner|notice|warning|message|note)(?: saying| that says| with)?\s*(.*)/i.exec(raw)) && /add|show|include/.test(p)) {
      const text = clean(m[1]) || 'Important information'
      s = insertAfterHeader(s, { t: 'banner', text: titleCase(text), tone: /warn/.test(p) ? 'warn' : 'info' }); changes.push(`Added a ${/warn/.test(p) ? 'warning' : 'notice'}`)
    } else if ((m = /(?:list|table)(?: of| for)?\s*(.*)/i.exec(raw)) && /add|show|include/.test(p)) {
      const title = titleCase(clean(m[1]) || 'Items')
      s = insertBeforeTabs(s, { t: 'list', title, rows: ['Item 1', 'Item 2', 'Item 3'] }); changes.push(`Added a list: ${title}`)
    } else if (/(button).*(top|first|up)/.test(p)) {
      const btn = s.elements.find((e) => e.t === 'button')
      if (btn) { s = insertAfterHeader({ ...s, elements: s.elements.filter((e) => e !== btn) }, btn); changes.push('Moved the main button to the top') }
      else unknown.push(raw)
    } else if (/simplif|clean|less clutter|declutter/.test(p)) {
      const before = s.elements.length
      s = { ...s, elements: s.elements.filter((e) => e.t !== 'banner' && e.t !== 'stats') }
      if (s.elements.length < before) changes.push('Simplified: removed the notice and the figures'); else unknown.push(raw)
    } else unknown.push(raw)
  }
  return { spec: s, changes, unknown }
}

export const CHANGE_IDEAS = ['Add a search bar', 'Add a map', 'Make it blue', 'Add a button called Export', 'Add a field for phone number', 'Remove the chart', 'Rename the title to My visits', 'Move the button to the top']

/** Links that point at a screen that does not exist (route check). */
export function deadEnds(screens: GenScreen[]): { from: string; to: string }[] {
  const ids = new Set(screens.map((s) => s.id))
  return screens.flatMap((s) => s.links.filter((l) => !ids.has(l)).map((to) => ({ from: s.name, to })))
}
