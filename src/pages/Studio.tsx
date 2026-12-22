import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Link, useSearchParams } from 'react-router-dom'
import { Badge, Modal, Page, Sparkle } from '../components/ui'
import { SecondFactorModal } from '../components/Decision'
import { DocToolbar as Toolbar } from '../components/DocToolbar'
import BrdFlow from './v3/BrdFlow'
import { useStore } from '../state/store'
import { BRD_HTML, BRD_REQUIRED, COMPARE, DOC_META, PRD_HTML, PRD_REQUIRED, sampleAcceptance, sampleDraft, type DocKind } from '../data/studioDocs'
import '../styles/studio.css'

const STAGES = ['Draft', 'Challenger', 'Technical', 'Owner', 'CEO'] as const
const STAGE_ACTION = ['Send to challenger', 'Send to technical', 'Technical approve', 'Owner accept', 'CEO approve']

/* ---------- Reading sections and checks from the document ---------- */
interface Section { index: number; title: string; pos: number; from: number; to: number; empty: boolean }
interface MissingAcceptance { id: string; requirement: string; from: number; to: number }

function readSections(doc: PMNode): Section[] {
  const out: (Section & { text: string })[] = []
  doc.forEach((node, offset) => {
    if (node.type.name === 'heading' && node.attrs.level === 2) {
      const end = offset + node.nodeSize
      out.push({ index: out.length, title: node.textContent.trim(), pos: offset, from: end, to: end, empty: true, text: '' })
    } else if (out.length) {
      const s = out[out.length - 1]
      s.to = offset + node.nodeSize
      s.text += ` ${node.textContent}`
    }
  })
  return out.map(({ text, ...s }) => ({ ...s, empty: !text.trim() }))
}

/** FR-DEF-02: every functional requirement needs an acceptance condition. */
function readMissingAcceptance(doc: PMNode, sections: Section[]): MissingAcceptance[] {
  const fr = sections.find((s) => s.title === 'Functional requirements')
  if (!fr) return []
  const missing: MissingAcceptance[] = []
  doc.nodesBetween(fr.from, fr.to, (node, pos) => {
    if (node.type.name !== 'table') return true
    let col = -1
    node.forEach((row, rowOffset, rowIndex) => {
      const rowPos = pos + 1 + rowOffset
      if (rowIndex === 0) {
        row.forEach((cell, _o, i) => { if (cell.textContent.trim().toLowerCase() === 'acceptance') col = i })
        return
      }
      if (col < 0) return
      row.forEach((cell, cellOffset, i) => {
        if (i !== col || cell.textContent.trim()) return
        const cellPos = rowPos + 1 + cellOffset
        missing.push({ id: row.child(0).textContent.trim() || `Row ${rowIndex}`, requirement: row.childCount > 1 ? row.child(1).textContent.trim() : '', from: cellPos + 1, to: cellPos + cell.nodeSize - 1 })
      })
    })
    return false
  })
  return missing
}

const storageKey = (kind: DocKind) => `gact.studio.doc.${kind}`

/* ---------- AI assist ---------- */
type Suggestion =
  | { kind: 'draft'; section: Section; html: string; replace: boolean }
  | { kind: 'acceptance'; rows: (MissingAcceptance & { text: string })[] }
  | { kind: 'gaps' }

