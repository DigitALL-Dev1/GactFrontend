import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import { Page, Panel } from '../../components/ui'
import { DocToolbar } from '../../components/DocToolbar'
import { ApiError } from '../../api/gactAuth'
import {
  generateBrdDocument, generateBrdOutline, getSavedBrd, listExpressIntakes, saveBrd,
  type BrdOutline, type BrdSection, type ExpressIntake,
} from '../../api/expressBrd'
import { useStore } from '../../state/store'
import { brdToHtml } from './brdHtml'
import '../../styles/studio.css'

type Phase = 'loading' | 'ask' | 'outlining' | 'outline' | 'writing' | 'document'
type Source = 'ai' | 'manual'

/** The BRD flow in order: ask for an outline, review it, write the BRD, then edit and save it. */
const FLOW = ['Intake', 'Outline', 'BRD', 'Edit and save'] as const
const PHASE_STEP: Record<Phase, number> = { loading: 0, ask: 0, outlining: 1, outline: 1, writing: 2, document: 3 }

const BLANK_BRD = '<h1>Business Requirements Document</h1><p></p>'

const errorText = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong. Please try again.')

const timeText = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })


/** Word count and save state under the page. */
function StatusBar({ editor, status }: { editor: NonNullable<ReturnType<typeof useEditor>>; status: string }) {
  const words = useEditorState({ editor, selector: ({ editor: e }) => (e.storage.characterCount?.words() as number | undefined) ?? 0 })
  return (
    <div className="status-bar">
      <span>{words} {words === 1 ? 'word' : 'words'}</span>
      <span role="status" aria-live="polite">{status}</span>
      <span>Ctrl+S to save</span>
    </div>
  )
}

/**
 * Express BRD (S07): intake -> ask for an outline -> review and edit it -> AI writes the BRD -> edit and save.
 * "No, write it myself" skips the outline and AI steps and goes straight to the editor.
 * A saved BRD is loaded on return, so the person carries on where they left off.
 */
