// Formatting toolbar for the TipTap document editors (BRD and PRD studio, Express BRD).
import type { ReactNode } from 'react'
import { useEditorState, type Editor } from '@tiptap/react'

function ToolButton({ label, onClick, active, disabled, children }: { label: string; onClick: () => void; active?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" className={`tb-btn ${active ? 'on' : ''}`} aria-label={label} title={label} aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {children}
    </button>
  )
}

export function DocToolbar({ editor, readOnly }: { editor: Editor; readOnly: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'), italic: e.isActive('italic'), underline: e.isActive('underline'), strike: e.isActive('strike'),
      bullet: e.isActive('bulletList'), ordered: e.isActive('orderedList'), quote: e.isActive('blockquote'),
      h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }), table: e.isActive('table'),
      canUndo: e.can().undo(), canRedo: e.can().redo(),
    }),
  })
  const block = s.h2 ? 'h2' : s.h3 ? 'h3' : 'p'
  const c = () => editor.chain().focus()
  const off = readOnly
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      <ToolButton label="Undo" disabled={off || !s.canUndo} onClick={() => c().undo().run()}>↶</ToolButton>
      <ToolButton label="Redo" disabled={off || !s.canRedo} onClick={() => c().redo().run()}>↷</ToolButton>
      <span className="tb-sep" />
      <select className="tb-select" aria-label="Text style" value={block} disabled={off}
        onChange={(e) => { const v = e.target.value; if (v === 'p') c().setParagraph().run(); else c().toggleHeading({ level: v === 'h2' ? 2 : 3 }).run() }}>
        <option value="p">Normal text</option>
        <option value="h2">Section heading</option>
        <option value="h3">Sub-heading</option>
      </select>
      <span className="tb-sep" />
      <ToolButton label="Bold" active={s.bold} disabled={off} onClick={() => c().toggleBold().run()}><strong>B</strong></ToolButton>
      <ToolButton label="Italic" active={s.italic} disabled={off} onClick={() => c().toggleItalic().run()}><em>I</em></ToolButton>
      <ToolButton label="Underline" active={s.underline} disabled={off} onClick={() => c().toggleUnderline().run()}><u>U</u></ToolButton>
      <ToolButton label="Strikethrough" active={s.strike} disabled={off} onClick={() => c().toggleStrike().run()}><s>S</s></ToolButton>
      <span className="tb-sep" />
      <ToolButton label="Bulleted list" active={s.bullet} disabled={off} onClick={() => c().toggleBulletList().run()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4" cy="6" r="1.4" fill="currentColor" /><circle cx="4" cy="12" r="1.4" fill="currentColor" /><circle cx="4" cy="18" r="1.4" fill="currentColor" /></svg>
      </ToolButton>
      <ToolButton label="Numbered list" active={s.ordered} disabled={off} onClick={() => c().toggleOrderedList().run()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M10 6h10M10 12h10M10 18h10" /><text x="1" y="8" fontSize="7" fill="currentColor" stroke="none">1</text><text x="1" y="14" fontSize="7" fill="currentColor" stroke="none">2</text><text x="1" y="20" fontSize="7" fill="currentColor" stroke="none">3</text></svg>
      </ToolButton>
      <ToolButton label="Quote" active={s.quote} disabled={off} onClick={() => c().toggleBlockquote().run()}>❝</ToolButton>
      <span className="tb-sep" />
      <ToolButton label="Insert table" disabled={off} onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18M9 4v16M15 4v16" /></svg>
      </ToolButton>
      {s.table && !off && (
        <>
          <button type="button" className="tb-text" onMouseDown={(e) => e.preventDefault()} onClick={() => c().addRowAfter().run()}>+ Row</button>
          <button type="button" className="tb-text" onMouseDown={(e) => e.preventDefault()} onClick={() => c().addColumnAfter().run()}>+ Column</button>
          <button type="button" className="tb-text" onMouseDown={(e) => e.preventDefault()} onClick={() => c().deleteRow().run()}>Delete row</button>
        </>
      )}
      <span className="tb-sep" />
      <ToolButton label="Clear formatting" disabled={off} onClick={() => c().unsetAllMarks().clearNodes().run()}>T<sub>×</sub></ToolButton>
    </div>
  )
}