/* ---------- One document in the editor ---------- */
function DocWorkspace({ kind, setKind, stage, setStage }: { kind: DocKind; setKind: (k: DocKind) => void; stage: number; setStage: (n: number) => void }) {
  const { can, log, toast, user, addDecision } = useStore()
  const meta = DOC_META[kind]
  const required = kind === 'brd' ? BRD_REQUIRED : PRD_REQUIRED
  const frozen = stage >= STAGES.length
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)
  const [compare, setCompare] = useState(false)
  const [twoFactor, setTwoFactor] = useState(false)
  const saveTimer = useRef<number>()

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false } }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: 'Write this section, or ask AI to draft it', showOnlyCurrent: false }),
      CharacterCount,
    ],
    content: localStorage.getItem(storageKey(kind)) ?? (kind === 'brd' ? BRD_HTML : PRD_HTML),
    editable: !frozen,
    editorProps: { attributes: { class: 'doc-body', 'aria-label': `${meta.label} document` }, scrollMargin: { top: 110, bottom: 40, left: 0, right: 0 }, scrollThreshold: { top: 110, bottom: 40, left: 0, right: 0 } },
    onUpdate: ({ editor: e }) => {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        localStorage.setItem(storageKey(kind), e.getHTML())
        setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))
      }, 600)
    },
  })

  useEffect(() => { editor?.setEditable(!frozen) }, [editor, frozen])
  useEffect(() => () => window.clearTimeout(saveTimer.current), [])

  const info = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return { sections: [] as Section[], current: -1, words: 0, missing: [] as MissingAcceptance[] }
      const sections = readSections(e.state.doc)
      const at = e.state.selection.from
      const current = sections.reduce((acc, s) => (s.pos <= at ? s.index : acc), -1)
      return { sections, current, words: e.storage.characterCount?.words?.() ?? 0, missing: kind === 'prd' ? readMissingAcceptance(e.state.doc, sections) : [] }
    },
  }) ?? { sections: [], current: -1, words: 0, missing: [] }

  const emptyRequired = required.filter((r) => { const s = info.sections.find((x) => x.title === r); return !s || s.empty })
  const currentSection = info.sections[info.current]

  let blocker = ''
  if (emptyRequired.length) blocker = `Fill the required ${emptyRequired.length === 1 ? 'section' : 'sections'} first: ${emptyRequired.join(', ')}.`
  else if (info.missing.length) blocker = `${info.missing.length} requirement${info.missing.length > 1 ? 's have' : ' has'} no acceptance condition: ${info.missing.map((m) => m.id).join(', ')}.`
  else if (stage === 4 && !can('approve')) blocker = `Only the CEO can approve. You are signed in as ${user.role}.`

  const goTo = useCallback((pos: number) => {
    if (!editor) return
    editor.chain().focus().setTextSelection(pos + 1).run()
    const el = editor.view.nodeDOM(pos) as HTMLElement | null
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [editor])

  function advance() {
    if (stage === 4) { setTwoFactor(true); return }
    log(STAGE_ACTION[stage], `Ples SMS ${meta.label} ${meta.version}`)
    toast(`${STAGE_ACTION[stage]}: done.`)
    setStage(stage + 1)
  }

  function applySuggestion() {
    if (!editor || !suggestion) return
    if (suggestion.kind === 'draft') {
      const s = info.sections.find((x) => x.title === suggestion.section.title)
      if (!s) return
      editor.chain().focus().insertContentAt({ from: s.from, to: s.to }, suggestion.html).run()
      log('Confirmed AI draft', `${meta.label} ${s.title}`)
      toast(`AI draft added to ${s.title}.`, 'violet')
    }
    if (suggestion.kind === 'acceptance') {
      // Fill from the last row up, so earlier positions stay valid.
      const chain = editor.chain().focus()
      ;[...suggestion.rows].sort((a, b) => b.from - a.from).forEach((r) => chain.insertContentAt({ from: r.from, to: r.to }, `<p>${r.text}</p>`))
      chain.run()
      log('Confirmed AI acceptance conditions', suggestion.rows.map((r) => r.id).join(', '))
      toast('Acceptance conditions added.', 'violet')
    }
    setSuggestion(null)
  }

  const action = frozen
    ? undefined
    : { label: STAGE_ACTION[stage], onClick: advance, disabled: !!blocker, reason: blocker }

  return (
    <Page
      code="S07"
      crumbs={[{ label: 'Prove and define', to: '/prove' }, { label: 'Ples SMS' }, { label: `${meta.label} ${meta.version}` }]}
      title="BRD and PRD studio"
      headerExtra={
        <div className="doc-switch seg static" role="tablist" aria-label="Document">
          {(['brd', 'prd'] as DocKind[]).map((k) => (
            <button key={k} role="tab" aria-selected={k === kind} className={k === kind ? 'on' : ''} onClick={() => setKind(k)}>{DOC_META[k].label}</button>
          ))}
        </div>
      }
      actions={{
        primary: action,
        secondary: [
          { label: `Compare with ${kind === 'brd' ? 'V1.2' : 'V1.0'}`, onClick: () => setCompare(true) },
          { label: 'Screen designer', to: '/define/screens' },
        ],
      }}
    >
      <ol className="stepper studio-stepper" aria-label="Review stages">
        {STAGES.map((s, i) => (
          <li key={s} style={{ display: 'contents' }}>
            <span className={`step ${i < stage ? 'done' : ''} ${i === stage ? 'current' : ''}`} aria-current={i === stage ? 'step' : undefined}>
              <span className="step-dot">{i < stage ? '✓' : ''}</span>{s}
            </span>
            {i < STAGES.length - 1 && <span className="step-line" aria-hidden="true" />}
          </li>
        ))}
      </ol>

      {frozen && (
        <div className="frozen-banner" role="status">
          <Badge tone="green">Approved and frozen</Badge>
          <span>This baseline is read only. Changes now need a change request.</span>
          <Link to="/service-desk" className="link-btn">Raise a change request</Link>
        </div>
      )}
      {!frozen && blocker && <p className="disabled-reason studio-blocker" role="status">{blocker}</p>}

      <div className="studio">
        {/* Outline, read from the document's section headings */}
        <aside className="studio-outline card" aria-label="Outline">
          <div className="outline-head">
            <h2 className="card-title">Outline</h2>
            <span className="muted small">{meta.standard}</span>
          </div>
          <nav>
            {info.sections.map((s) => {
              const isRequired = required.includes(s.title)
              const flag = isRequired && s.empty
              return (
                <button key={`${s.index}-${s.title}`} className={`ol-item ${s.index === info.current ? 'on' : ''}`} onClick={() => goTo(s.pos)} aria-current={s.index === info.current}>
                  <span className="ol-num">{s.index}</span>
                  <span className="ol-title">{s.title || 'Untitled section'}</span>
                  {flag ? <span className="ol-flag" title="Required section is empty" aria-label="required, empty">!</span>
                    : isRequired ? <span className="ol-done" aria-label="required, written">✓</span> : null}
                </button>
              )
            })}
          </nav>
          <select className="input outline-jump" aria-label="Go to section" value={info.current} onChange={(e) => { const s = info.sections[Number(e.target.value)]; if (s) goTo(s.pos) }}>
            {info.sections.map((s) => <option key={s.index} value={s.index}>{s.index} {s.title}</option>)}
          </select>
        </aside>

        {/* The document */}
        <section className="studio-editor" aria-label={`${meta.label} editor`}>
          {editor && <Toolbar editor={editor} readOnly={frozen} />}
          <div className="doc-canvas">
            <div className={`doc-page ${frozen ? 'read-only' : ''}`}>
              <EditorContent editor={editor} />
            </div>
          </div>
          <div className="status-bar">
            <span>{info.words.toLocaleString('en-US')} words</span>
            <span>{required.length - emptyRequired.length} of {required.length} required sections written</span>
            {kind === 'prd' && <span>{info.missing.length ? `${info.missing.length} without acceptance` : 'Every requirement has acceptance'}</span>}
            <span className="grow" />
            <span>{frozen ? 'Read only' : savedAt ? `Saved ${savedAt}` : 'Saved on this device'}</span>
          </div>
        </section>

        {/* AI assist: drafts change nothing until a person inserts them */}
        <aside className="studio-ai" aria-label="AI assist">
          <div className="ai-panel">
            <h2 className="ai-title"><Sparkle /> AI assist</h2>
            <p className="small">Working on: <strong>{currentSection ? `${currentSection.index} ${currentSection.title}` : 'click in the document'}</strong></p>
            <div className="ai-actions-col">
              <button className="btn btn-secondary btn-sm" disabled={frozen || !currentSection}
                onClick={() => currentSection && setSuggestion({ kind: 'draft', section: currentSection, html: sampleDraft(currentSection.title), replace: !currentSection.empty })}>
                {currentSection && !currentSection.empty ? 'Suggest a rewrite' : 'Draft this section'}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => setSuggestion({ kind: 'gaps' })}>Find gaps</button>
              {kind === 'prd' && (
                <button className="btn btn-secondary btn-sm" disabled={frozen || !info.missing.length}
                  onClick={() => setSuggestion({ kind: 'acceptance', rows: info.missing.map((m) => ({ ...m, text: sampleAcceptance(m.requirement) })) })}>
                  Write acceptance tests
                </button>
              )}
            </div>
            <p className="muted small">Sample drafts until an AI model is connected. Nothing changes until you insert it.</p>
          </div>

          {suggestion?.kind === 'draft' && (
            <div className="ai-panel suggestion">
              <h3 className="ai-title small-title"><Sparkle /> {suggestion.replace ? 'Rewrite' : 'Draft'}: {suggestion.section.title}</h3>
              <div className="suggestion-preview" dangerouslySetInnerHTML={{ __html: suggestion.html }} />
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-ai btn-sm" onClick={applySuggestion}>{suggestion.replace ? 'Replace section' : 'Insert'}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setSuggestion(null)}>Discard</button>
              </div>
            </div>
          )}

          {suggestion?.kind === 'acceptance' && (
            <div className="ai-panel suggestion">
              <h3 className="ai-title small-title"><Sparkle /> Acceptance conditions</h3>
              <ul className="list-plain">
                {suggestion.rows.map((r) => <li key={r.id} className="small sugg-row"><strong>{r.id}</strong> {r.text}</li>)}
              </ul>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-ai btn-sm" onClick={applySuggestion}>Add to table</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setSuggestion(null)}>Discard</button>
              </div>
            </div>
          )}

          {suggestion?.kind === 'gaps' && (
            <div className="ai-panel suggestion">
              <h3 className="ai-title small-title"><Sparkle /> Gaps found</h3>
              {emptyRequired.length === 0 && info.missing.length === 0 ? <p className="small">No gaps. Every required section is written{kind === 'prd' ? ' and every requirement has acceptance' : ''}.</p> : (
                <ul className="list-plain">
                  {emptyRequired.map((t) => {
                    const s = info.sections.find((x) => x.title === t)
                    return <li key={t} className="sugg-row small"><span>{t} is empty</span>{s && <button className="link-btn" onClick={() => goTo(s.pos)}>Go to</button>}</li>
                  })}
                  {info.missing.map((m) => <li key={m.id} className="sugg-row small"><span>{m.id} has no acceptance</span><button className="link-btn" onClick={() => { editor?.chain().focus().setTextSelection(m.from).scrollIntoView().run() }}>Go to</button></li>)}
                </ul>
              )}
              <button className="btn btn-ghost btn-sm" onClick={() => setSuggestion(null)}>Close</button>
            </div>
          )}
        </aside>
      </div>

      <Modal open={compare} title={`Compare ${meta.label} ${meta.version} with ${kind === 'brd' ? 'V1.2' : 'V1.0'}`} onClose={() => setCompare(false)}>
        <ul className="list-plain">
          {COMPARE[kind].map((c) => <li key={c.section} className="list-row"><span>{c.section}</span><Badge tone={c.tone}>{c.change}</Badge></li>)}
        </ul>
      </Modal>

      <SecondFactorModal
        open={twoFactor}
        action={`CEO approval of Ples SMS ${meta.label} ${meta.version}`}
        onClose={() => setTwoFactor(false)}
        onVerified={() => {
          setTwoFactor(false)
          setStage(STAGES.length)
          log('CEO approved and froze baseline', `Ples SMS ${meta.label} ${meta.version}`)
          addDecision({ decision: `Approve Ples SMS ${meta.label} ${meta.version}, baseline frozen`, options: 'Approve, return', review: 'G3' })
          toast('Approved. Baseline frozen.')
        }}
      />
    </Page>
  )
}

