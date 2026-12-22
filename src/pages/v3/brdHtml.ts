// Builds the BRD editor HTML in the GREEN document style (GTD), as in the GACT 2.0 PRD:
// numbered sections, "Table N.N:" captions, an S.No column on every table and a document
// identification table at the top. Colours and fonts come from the .brd-doc styles in studio.css.
import type { BrdDocument, BrdBlock, ExpressIntake } from '../../api/expressBrd'

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** "3. Scope" or "3) Scope" from the model becomes "Scope"; the number is added here. */
const unnumber = (t: string) => t.replace(/^\s*\d+(\.\d+)*[.)]?\s+/, '').trim()

/** IDs such as BR-INS-001 get non-breaking hyphens so they never wrap inside a table cell. */
const cell = (t: string) => esc(/^[A-Z]{2,}(-[A-Z0-9]+)+$/.test(t.trim()) ? t.trim().replace(/-/g, '\u2011') : t)

function table(caption: string, columns: string[], rows: string[][]): string {
  const head = `<tr><th><p>S.No</p></th>${columns.map((c) => `<th><p>${esc(c)}</p></th>`).join('')}</tr>`
  const body = rows.map((r, i) => `<tr><td><p>${i + 1}</p></td>${r.map((c) => `<td><p>${cell(c)}</p></td>`).join('')}</tr>`).join('')
  return `<p><strong>${esc(caption)}</strong></p><table><tbody>${head}${body}</tbody></table>`
}

function block(raw: Partial<BrdBlock>, section: number, counters: { table: number; sub: number }): string {
  // Any field may be missing (for example from an older server); treat it as empty.
  const b: BrdBlock = { kind: raw.kind ?? 'paragraph', text: raw.text ?? '', items: raw.items ?? [], caption: raw.caption ?? '', columns: raw.columns ?? [], rows: raw.rows ?? [] }
  switch (b.kind) {
    case 'paragraph':
      return b.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('')
    case 'bullets':
      return b.items.length ? `<ul>${b.items.filter((i) => i.trim()).map((i) => `<li><p>${esc(i.trim())}</p></li>`).join('')}</ul>` : ''
    case 'subheading':
      return b.text.trim() ? `<h3>${section}.${++counters.sub} ${esc(unnumber(b.text))}</h3>` : ''
    case 'table':
      if (!b.columns.length || !b.rows.length) return ''
      return table(`Table ${section}.${++counters.table}: ${b.caption.replace(/^table\s*[\d.]*:?\s*/i, '').trim() || 'Details'}`, b.columns, b.rows)
    default:
      return ''
  }
}

export interface BrdMeta {
  intake: ExpressIntake
  author: string
  model: string
}

/** The whole BRD as editor HTML. All text is escaped. */
export function brdToHtml(doc: BrdDocument, meta: BrdMeta): string {
  const { intake } = meta
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const tbc = (v: string | null | undefined) => (v && v.trim()) || 'To be confirmed'
  const ident: string[][] = [
    ['Document', doc.title || 'Business Requirements Document'],
    ['Document type', 'Business Requirements Document (BRD), GACT Express track'],
    ['Source', `GACT intake ${intake.id}${intake.status === 'draft' ? ' (draft)' : ''}`],
    ['Business owner', tbc(intake.business_owner)],
    ['Named user', tbc(intake.named_user)],
    ...(intake.tier ? [['Tier', intake.tier]] : []),
    ...(intake.research_cap_usd != null ? [['Research cap', `USD ${intake.research_cap_usd.toLocaleString('en-GB')}`]] : []),
    ['Author', meta.author],
    ['Version', '0.1 Draft'],
    ['Date', today],
    ['Classification', 'D2 Internal'],
    ['Status', 'Draft for review and approval'],
    ['AI drafting', `Drafted by AI (${meta.model}). A person must review and approve it.`],
  ]

  const title = doc.title || 'Business Requirements Document'
  let html = `<h1>${esc(title)}</h1>`
  if (doc.summary?.trim()) html += `<p>${esc(doc.summary.trim())}</p>`
  html += table('Table 0.1: Document identification', ['Field', 'Value'], ident)

  ;(doc.sections ?? []).forEach((s, i) => {
    const n = i + 1
    const counters = { table: 0, sub: 0 }
    // An older server sends { heading, content } instead of blocks; show its text as paragraphs.
    const legacy = (s as { content?: string }).content
    const blocks: Partial<BrdBlock>[] = s.blocks ?? (legacy ? [{ kind: 'paragraph', text: legacy.replace(/\n+/g, '\n\n') }] : [])
    html += `<h2>${n}. ${esc(unnumber(s.heading ?? ''))}</h2>`
    html += blocks.map((b) => block(b, n, counters)).join('')
  })
  return html
}