export default function BrdFlow() {
  const { log, toast, user, account } = useStore()
  const author = account?.title ? `${user.name}, ${account.title}` : user.name
  const navigate = useNavigate()
  const [phase, setPhase] = useState<Phase>('loading')
  const [intake, setIntake] = useState<ExpressIntake | null>(null)
  const [outline, setOutline] = useState<BrdOutline | null>(null)
  const [source, setSource] = useState<Source | null>(null)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const intakeId = intake?.id ?? null
  const current = PHASE_STEP[phase]
  const skipped = source === 'manual'

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false } }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder: 'Start writing, or add a section heading from the toolbar' }),
      CharacterCount,
    ],
    content: '',
    editorProps: { attributes: { class: 'doc-body', 'aria-label': 'BRD document' } },
    onUpdate: () => setDirty(true),
  })

  // The newest intake of this account is the one the BRD is written from; a saved BRD opens in the editor.
  useEffect(() => {
    if (!editor) return
    let cancelled = false
    ;(async () => {
      try {
        const list = await listExpressIntakes()
        if (cancelled) return
        const first = list[0] ?? null
        setIntake(first)
        if (!first) { setError('Describe the problem in an intake first, then come back here.'); setPhase('ask'); return }
        const saved = await getSavedBrd(first.id)
        if (cancelled) return
        if (saved) {
          editor.commands.setContent(saved.html, { emitUpdate: false })
          setSource(saved.source ?? 'manual')
          setSavedAt(saved.updated_at)
          setDirty(false)
          setPhase('document')
        } else {
          setPhase('ask')
        }
      } catch (e) {
        if (!cancelled) { setError(errorText(e)); setPhase('ask') }
      }
    })()
    return () => { cancelled = true }
  }, [editor])

  const save = useCallback(async (kind: Source, quiet = false) => {
    if (intakeId == null || !editor) return false
    if (!editor.getText().trim()) { setError('Write something in the BRD before saving.'); return false }
    setSaving(true); setError(null)
    try {
      const res = await saveBrd(intakeId, editor.getHTML(), kind)
      setSavedAt(res.updated_at)
      setDirty(false)
      if (!quiet) toast('BRD saved.', 'green')
      log('Saved BRD', `Intake ${intakeId}`)
      return true
    } catch (e) {
      setError(errorText(e))
      return false
    } finally {
      setSaving(false)
    }
  }, [intakeId, editor, toast, log])

  // Ctrl+S / Cmd+S saves while the editor is open, instead of the browser's "save page".
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => {
    if (phase !== 'document') return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void saveRef.current(source ?? 'manual')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, source])

  // Warn before closing or reloading the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  async function askOutline() {
    if (intakeId == null) return
    setPhase('outlining'); setError(null)
    try {
      const res = await generateBrdOutline(intakeId)
      setOutline(res.outline)
      setPhase('outline')
    } catch (e) {
      setError(errorText(e)); setPhase(outline ? 'outline' : 'ask')
    }
  }

  async function writeBrd() {
    if (intakeId == null || !outline || !editor) return
    const clean: BrdOutline = {
      title: outline.title.trim() || 'Business Requirements Document',
      sections: outline.sections.map((s) => ({ heading: s.heading.trim(), content: s.content.trim() })).filter((s) => s.heading),
    }
    if (!clean.sections.length) { setError('Keep at least one section with a heading.'); return }
    setPhase('writing'); setError(null)
    try {
      const res = await generateBrdDocument(intakeId, clean)
      if (!intake) return
      editor.commands.setContent(brdToHtml(res.document, { intake, author, model: res.model }), { emitUpdate: false })
      setSource('ai')
      setPhase('document')
      log('Generated BRD from approved outline', `Intake ${intakeId}`)
      // Keep the generated BRD even if the person leaves before pressing Save.
      const ok = await save('ai', true)
      toast(ok ? 'BRD written from the outline and saved.' : 'BRD written. Press Save to keep it.', 'violet')
      if (!ok) setDirty(true)
    } catch (e) {
      setError(errorText(e)); setPhase('outline')
    }
  }

  function writeMyself() {
    if (!editor) return
    editor.commands.setContent(BLANK_BRD, { emitUpdate: false })
    setSource('manual')
    setDirty(false)
    setError(null)
    setPhase('document')
    // Wait for the editor to be shown before placing the cursor.
    requestAnimationFrame(() => editor.commands.focus('end'))
  }

  /** Back to the start of the flow; the saved BRD stays until a new one is saved. */
  function startAgainWithAi() {
    if (dirty && !window.confirm('You have unsaved changes. Start again with AI anyway? Your last saved BRD is kept until you save a new one.')) return
    setOutline(null)
    setError(null)
    setPhase('ask')
  }

  function backToSaved() {
    setPhase('document')
    setError(null)
  }

  /* ----- Outline editing ----- */
  const setSection = (i: number, patch: Partial<BrdSection>) =>
    setOutline((o) => o && { ...o, sections: o.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const removeSection = (i: number) =>
    setOutline((o) => o && { ...o, sections: o.sections.filter((_, j) => j !== i) })
  const moveSection = (i: number, by: -1 | 1) =>
    setOutline((o) => {
      if (!o) return o
      const j = i + by
      if (j < 0 || j >= o.sections.length) return o
      const sections = [...o.sections]
      ;[sections[i], sections[j]] = [sections[j], sections[i]]
      return { ...o, sections }
    })
  const addSection = () =>
    setOutline((o) => o && { ...o, sections: [...o.sections, { heading: '', content: '' }] })

  /** Step state: steps skipped by "write it myself" are shown as skipped, not done. */
  function stepState(i: number): 'done' | 'current' | 'skipped' | '' {
    if (i === current) return 'current'
    if (i < current) return skipped && phase === 'document' && (i === 1 || i === 2) ? 'skipped' : 'done'
    return ''
  }

  const saveStatus = saving ? 'Saving…'
    : dirty ? 'Unsaved changes'
    : savedAt ? `Saved ${timeText(savedAt)}`
    : 'Not saved yet'

  const busy = phase === 'outlining' || phase === 'writing'

  return (
    <Page
      code="S07"
      crumbs={[{ label: 'Prove and define', to: '/prove' }, { label: 'BRD' }]}
      title="BRD and PRD studio"
      hideShare
    >
      <ol className="stepper studio-stepper" aria-label="BRD steps">
        {FLOW.map((s, i) => {
          const st = stepState(i)
          return (
            <li key={s} style={{ display: 'contents' }}>
              <span className={`step ${st === 'done' ? 'done' : ''} ${st === 'current' ? 'current' : ''}`} aria-current={st === 'current' ? 'step' : undefined} style={st === 'skipped' ? { opacity: 0.55 } : undefined}>
                <span className="step-dot">{st === 'done' ? '✓' : st === 'skipped' ? '–' : ''}</span>
                {s}{st === 'skipped' && <span className="small muted">&nbsp;(skipped)</span>}
              </span>
              {i < FLOW.length - 1 && <span className="step-line" aria-hidden="true" />}
            </li>
          )
        })}
      </ol>

      {intake && (
        <p className="small muted" style={{ margin: '0 0 12px' }}>
          <strong>Intake:</strong> {intake.problem || 'No problem statement yet'}
          {intake.business_owner && <> · <strong>Owner:</strong> {intake.business_owner}</>}
          {intake.status === 'draft' && <> · Draft intake</>}
        </p>
      )}

      {error && <p role="alert" className="studio-blocker" style={{ color: 'var(--red, #b42318)' }}>{error}</p>}

      {phase === 'loading' && <p className="muted">Loading your BRD…</p>}

      {phase === 'ask' && (
        <Panel title="Generate a BRD outline?" sub="The AI reads your intake and drafts the outline">
          <p>Do you want to generate a BRD outline from your intake?</p>
          <div className="row mt" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={askOutline} disabled={intakeId == null}>Yes, generate outline</button>
            <button className="btn btn-secondary" onClick={writeMyself} disabled={intakeId == null}>No, write it myself</button>
            {savedAt && <button className="btn btn-secondary" onClick={backToSaved}>Back to my saved BRD</button>}
          </div>
        </Panel>
      )}

      {busy && (
        <Panel title={phase === 'outlining' ? 'Writing the outline' : 'Writing the BRD'}>
          <p className="muted" role="status" aria-live="polite">
            The AI is working from your intake. This can take a minute.
          </p>
        </Panel>
      )}

      {phase === 'outline' && outline && (
        <Panel title="Review the outline" sub="Change, reorder, add or remove sections, then generate the BRD">
          <div className="field">
            <label htmlFor="brd-title">Document title</label>
            <input id="brd-title" className="input" value={outline.title} maxLength={200}
              onChange={(e) => setOutline({ ...outline, title: e.target.value })} />
          </div>
          <ol className="list-plain">
            {outline.sections.map((s, i) => (
              <li key={i} className="mt" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <strong style={{ minWidth: 24 }}>{i + 1}.</strong>
                  <input className="input" aria-label={`Section ${i + 1} heading`} placeholder="Section heading" value={s.heading} maxLength={200}
                    onChange={(e) => setSection(i, { heading: e.target.value })} style={{ flex: 1 }} />
                  <button type="button" className="btn btn-secondary btn-sm" aria-label={`Move section ${i + 1} up`} disabled={i === 0} onClick={() => moveSection(i, -1)}>↑</button>
                  <button type="button" className="btn btn-secondary btn-sm" aria-label={`Move section ${i + 1} down`} disabled={i === outline.sections.length - 1} onClick={() => moveSection(i, 1)}>↓</button>
                  <button type="button" className="btn btn-secondary btn-sm" aria-label={`Remove section ${i + 1}`} disabled={outline.sections.length === 1} onClick={() => removeSection(i)}>Remove</button>
                </div>
                <textarea className="input mt" aria-label={`Section ${i + 1} notes`} placeholder="What this section should cover" rows={2} value={s.content} maxLength={8000}
                  onChange={(e) => setSection(i, { content: e.target.value })} style={{ width: '100%' }} />
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-secondary btn-sm mt" onClick={addSection} disabled={outline.sections.length >= 20}>+ Add section</button>
          <div className="row mt" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={writeBrd}>Generate BRD from outline</button>
            <button className="btn btn-secondary" onClick={askOutline}>Regenerate outline</button>
            <button className="btn btn-secondary" onClick={writeMyself}>Skip, write it myself</button>
          </div>
        </Panel>
      )}

      <section className="studio-editor" aria-label="BRD editor" style={{ display: phase === 'document' ? 'block' : 'none' }}>
        {editor && <DocToolbar editor={editor} readOnly={false} />}
        <div className="doc-canvas">
          <div className="doc-page brd-doc" style={{ minHeight: 520 }}>
            <header className="brd-doc-head">
              <span>GACT Business Requirements Document · Express track</span>
              <img src="/green-digitall-logo.png" alt="GREEN DigitALL" />
            </header>
            <EditorContent editor={editor} />
            <footer className="brd-doc-foot">
              <span>GACT BRD, {author}</span>
              <span>Business, D2 Internal</span>
            </footer>
          </div>
        </div>
        {editor && <StatusBar editor={editor} status={saveStatus} />}
      </section>

      {phase === 'document' && (
        <div className="row mt" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => save(source ?? 'manual')} disabled={saving || (!dirty && !!savedAt)}>
            {saving ? 'Saving…' : dirty || !savedAt ? 'Save BRD' : 'Saved'}
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => navigate('/define/screens')}
            disabled={saving || dirty || !savedAt}
          >
            Next: Generate screens →
          </button>
          <button className="btn btn-secondary" onClick={startAgainWithAi} disabled={saving}>Start again with AI</button>
          {(dirty || !savedAt) && <span className="small muted">Save the BRD to continue.</span>}
        </div>
      )}
    </Page>
  )
}
