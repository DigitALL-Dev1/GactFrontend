import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AiPanel, Badge, DataTable, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import {
  RELEASE, SCREENS_TOTAL, a11yColumns, a11yFailures, a11yScreens, a11yStatus, browserMatrix, checklistDoneAtStart, manualChecklist,
  screenGroups, setTesting, useTesting,
} from '../../data/testing'
import { useStore } from '../../state/store'
import '../../styles/testing.css'

/** S39 Accessibility and compatibility (FR-TST-06): WCAG 2.2 AA by screen and theme, manual checklist, browser and device matrix. */
export default function Accessibility() {
  const { user, log, toast, addTask } = useStore()
  const t = useTesting()
  const a = a11yStatus(t)
  const [running, setRunning] = useState(false)
  const [cell, setCell] = useState<{ screen: string; col: string } | null>(null)
  const [view, setView] = useState<'devices' | 'groups'>('devices')
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const failing = (screen: string, col: string) => !a.fixed && !!a11yFailures[`${screen}|${col}`]
  const failKeys = Object.keys(a11yFailures)
  const ticked = (id: string) => t.a11y.checklist[id] ?? checklistDoneAtStart.includes(id)

  function runChecks() {
    setRunning(true)
    log('Started accessibility checks', `WCAG 2.2 AA, ${SCREENS_TOTAL} screens, 4 themes, ${RELEASE}`)
    timer.current = window.setTimeout(() => {
      setTesting((s) => ({ ...s, a11y: { ...s.a11y, rerun: true } }))
      setRunning(false)
      const issues = t.a11y.tokenFixed ? 0 : failKeys.length
      log('Finished accessibility checks', `${issues} issues`, 'axe runner VPS2')
      toast(issues ? `Checks finished: ${issues} contrast issues in the dark theme.` : 'Checks finished: no WCAG 2.2 AA issues.', issues ? 'red' : 'green')
    }, 1600)
  }

  function raiseDefect(key: string) {
    if (t.a11y.defects.includes(key)) return
    const [screen, col] = key.split('|')
    addTask({ title: `A11y defect: ${screen}, ${col}`, assignee: 'JH', due: '19 Dec', column: 'To do', tag: 'Accessibility', tagTone: 'red' })
    setTesting((s) => ({ ...s, a11y: { ...s.a11y, defects: [...s.a11y.defects, key] } }))
    log('Raised accessibility defect', `${screen}, ${col}: ${a11yFailures[key]}`)
  }

  function draftDefects() {
    const todo = failKeys.filter((k) => !t.a11y.defects.includes(k) && !a.fixed)
    if (!todo.length) { toast('No failures without a defect.', 'blue'); return }
    todo.forEach(raiseDefect)
    toast(`${todo.length} defects added to the bug register for build ${RELEASE}.`)
  }

  function tick(id: string, v: boolean) {
    setTesting((s) => ({ ...s, a11y: { ...s.a11y, checklist: { ...s.a11y.checklist, [id]: v } } }))
    const item = manualChecklist.find((c) => c.id === id)!
    log(v ? 'Ticked manual check' : 'Unticked manual check', `${item.group}: ${item.item}, by ${user.name}`)
  }

  const keyFigures: KeyFigure[] = [
    {
      label: 'WCAG issues', value: a.issues, tone: a.issues ? 'amber' : 'green', trend: 'Automated, every theme',
      why: a.issues ? {
        reasons: failKeys.map((k) => `${k.replace('|', ', ')}: ${a11yFailures[k]}`),
        facts: [{ fact: 'Muted text token in the dark theme is 3.9 to 1', source: 'axe run, VPS2' }, { fact: 'WCAG 1.4.3 needs 4.5 to 1', source: 'NFR-022' }],
        rationale: 'Both failures share one design token, so one change fixes both.',
        validation: 'AI recomputed contrast with the proposed token: 4.6 to 1.',
      } : undefined,
    },
    { label: 'Screens checked', value: `${SCREENS_TOTAL} of ${SCREENS_TOTAL}`, tone: 'green' },
    { label: 'Browsers', value: '6 of 6', tone: 'green', trend: 'Agreed in the NFRs' },
    { label: 'Devices', value: '5 of 6', tone: 'amber', trend: 'Android 9 outside the matrix' },
  ]

  return (
    <Page
      code="S39"
      crumbs={[{ label: 'Verify and test', to: '/test' }, { label: 'Accessibility' }, { label: RELEASE }]}
      actions={{
        primary: { label: running ? 'Checking' : 'Run checks', onClick: runChecks, disabled: running, reason: 'Checks are running.' },
        secondary: [
          { label: 'Draft defect', onClick: draftDefects },
          { label: 'Manual checklist', onClick: () => document.getElementById('manual-checklist')?.scrollIntoView({ behavior: 'smooth' }) },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'Both issues are the muted text token in the dark theme at 3.9 to 1. Raising it to 4.6 to 1 fixes S20 and S22 together.',
        'The Android 9 phone fails only on the voice card; it is outside the agreed matrix unless the field teams use it.',
      ]}
    >
      {a.issues === 0 && a.checklistComplete
        ? <p className="tst-banner green">Accessibility passes: no automated issues and the manual checklist is complete. <Link to="/test">Back to S33</Link></p>
        : <p className="tst-banner amber">Accessibility does not pass yet: {a.issues} automated issue{a.issues === 1 ? '' : 's'}, manual checklist {a.checklistDone} of {manualChecklist.length}.</p>}

      <div className="grid g-wide-left">
        <Panel title="WCAG 2.2 AA by screen and theme" id="wcag" sub={`10 of ${SCREENS_TOTAL} screens shown`}>
          <div className="tst-matrix-wrap">
            <table className="tst-matrix">
              <caption className="sr-only">WCAG 2.2 AA results by screen and theme. Select a result for details.</caption>
              <thead><tr><td />{a11yColumns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
              <tbody>
                {a11yScreens.map((s) => (
                  <tr key={s}>
                    <th scope="row">{s}</th>
                    {a11yColumns.map((c) => {
                      const f = failing(s, c)
                      return (
                        <td key={c}>
                          <button className={`tst-cell ${f ? 'fail' : 'pass'}`} onClick={() => setCell({ screen: s, col: c })} aria-label={`${s}, ${c}: ${running ? 'checking' : f ? 'contrast failure' : 'pass'}`}>
                            {running ? '...' : f ? 'Contrast' : 'Pass'}
                          </button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {a.issues > 0 && (
            <AiPanel
              title="Suggested fix"
              confirmLabel={t.a11y.tokenFixed ? 'Token change committed' : 'Commit token change'}
              onConfirm={t.a11y.tokenFixed ? undefined : () => {
                setTesting((s) => ({ ...s, a11y: { ...s.a11y, tokenFixed: true, rerun: false } }))
                log('Confirmed AI accessibility fix', 'Dark theme muted text token raised to 4.6 to 1')
                toast('Token change committed. Run checks to confirm the fix.', 'violet')
              }}
            >
              <p>Raise the dark theme muted text token from 3.9 to 4.6 to 1. It fixes S20 and S22 and changes no other screen below AA.</p>
              {t.a11y.tokenFixed && <p className="small mt">Committed. Run checks to verify.</p>}
            </AiPanel>
          )}
        </Panel>

        <div className="stack">
          <Panel title="Browser and device matrix" id="matrix" actions={
            <select className="input tst-select" aria-label="Matrix view" value={view} onChange={(e) => setView(e.target.value as 'devices' | 'groups')}>
              <option value="devices">By browser or device</option>
              <option value="groups">By screen group</option>
            </select>
          }>
            {view === 'devices' ? (
              <DataTable
                caption="Browser and device matrix"
                rows={browserMatrix}
                rowKey={(r) => r.device}
                columns={[
                  { key: 'd', header: 'Browser or device', primary: true, render: (r) => r.device },
                  { key: 'r', header: 'Result', render: (r) => <Badge tone={r.tone}>{r.result}</Badge> },
                  { key: 'n', header: 'Note', render: (r) => r.note },
                ]}
              />
            ) : (
              <DataTable
                caption="Pass or fail per screen group"
                rows={screenGroups}
                rowKey={(g) => g}
                columns={[
                  { key: 'g', header: 'Screen group', primary: true, render: (g) => g },
                  { key: 'desk', header: 'Desktop browsers', render: () => <Badge tone="green">Pass</Badge> },
                  { key: 'and', header: 'Android 13 and 14', render: () => <Badge tone="green">Pass</Badge> },
                  { key: 'a9', header: 'Android 9', render: (g) => g === 'Define and design' ? <Badge tone="amber">Voice card</Badge> : <Badge tone="green">Pass</Badge> },
                ]}
              />
            )}
            <p className="tst-note">The matrix is agreed in the NFRs. Devices outside it are reported, not blocking.</p>
          </Panel>

          <div id="manual-checklist">
            <Panel title="Manual keyboard and screen reader checklist" id="checklist" badge={<Badge tone={a.checklistComplete ? 'green' : 'amber'}>{a.checklistDone} of {manualChecklist.length}</Badge>}>
              {(['Keyboard', 'Screen reader'] as const).map((g) => (
                <fieldset key={g} style={{ border: 0, padding: 0, margin: '0 0 8px' }}>
                  <legend className="tst-item-title">{g}</legend>
                  {manualChecklist.filter((c) => c.group === g).map((c) => (
                    <label key={c.id} className="tst-check">
                      <input type="checkbox" checked={ticked(c.id)} onChange={(e) => tick(c.id, e.target.checked)} />
                      <span>{c.item}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
              <p className="tst-note">Recorded beside the automated results. Each tick is logged with your name.</p>
            </Panel>
          </div>
        </div>
      </div>

      <Modal open={cell !== null} title={cell ? `${cell.screen}, ${cell.col}` : ''} onClose={() => setCell(null)}>
        {cell && (() => {
          const key = `${cell.screen}|${cell.col}`
          const f = failing(cell.screen, cell.col)
          return f ? (
            <div className="stack">
              <p><Badge tone="red">Contrast</Badge> {a11yFailures[key]}</p>
              {t.a11y.defects.includes(key)
                ? <p className="muted">A defect is already in the bug register.</p>
                : <button className="btn btn-primary" onClick={() => { raiseDefect(key); toast('Defect added to the bug register.'); setCell(null) }}>Create defect</button>}
            </div>
          ) : (
            <p><Badge tone="green">Pass</Badge> No WCAG 2.2 AA issues found{cell.col === 'Keyboard' || cell.col === 'Screen reader' ? ' in the manual pass' : ' by the automated check'}.</p>
          )
        })()}
      </Modal>
    </Page>
  )
}
