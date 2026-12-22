import { useState } from 'react'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import type { Tone } from '../../data/mock'
import {
  BR_TOTAL, RELEASE, owners, pendingBrs, setTesting, today, uatCases, uatDefects, uatStatus, useTesting,
  type CaseResult, type DefectState, type Owner, type PendingBr, type UatCase, type UatDefect,
} from '../../data/testing'
import { useStore } from '../../state/store'
import '../../styles/testing.css'

const resultTone: Record<CaseResult, Tone> = { Pass: 'green', Defect: 'red', 'Not run': 'grey' }
const defectTone: Record<DefectState, Tone> = { Open: 'red', Retest: 'blue', Closed: 'green' }

/** S37 UAT and acceptance (FR-TST-09): cases per BR on synthetic data; a BR is accepted only when its named business owner signs. */
export default function Uat() {
  const { user, log, toast, addTask } = useStore()
  const t = useTesting()
  const u = uatStatus(t)
  const myOwner = owners.find((o) => o.name === user.name)
  const [ownerView, setOwnerView] = useState<string>(myOwner && myOwner.accepted < myOwner.total ? myOwner.id : 'bg')
  const [runCase, setRunCase] = useState<UatCase | null>(null)
  const [defectText, setDefectText] = useState('')
  const [defectError, setDefectError] = useState('')
  const [draftOpen, setDraftOpen] = useState(false)

  const allDefects: UatDefect[] = [...uatDefects, ...t.uat.added].map((d) => ({ ...d, state: u.defectState(d) }))
  const openDefects = allDefects.filter((d) => d.state !== 'Closed')
  const casesRun = 205 + uatCases.filter((c) => u.results(c) !== 'Not run').length

  const isSigned = (b: PendingBr) => t.uat.signed.includes(b.br)
  const brReady = (b: PendingBr) => b.cases.every((id) => u.results(uatCases.find((c) => c.id === id)!) === 'Pass')
  const ownerOf = (b: PendingBr) => owners.find((o) => o.id === b.owner)!
  const isOwner = (o: Owner) => user.name === o.name && user.role === o.role
  function whyNot(b: PendingBr): string | null {
    const o = ownerOf(b)
    if (!isOwner(o)) return `Only ${o.name} (${o.role}), the named business owner, can sign ${b.br}. You are ${user.name}, ${user.role}.`
    if (!brReady(b)) {
      const bad = b.cases.map((id) => uatCases.find((c) => c.id === id)!).filter((c) => u.results(c) !== 'Pass')
      return `${b.br} has ${bad.length} case${bad.length > 1 ? 's' : ''} not passed: ${bad.map((c) => `${c.name} (${u.results(c)})`).join(', ')}.`
    }
    return null
  }

  const mine = pendingBrs.filter((b) => !isSigned(b) && myOwner && b.owner === myOwner.id && isOwner(myOwner))
  const mineReady = mine.filter(brReady)

  function sign(list: PendingBr[]) {
    if (!list.length) return
    setTesting((s) => ({ ...s, uat: { ...s.uat, signed: [...s.uat.signed, ...list.map((b) => b.br)] } }))
    log('Signed BR acceptance', `${list.map((b) => b.br).join(', ')} by ${user.name}, ${user.role}`)
    toast(`${list.length} BR${list.length > 1 ? 's' : ''} accepted by ${user.name}.`)
  }

  function recordResult(c: UatCase, result: CaseResult) {
    if (result === 'Defect') {
      if (defectText.trim().length < 5) { setDefectError('Say what went wrong in a few words.'); return }
      const id = `BUG-0${143 + t.uat.added.length}`
      const d: UatDefect = { id, title: defectText.trim(), severity: 'Medium', owner: 'Zain Israr', state: 'Open', note: `From UAT case ${c.name}, ${c.br}`, caseId: c.id }
      setTesting((s) => ({ ...s, uat: { ...s.uat, results: { ...s.uat.results, [c.id]: 'Defect' }, added: [...s.uat.added, d] } }))
      addTask({ title: `${id} ${d.title} (${c.br})`, assignee: 'ZI', due: '19 Dec', column: 'To do', tag: 'Bug', tagTone: 'red' })
      log('Recorded UAT defect', `${id} on ${c.name}, ${c.br}, synthetic data`)
      toast(`${id} added to the bug register for build ${RELEASE}.`, 'red')
    } else {
      setTesting((s) => ({ ...s, uat: { ...s.uat, results: { ...s.uat.results, [c.id]: 'Pass' } } }))
      log('Recorded UAT result', `${c.name}, ${c.br}: Pass, by ${user.name} on synthetic data`)
      toast(`${c.name} passed.`)
    }
    setRunCase(null)
    setDefectText('')
  }

  function moveDefect(d: UatDefect) {
    if (d.state === 'Open') {
      setTesting((s) => ({ ...s, uat: { ...s.uat, defects: { ...s.uat.defects, [d.id]: 'Retest' } } }))
      log('Defect ready for retest', `${d.id} ${d.title}`)
      return
    }
    setTesting((s) => ({
      ...s,
      uat: { ...s.uat, defects: { ...s.uat.defects, [d.id]: 'Closed' }, results: d.caseId ? { ...s.uat.results, [d.caseId]: 'Pass' } : s.uat.results },
    }))
    log('Closed defect after retest', `${d.id} ${d.title}, retested by ${user.name}`)
    toast(`${d.id} closed. Its case now passes.`)
  }

  const viewOwner = owners.find((o) => o.id === ownerView)!
  const viewList = pendingBrs.filter((b) => b.owner === ownerView)
  const ownersSigned = owners.filter((o) => o.accepted + u.signedFor(o) === o.total).length

  const signReason = !myOwner || !isOwner(myOwner)
    ? `You are not a named business owner of any open BR. Signed in as ${user.name}, ${user.role}.`
    : mine.length === 0 ? 'All your BRs are signed.' : `None of your ${mine.length} open BRs is ready: their cases have defects or have not run.`

  const keyFigures: KeyFigure[] = [
    { label: 'BRs accepted', value: `${u.accepted} of ${BR_TOTAL}`, tone: 'blue', trend: `${u.pct} per cent` },
    { label: 'Cases run', value: casesRun, tone: 'blue', trend: 'On synthetic data' },
    {
      label: 'Defects', value: openDefects.length + 6, tone: openDefects.length ? 'red' : 'green', trend: `${openDefects.length} open on this screen`,
      why: openDefects.length ? {
        reasons: openDefects.map((d) => `${d.id} ${d.title}, ${d.state}`),
        facts: [{ fact: `${openDefects.length} open defects block their BRs`, source: 'Bug register, build ' + RELEASE }],
        rationale: 'A BR with a failing case cannot be signed until its defect is retested and closed.',
        validation: 'AI checked each open defect against the cases it blocks.',
      } : undefined,
    },
    { label: 'Owners signed', value: `${ownersSigned} of ${owners.length}`, tone: ownersSigned === owners.length ? 'green' : 'amber' },
  ]

  return (
    <Page
      code="S37"
      crumbs={[{ label: 'Verify and test', to: '/test' }, { label: 'UAT' }, { label: RELEASE }]}
      actions={{
        primary: { label: mineReady.length ? `Sign off my BRs (${mineReady.length})` : 'Sign off my BRs', onClick: () => sign(mineReady), disabled: mineReady.length === 0, reason: signReason },
        secondary: [
          { label: 'Draft defect', onClick: () => { setDraftOpen(true) } },
          { label: 'Remind owners', onClick: () => {
            const waiting = owners.filter((o) => o.accepted + u.signedFor(o) < o.total)
            log('Reminded business owners', waiting.map((o) => o.name).join(', '))
            toast(`Reminder sent to ${waiting.map((o) => o.name).join(' and ')}.`, 'blue')
          } },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        '19 of Bernard\'s 50 BRs are left; most take under 2 minutes. The voice brief defect is fixed in build 2.0.0-rc3.',
        'The ledger defect is a missing currency column; Julie can sign the other cases now.',
      ]}
    >
      <div className="grid g-3">
        <Panel title="Acceptance by business owner" id="owners">
          <ul className="tst-list">
            {owners.map((o) => {
              const acc = o.accepted + u.signedFor(o)
              const done = acc === o.total
              return (
                <li key={o.id} className="tst-item" style={{ display: 'block' }}>
                  <div className="tst-progress-head">
                    <button className="tst-btn-link" onClick={() => setOwnerView(o.id)} aria-pressed={ownerView === o.id}>{o.name}{o.area ? `, ${o.area}` : ''}</button>
                    <Badge tone={done ? 'green' : acc / o.total < 0.5 ? 'amber' : 'blue'}>{done ? 'Signed' : `${acc} of ${o.total}`}</Badge>
                  </div>
                  <div className="tst-track" style={{ marginTop: 8 }} role="progressbar" aria-label={`${o.name} acceptance`} aria-valuenow={acc} aria-valuemin={0} aria-valuemax={o.total}>
                    <div className={`tst-fill ${done ? '' : acc / o.total < 0.5 ? 'amber' : 'blue'}`} style={{ width: `${(acc / o.total) * 100}%` }} />
                  </div>
                  <span className="muted small">{o.role}</span>
                </li>
              )
            })}
          </ul>
          <p className="tst-note">Synthetic data only. Each BR is accepted by its named owner.</p>
        </Panel>

        <Panel title="Cases" id="cases">
          <DataTable<UatCase>
            caption="UAT cases per BR"
            rows={uatCases}
            rowKey={(c) => c.id}
            columns={[
              { key: 'n', header: 'Case', primary: true, render: (c) => c.name },
              { key: 'br', header: 'BR', render: (c) => c.br },
              { key: 't', header: 'Tester', render: (c) => c.tester },
              {
                key: 'r', header: 'Result', render: (c) => {
                  const r = u.results(c)
                  return r === 'Not run'
                    ? <button className="btn btn-secondary btn-sm" onClick={() => { setDefectError(''); setRunCase(c) }} aria-label={`Run ${c.name}`}>Run</button>
                    : <Badge tone={resultTone[r]}>{r}</Badge>
                },
              },
            ]}
          />
        </Panel>

        <Panel title="Open defects" id="defects" sub="bug register">
          <ul className="tst-list">
            {openDefects.map((d) => (
              <li key={d.id} className="tst-item">
                <div className="tst-item-main"><span className="tst-item-title">{d.id} {d.title}</span><span className="muted small">{d.severity}, {d.owner}. {d.note}</span></div>
                <div className="tst-item-side">
                  <Badge tone={defectTone[d.state]}>{d.state}</Badge>
                  <button className="btn btn-ghost btn-sm" onClick={() => moveDefect(d)}>{d.state === 'Open' ? 'Fixed' : 'Retest passes'}</button>
                </div>
              </li>
            ))}
            {openDefects.length === 0 && <li className="tst-item">No open defects.</li>}
          </ul>
        </Panel>
      </div>

      <Panel title={`BRs waiting for ${viewOwner.name}`} id="brs" className="mt" sub={`${viewList.filter((b) => !isSigned(b)).length} open. Select another owner on the left.`}>
        <DataTable<PendingBr>
          caption={`BRs waiting for ${viewOwner.name}`}
          rows={viewList.slice(0, 10)}
          rowKey={(b) => b.br}
          columns={[
            { key: 'br', header: 'BR', primary: true, render: (b) => b.br },
            { key: 't', header: 'What it covers', render: (b) => b.title },
            { key: 's', header: 'Status', render: (b) => isSigned(b) ? <Badge tone="green">Accepted</Badge> : brReady(b) ? <Badge tone="blue">Ready to sign</Badge> : <Badge tone="amber">Cases open</Badge> },
            {
              key: 'a', header: 'Sign', render: (b) => {
                if (isSigned(b)) return <span className="muted small">Signed</span>
                const reason = whyNot(b)
                return reason
                  ? <span className="disabled-reason small">{reason}</span>
                  : <button className="btn btn-primary btn-sm" onClick={() => sign([b])}>Sign {b.br}</button>
              },
            },
          ]}
        />
        {viewList.length > 10 && <p className="tst-note">Showing 10 of {viewList.length}. Sign off my BRs signs every ready BR you own at once.</p>}
      </Panel>

      <Modal open={runCase !== null} title={`Run case: ${runCase?.name ?? ''}`} onClose={() => setRunCase(null)}>
        {runCase && (
          <div className="stack">
            <p>{runCase.br}, tester {runCase.tester}. Use the synthetic data set UAT-3; no real records are used.</p>
            <button className="btn btn-primary" onClick={() => recordResult(runCase, 'Pass')}>Record pass</button>
            <Field label="Or describe the defect" htmlFor="uat-defect" error={defectError}>
              <textarea id="uat-defect" className="input" rows={2} value={defectText} onChange={(e) => { setDefectText(e.target.value); setDefectError('') }} />
            </Field>
            <button className="btn btn-secondary" onClick={() => recordResult(runCase, 'Defect')}>Record defect</button>
          </div>
        )}
      </Modal>

      <Modal open={draftOpen} title="Draft defect" onClose={() => setDraftOpen(false)}>
        <div className="stack">
          <AiPanel title="AI suggestion">
            <p>Most likely defect from today's notes: "Board pack email date in US format" on BR-PMO-008. Choose a case and record it.</p>
          </AiPanel>
          <p>Pick the case the defect belongs to:</p>
          {uatCases.map((c) => (
            <button key={c.id} className="btn btn-secondary btn-sm" onClick={() => { setDraftOpen(false); setDefectError(''); setDefectText(c.id === 'c9' ? 'Board pack email date in US format' : ''); setRunCase(c) }}>{c.name}, {c.br}</button>
          ))}
          <p className="muted small">Recorded: {today()}. Defects go to the bug register for build {RELEASE}.</p>
        </div>
      </Modal>
    </Page>
  )
}