/** S07 BRD and PRD studio: the document in an editor, BX1 outline, review stepper and AI assist (FR-DEF-01 to 05). */
export default function Studio() {
  // ?doc=brd or ?doc=prd picks the document, so the Express path can link to each step.
  const [params, setParams] = useSearchParams()
  const fromUrl = params.get('doc')
  const kind: DocKind = fromUrl === 'prd' || fromUrl === 'brd' ? fromUrl : ((localStorage.getItem('gact.studio.kind') as DocKind) || 'brd')
  const setKind = useCallback((k: DocKind) => setParams((p) => { const n = new URLSearchParams(p); n.set('doc', k); return n }, { replace: true }), [setParams])
  useEffect(() => { if (fromUrl !== kind) setKind(kind) }, [fromUrl, kind, setKind])
  const [stages, setStages] = useState<Record<DocKind, number>>(() => {
    try { return { brd: 1, prd: 0, ...JSON.parse(localStorage.getItem('gact.studio.stages') ?? '{}') } } catch { return { brd: 1, prd: 0 } }
  })
  useEffect(() => { localStorage.setItem('gact.studio.kind', kind) }, [kind])
  const setStage = useMemo(() => (n: number) => setStages((s) => {
    const next = { ...s, [kind]: n }
    localStorage.setItem('gact.studio.stages', JSON.stringify(next))
    return next
  }), [kind])
  // The BRD opens as the Express flow: ask for an outline, approve it, then write the BRD.
  if (kind === 'brd') return <BrdFlow />
  return <DocWorkspace key={kind} kind={kind} setKind={setKind} stage={stages[kind]} setStage={setStage} />
}
