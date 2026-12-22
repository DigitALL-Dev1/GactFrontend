import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, DataTable, Page, Panel, type KeyFigure } from '../../components/ui'
import {
  DESIGN_AUDIT_KEY, DESIGN_SCREEN, REVISIONS_KEY, appendDesignAudit, describeDiff, diffLayouts, loadDesignAudit, loadRevisions,
  nextLabel, revisionTone, saveRevisions, stamp, type DesignAuditRow, type MockLayout, type ScreenRevision,
} from '../../data/design'
import { useStore } from '../../state/store'
import { MockScreen } from './ScreenDesignerV3'
import '../../styles/design.css'

type Mode = 'sbs' | 'overlay' | 'slider'
const num = (r: ScreenRevision) => (r.version === 'V2.5' ? 0 : 100) + (Number(r.label.slice(1)) || 0)
const name = (r: ScreenRevision) => (r.version === 'V2.7' ? r.label : `${r.version} ${r.label}`)
const DIFF_WORDS: Record<keyof MockLayout, string[]> = {
  kpiTiles: ['tiles'], chartFull: ['full width'], planLabel: ['label'], kfRight: ['key figures'], panelGap: ['px between'], tipsPanel: ['tips'],
}

/** S19 Screen history and compare (FR-DEF-10, 11): every revision and baseline, compare any two, restore as draft, nothing deleted. */
export default function ScreenHistory() {
  const { user, log, toast } = useStore()
  const navigate = useNavigate()
  const [all, setAll] = useState<ScreenRevision[]>(() => loadRevisions())
  const [audit, setAudit] = useState<DesignAuditRow[]>(() => loadDesignAudit())
  // Another tab working on S18 updates this history live.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === REVISIONS_KEY) setAll(loadRevisions())
      if (e.key === DESIGN_AUDIT_KEY) setAudit(loadDesignAudit())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const clientOnly = user.role === 'Client viewer'
  const revisions = useMemo(
    () => all.filter((r) => r.screen === DESIGN_SCREEN.code && (!clientOnly || r.status === 'Approved')).sort((a, b) => num(b) - num(a)),
    [all, clientOnly],
  )
  const [aId, setAId] = useState(() => revisions[1]?.id ?? revisions[0]?.id)
  const [bId, setBId] = useState(() => revisions[0]?.id)
  const a = revisions.find((r) => r.id === aId) ?? revisions[1] ?? revisions[0]
  const b = revisions.find((r) => r.id === bId) ?? revisions[0]
  const [mode, setMode] = useState<Mode>('sbs')
  const [opacity, setOpacity] = useState(50)
  const [wipe, setWipe] = useState(50)
  const [showV25, setShowV25] = useState(false)

  if (!a || !b) {
    return <Page code="S19" title="Screen history and compare"><p>No approved baseline is shared with you yet.</p></Page>
  }

  const diffs = diffLayouts(a.layout, b.layout)
  const between = revisions.filter((r) => num(r) > Math.min(num(a), num(b)) && num(r) <= Math.max(num(a), num(b)))
  function answeredBy(k: keyof MockLayout): string {
    for (const r of between) {
      const c = r.changes.find((ch) => DIFF_WORDS[k].some((w) => ch.change.toLowerCase().includes(w)))
      if (c) return `${name(r)}, ${c.note !== null ? `note ${c.note}` : 'prompt'}${r.cr ? `, ${r.cr}` : ''}`
    }
    return 'Earlier round'
  }

  const v27 = revisions.filter((r) => r.version === 'V2.7')
  const v25 = revisions.filter((r) => r.version === 'V2.5' && !r.baseline)
  const baselines = revisions.filter((r) => r.status === 'Approved')
  const crs = [...new Set(revisions.map((r) => r.cr).filter((c): c is string => !!c))]
  const contributors = new Set(revisions.flatMap((r) => [r.author.replace(/^AI, for /, ''), ...(r.contributors ?? [])]))
  const latest = v27[0]

  function pick(r: ScreenRevision) {
    if (r.id === b.id) return
    setAId(b.id)
    setBId(r.id)
  }

  function restore() {
    if (clientOnly) return
    const src = a
    const label = nextLabel(all)
    const rev: ScreenRevision = {
      id: `S45-${label}-${Date.now()}`, screen: DESIGN_SCREEN.code, label, version: DESIGN_SCREEN.version, author: user.name, time: stamp(),
      status: 'Draft', prompt: `Restored from ${name(src)}`, layout: { ...src.layout }, notes: [], changes: [{ note: null, change: `Restored as draft from ${name(src)}` }],
      tokenCost: 0, from: src.id, screenshot: src.screenshot, screenshotName: src.screenshotName,
    }
    // Nothing is deleted: the previous latest is kept and marked superseded unless it is a baseline.
    const next = [...all.map((r) => (latest && r.id === latest.id && r.status !== 'Approved' ? { ...r, status: 'Superseded' as const } : r)), rev]
    saveRevisions(next)
    setAll(next)
    appendDesignAudit({ who: user.name, action: 'Restored as draft', revision: label, detail: `From ${name(src)}` })
    setAudit(loadDesignAudit())
    setBId(rev.id)
    setAId(src.id)
    log('Restored revision as draft', `S45 ${name(src)} as ${label}`)
    toast(`${label} started as a draft from ${name(src)}. Open it in the designer to continue.`)
  }

  const frame = (r: ScreenRevision, withDiffs: boolean) => <MockScreen layout={r.layout} diffs={withDiffs ? diffs : undefined} label={`${name(r)}, ${r.status}`} />
  const caption = (r: ScreenRevision) => `${name(r)}, ${r.baseline ? (r.version === 'V2.5' ? 'V2.5 baseline' : 'approved baseline') : r.status.toLowerCase()}`

  const keyFigures: KeyFigure[] = [
    { label: 'Revisions', value: revisions.length, tone: 'grey', trend: 'Across V2.5 and V2.7' },
    { label: 'Baselines', value: baselines.length, tone: 'green' },
    { label: 'Contributors', value: contributors.size, tone: 'blue', trend: [...contributors].join(', ') },
    { label: 'Change requests', value: crs.length, tone: crs.length ? 'amber' : 'grey', trend: crs.join(', ') || 'None' },
  ]
  const answers = diffs.map(answeredBy)
  const tips = [
    diffs.length === 0
      ? `${name(a)} and ${name(b)} look the same. Pick another revision in the timeline to compare.`
      : `${name(a)} and ${name(b)} differ in ${diffs.length} place${diffs.length > 1 ? 's' : ''}. ${answers.filter((x) => x.includes('CR-')).length} answer a change request; the rest came from notes or the prompt.`,
    `Nothing is deleted. Restore as draft starts ${nextLabel(all)} from ${name(a)} and keeps every revision.`,
  ]

  return (
    <Page
      code="S19"
      title="Screen history and compare"
      crumbs={[{ label: 'Prove and define', to: '/define' }, { label: 'Screen history' }, { label: `${DESIGN_SCREEN.code} ${DESIGN_SCREEN.name}` }]}
      actions={{
        primary: { label: 'Open in designer', onClick: () => navigate('/define/screens') },
        secondary: clientOnly ? [] : [{ label: 'Restore as draft', onClick: restore, reason: `Starts a new revision from ${name(a)}` }],
      }}
      keyFigures={keyFigures}
      tips={tips}
      tipsBasis="Tips compare the two chosen revisions and the notes and change requests that produced them."
    >
      {clientOnly && <p className="disabled-reason">Client viewers see approved baselines only.</p>}
      <div className="v3-grid v3-history">
        <Panel id="s19-timeline" title={`Timeline, ${DESIGN_SCREEN.code}`} sub="click to compare">
          <div role="list">
            {v27.map((r) => (
              <button key={r.id} type="button" role="listitem" className={`v3-timeline-item ${r.id === a.id ? 'on-a' : ''} ${r.id === b.id ? 'on-b' : ''}`} onClick={() => pick(r)} aria-label={`${name(r)}, ${r.status}. Compare with ${name(b)}`}>
                <span>
                  <strong>{r.label}{r.baseline ? `, ${r.version} baseline` : ''}</strong>
                  <br /><span className="muted small">{r.status === 'Changes asked' ? `${r.author.replace(/^AI, for /, '')}: changes asked` : r.author}, {r.time}</span>
                </span>
                <Badge tone={revisionTone(r.status)}>{r.status === 'Changes asked' ? 'Changes' : r.status}</Badge>
              </button>
            ))}
            {crs.map((c) => (
              <div key={c} role="listitem" className="v3-timeline-item" style={{ cursor: 'default' }}>
                <span><strong>{c}</strong><br /><span className="muted small">{c === 'CR-0007' ? 'Key figures to right column' : 'Change to the approved baseline'}</span></span>
                <Badge tone="blue">Change</Badge>
              </div>
            ))}
            {revisions.filter((r) => r.version === 'V2.5' && r.baseline).map((r) => (
              <button key={r.id} type="button" role="listitem" className={`v3-timeline-item ${r.id === a.id ? 'on-a' : ''} ${r.id === b.id ? 'on-b' : ''}`} onClick={() => pick(r)}>
                <span><strong>V2.5 baseline, {r.label}</strong><br /><span className="muted small">{r.author}, {r.time}</span></span>
                <Badge tone="green">Approved</Badge>
              </button>
            ))}
            {v25.length > 0 && (
              <button type="button" className="v3-timeline-item" aria-expanded={showV25} onClick={() => setShowV25(!showV25)}>
                <span><strong>V2.5 R1 to R{v25.length}</strong><br /><span className="muted small">{v25.length} rounds, 2 contributors</span></span>
                <Badge tone="grey">Kept</Badge>
              </button>
            )}
            {showV25 && v25.map((r) => (
              <button key={r.id} type="button" role="listitem" className={`v3-timeline-item ${r.id === a.id ? 'on-a' : ''} ${r.id === b.id ? 'on-b' : ''}`} style={{ paddingLeft: 24 }} onClick={() => pick(r)}>
                <span>V2.5 {r.label}<br /><span className="muted small">{r.author}, {r.time}</span></span>
                <Badge tone="grey">Kept</Badge>
              </button>
            ))}
          </div>
          <p className="muted small mt">Nothing can be deleted. Amber marks the left revision, violet the right.</p>
        </Panel>

        <div className="stack">
          <Panel id="s19-compare" title={`Compare ${name(a)} and ${name(b)}`} badge={<Badge tone="violet">{diffs.length} difference{diffs.length === 1 ? '' : 's'}</Badge>}>
            <div className="v3-tools">
              <div className="row" role="radiogroup" aria-label="Compare mode">
                {([['sbs', 'Side by side'], ['overlay', 'Overlay'], ['slider', 'Slider']] as [Mode, string][]).map(([m, l]) => (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} className={`v3-tool ${mode === m ? 'on' : ''}`} onClick={() => setMode(m)}>{l}</button>
                ))}
              </div>
              <span className="grow" />
              <label className="small muted" htmlFor="cmp-a">Left</label>
              <select id="cmp-a" className="input" style={{ width: 'auto', minHeight: 36, padding: '4px 8px' }} value={a.id} onChange={(e) => setAId(e.target.value)}>
                {revisions.map((r) => <option key={r.id} value={r.id}>{name(r)}</option>)}
              </select>
              <label className="small muted" htmlFor="cmp-b">Right</label>
              <select id="cmp-b" className="input" style={{ width: 'auto', minHeight: 36, padding: '4px 8px' }} value={b.id} onChange={(e) => setBId(e.target.value)}>
                {revisions.map((r) => <option key={r.id} value={r.id}>{name(r)}</option>)}
              </select>
            </div>

            {mode === 'sbs' && (
              <div className="v3-compare-sbs">
                <figure style={{ margin: 0 }}>
                  <div className="v3-compare-frame">{frame(a, false)}</div>
                  <figcaption className="v3-caption" style={{ textAlign: 'center', fontWeight: 600 }}>{caption(a)}</figcaption>
                </figure>
                <figure style={{ margin: 0 }}>
                  <div className="v3-compare-frame">{frame(b, true)}</div>
                  <figcaption className="v3-caption" style={{ textAlign: 'center', fontWeight: 600 }}>{caption(b)}</figcaption>
                </figure>
              </div>
            )}

            {mode === 'overlay' && (
              <>
                <div className="v3-compare-stack">
                  <div className="layer">{frame(a, false)}</div>
                  <div className="layer" style={{ opacity: opacity / 100 }}>{frame(b, true)}</div>
                  <span className="v3-tag" style={{ left: 6 }}>{name(a)}</span>
                  <span className="v3-tag" style={{ right: 6 }}>{name(b)}, {opacity}%</span>
                </div>
                <div className="row mt" style={{ justifyContent: 'center' }}>
                  <label htmlFor="ov-op" className="small">Opacity of {name(b)}</label>
                  <input id="ov-op" type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} style={{ width: 240, accentColor: 'var(--violet)' }} />
                </div>
              </>
            )}

            {mode === 'slider' && (
              <div className="v3-compare-stack">
                <div className="layer">{frame(a, false)}</div>
                <div className="layer" style={{ clipPath: `inset(0 0 0 ${wipe}%)` }}>{frame(b, true)}</div>
                <span className="v3-tag" style={{ left: 6 }}>{name(a)}</span>
                <span className="v3-tag" style={{ right: 6 }}>{name(b)}</span>
                <input className="v3-wipe-range" type="range" min={0} max={100} value={wipe} onChange={(e) => setWipe(Number(e.target.value))} aria-label={`Wipe between ${name(a)} and ${name(b)}`} aria-valuetext={`${wipe} per cent ${name(a)}`} />
                <div className="v3-wipe" style={{ left: `${wipe}%` }} aria-hidden="true"><span className="v3-wipe-handle">↔</span></div>
              </div>
            )}

            <ol className="list-plain mt" aria-label="Differences">
              {diffs.length === 0 && <li className="muted">No layout differences between these two revisions.</li>}
              {diffs.map((k, i) => (
                <li key={k} className="list-row">
                  <span><Badge tone="violet">{i + 1}</Badge> {describeDiff(k, a.layout, b.layout)}</span>
                  <span className="muted small">Answers {answers[i]}</span>
                </li>
              ))}
            </ol>
            <p className="muted small" style={{ textAlign: 'right' }}>Any two revisions, across versions</p>
          </Panel>

          <Panel id="s19-audit" title={`Audit trail, ${DESIGN_SCREEN.code}`} sub={`${audit.length} events`}>
            <DataTable
              caption="Who did what and when on S45"
              rowKey={(r) => r.id}
              rows={audit}
              columns={[
                { key: 'time', header: 'Time', render: (r) => r.time },
                { key: 'who', header: 'Who', render: (r) => r.who.startsWith('AI') ? <span style={{ color: 'var(--violet-fg)' }}>{r.who}</span> : r.who, primary: true },
                { key: 'action', header: 'Action', render: (r) => r.action },
                { key: 'rev', header: 'Revision', render: (r) => r.revision },
                { key: 'detail', header: 'Detail', render: (r) => r.detail },
              ]}
            />
          </Panel>
        </div>
      </div>
    </Page>
  )
}
