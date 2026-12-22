import { useState } from 'react'
import { AiPanel, Badge, Field, Modal, Page, Panel, Toggle, type KeyFigure } from '../../components/ui'
import { SecondFactorModal } from '../../components/Decision'
import { adrs as seedAdrs, aiDraftAdr, type Adr, type AdrState } from '../../data/arch2'
import type { Tone } from '../../data/mock'
import { useStore } from '../../state/store'
import '../../styles/arch2.css'

const stateBadge: Record<AdrState, { tone: Tone; label: string }> = {
  Draft: { tone: 'blue', label: 'Draft' },
  'For decision': { tone: 'blue', label: 'For decision' },
  'Waiting for CEO': { tone: 'amber', label: 'CEO' },
  Decided: { tone: 'green', label: 'Decided' },
  Superseded: { tone: 'grey', label: 'Superseded' },
}

function stamp() {
  const d = new Date()
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

/** S16 Decision records (FR-ARC-03). */
export default function DecisionRecords() {
  const { user, log, toast, can, addDecision } = useStore()
  const [list, setList] = useState<Adr[]>(seedAdrs)
  const [selId, setSelId] = useState('ADR-010')
  const [editing, setEditing] = useState(false)
  const [edit, setEdit] = useState({ context: '', consequences: '', links: '', newOption: '' })
  const [aiOpen, setAiOpen] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [form, setForm] = useState({ title: '', context: '', options: '', outsideLock: false, overBudget: false })
  const [decideOpen, setDecideOpen] = useState(false)
  const [choice, setChoice] = useState('')
  const [otp, setOtp] = useState(false)

  const adr = list.find((a) => a.id === selId) ?? list[0]
  const nextId = () => `ADR-${String(Math.max(...list.map((a) => Number(a.id.slice(4)))) + 1).padStart(3, '0')}`
  const forCeo = list.filter((a) => a.state === 'Waiting for CEO')
  const lockBlocked = forCeo.filter((a) => a.ceoReason === 'Outside DX1 stack lock')
  const readOnly = adr.state === 'Decided' || adr.state === 'Superseded'

  function patch(id: string, p: Partial<Adr>, history?: Adr['history'][number]) {
    setList((l) => l.map((a) => (a.id === id ? { ...a, ...p, history: history ? [...a.history, history] : a.history } : a)))
  }

  function sendForDecision() {
    const toCeo = !!adr.ceoReason
    patch(adr.id, { state: toCeo ? 'Waiting for CEO' : 'For decision' }, { what: toCeo ? 'Sent to CEO' : 'Sent to technical reviewer', who: user.name, when: stamp(), tone: 'amber', note: 'Waiting' })
    log('Sent ADR for decision', `${adr.id} to ${toCeo ? `CEO (${adr.ceoReason})` : 'technical reviewer'}`)
    toast(toCeo ? `${adr.id} sent to the CEO: ${adr.ceoReason?.toLowerCase()}.` : `${adr.id} sent to the technical reviewer.`)
  }

  function recordDecision() {
    const opt = adr.options.find((o) => o.option === choice)
    if (!opt) return
    patch(adr.id, { state: 'Decided', chosen: opt.option }, { what: 'Decided', who: `${user.name}: ${opt.option}`, when: stamp(), tone: 'green' })
    addDecision({ decision: `${adr.id} ${adr.title}: ${opt.option}`, options: adr.options.map((o) => o.option).join(', '), review: 'G3', source: adr.id })
    log('Decided ADR', `${adr.id}: ${opt.option}`)
    toast(`${adr.id} decided. Packets may now use the choice.`)
    setChoice('')
  }

  let primary
  if (adr.state === 'Draft') primary = { label: 'Send for decision', onClick: sendForDecision, disabled: !can('edit'), reason: 'Your role cannot send records for decision.' }
  else if (adr.state === 'Waiting for CEO') primary = can('approve')
    ? { label: 'Decide as CEO', onClick: () => { setChoice(''); setDecideOpen(true) } }
    : { label: 'Send for decision', disabled: true, reason: `${adr.id} is already waiting for the CEO.` }
  else if (adr.state === 'For decision') primary = can('edit')
    ? { label: 'Record decision', onClick: () => { setChoice(''); setDecideOpen(true) } }
    : { label: 'Send for decision', disabled: true, reason: `${adr.id} is with the technical reviewer.` }
  else primary = { label: 'Send for decision', disabled: true, reason: adr.state === 'Decided' ? `${adr.id} is decided. Supersede it to change the choice.` : 'Superseded records are read only.' }

  function startEdit() {
    setEdit({ context: adr.context, consequences: adr.consequences, links: adr.links.join(', '), newOption: '' })
    setEditing(true)
  }
  function saveEdit() {
    const opts = edit.newOption.trim() ? [...adr.options, { option: edit.newOption.trim(), values: adr.optionCols.map(() => 'To estimate') }] : adr.options
    const changes = [edit.context !== adr.context && 'context', edit.consequences !== adr.consequences && 'consequences', edit.links !== adr.links.join(', ') && 'links', edit.newOption.trim() && `option ${opts.length}`].filter(Boolean).join(', ')
    patch(adr.id, { context: edit.context, consequences: edit.consequences, links: edit.links.split(',').map((s) => s.trim()).filter(Boolean), options: opts },
      { what: 'Edited', who: `${user.name}${changes ? ` changed ${changes}` : ''}`, when: stamp() })
    log('Edited ADR', `${adr.id}: ${changes || 'no change'}`)
    setEditing(false)
  }

  function supersede() {
    const id = nextId()
    const successor: Adr = {
      ...adr, id, title: `${adr.title}, revisited`, short: `${adr.short}, revisited`, sub: `Supersedes ${adr.id}`, state: 'Draft', chosen: undefined, supersedes: adr.id, supersededBy: undefined,
      history: [{ what: 'Created to supersede', who: `${user.name}, from ${adr.id}`, when: stamp() }],
    }
    setList((l) => [successor, ...l.map((a) => (a.id === adr.id ? { ...a, state: 'Superseded' as const, sub: `Superseded by ${id}`, supersededBy: id, history: [...a.history, { what: `Superseded by ${id}`, who: user.name, when: stamp(), tone: 'grey' as const }] } : a))])
    log('Superseded ADR', `${adr.id} by ${id}`)
    setSelId(id)
    toast(`${adr.id} stays readable as superseded. ${id} is a new draft.`, 'blue')
  }

  function createNew(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || !form.context.trim()) return
    const id = nextId()
    const opts = form.options.split('\n').map((s) => s.trim()).filter(Boolean)
    const rec: Adr = {
      id, title: form.title.trim(), short: form.title.trim(), sub: form.outsideLock ? 'Outside stack lock' : form.overBudget ? 'Cost' : 'New', state: 'Draft',
      ceoReason: form.outsideLock ? 'Outside DX1 stack lock' : form.overBudget ? 'Cost above build budget' : undefined,
      context: form.context.trim(), optionCols: ['Effort'], options: opts.map((o) => ({ option: o, values: ['To estimate'] })),
      recommendation: 'Not drafted yet. Use Draft with AI or write the recommendation after review.', basis: 'None yet.', consequences: 'To be written.', links: [],
      history: [{ what: 'Created', who: user.name, when: stamp() }],
    }
    setList((l) => [rec, ...l])
    setSelId(id)
    log('Created ADR', `${id} ${rec.title}${rec.ceoReason ? `, ${rec.ceoReason}` : ''}`)
    setForm({ title: '', context: '', options: '', outsideLock: false, overBudget: false })
    setNewOpen(false)
  }

  const keyFigures: KeyFigure[] = [
    { label: 'ADRs', value: list.length, tone: 'blue' },
    { label: 'Decided', value: list.filter((a) => a.state === 'Decided').length, tone: 'green' },
    { label: 'For CEO', value: forCeo.length, tone: forCeo.length ? 'amber' : 'green',
      why: forCeo.length ? {
        reasons: forCeo.map((a) => `${a.id} ${a.title}: ${a.ceoReason}.`),
        facts: [{ fact: 'Choices outside the DX1 stack lock go to the CEO', source: 'FR-ARC-03' }, { fact: 'No packet may use the choice until it is decided', source: 'FR-ARC-03' }],
        rationale: 'Packets that need these choices wait; G2 approval also waits for open decision records.',
        validation: 'AI checked each record against the stack lock and the build budget.',
      } : undefined },
    { label: 'Superseded', value: list.filter((a) => a.state === 'Superseded').length, tone: 'grey' },
  ]

  return (
    <Page
      code="S16"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'Decisions' }, { label: adr.id }]}
      actions={{
        primary,
        secondary: [
          { label: 'Draft with AI', onClick: () => (list.some((a) => a.id === aiDraftAdr.id || a.title === aiDraftAdr.title) ? toast('AI has no new record to draft from the latest runs.', 'violet') : setAiOpen(true)) },
          { label: 'New ADR', onClick: () => setNewOpen(true), disabled: !can('edit'), reason: 'Your role cannot create records.' },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        'ADR-010 changes the NFRs only if you choose the standby; the intake on S08 would then move to 99.9 per cent.',
        lockBlocked.length ? `${lockBlocked.map((a) => a.id).join(', ')} is outside the stack lock. No packet may use it until the CEO decides.` : 'No open choice is outside the stack lock.',
        'S15 run 6 shows disk reaching 80 per cent in November; AI can draft a media retention record from it.',
      ]}
    >
      {lockBlocked.length > 0 && (
        <p className="a2-block-banner" role="status">
          Packets blocked: {lockBlocked.map((a) => `${a.id} ${a.title} (${a.options[0]?.option})`).join(', ')}. No packet may use a choice outside the DX1 stack lock until the CEO decides.
        </p>
      )}
      <div className="a2-grid-lr">
        <Panel title="Records" id="s16-records">
          <ul className="a2-list">
            {list.map((a) => (
              <li key={a.id} className={a.id === adr.id ? 'on' : ''}>
                <button className="a2-pick" aria-current={a.id === adr.id ? 'true' : undefined} onClick={() => { setSelId(a.id); setEditing(false) }}>
                  <span className="t">{a.id} {a.short}</span>
                  <span className="s">{a.sub}</span>
                </button>
                <Badge tone={stateBadge[a.state].tone}>{stateBadge[a.state].label}</Badge>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title={`${adr.id} ${adr.title}`}
          id="s16-detail"
          badge={<Badge tone={stateBadge[adr.state].tone}>{adr.state}</Badge>}
          actions={
            <span className="row" style={{ gap: 6 }}>
              {!readOnly && !editing && <button className="btn btn-secondary btn-sm" onClick={startEdit} disabled={!can('edit')}>Edit</button>}
              {adr.state === 'Decided' && <button className="btn btn-secondary btn-sm" onClick={supersede} disabled={!can('edit')}>Supersede</button>}
            </span>
          }
        >
          {adr.state === 'Superseded' && (
            <p className="a2-readonly">Superseded by <button className="link-btn" onClick={() => setSelId(adr.supersededBy!)}>{adr.supersededBy}</button>. This record stays readable and cannot be changed.</p>
          )}
          {adr.supersedes && <p className="muted small">Supersedes <button className="link-btn" onClick={() => setSelId(adr.supersedes!)}>{adr.supersedes}</button>.</p>}
          {adr.state === 'Waiting for CEO' && <p className="a2-block-banner">Marked for CEO decision: {adr.ceoReason}. {adr.ceoReason === 'Outside DX1 stack lock' && 'No packet may use this choice until it is decided.'}</p>}

          {editing ? (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); saveEdit() }}>
              <Field label="Context" htmlFor="adr-ctx"><textarea id="adr-ctx" className="input" rows={3} value={edit.context} onChange={(e) => setEdit({ ...edit, context: e.target.value })} /></Field>
              <Field label="Add an option" htmlFor="adr-opt"><input id="adr-opt" className="input" placeholder="Option name" value={edit.newOption} onChange={(e) => setEdit({ ...edit, newOption: e.target.value })} /></Field>
              <Field label="Consequences" htmlFor="adr-cons"><textarea id="adr-cons" className="input" rows={3} value={edit.consequences} onChange={(e) => setEdit({ ...edit, consequences: e.target.value })} /></Field>
              <Field label="Links, separated by commas" htmlFor="adr-links"><input id="adr-links" className="input" value={edit.links} onChange={(e) => setEdit({ ...edit, links: e.target.value })} /></Field>
              <div className="btn-row">
                <button type="submit" className="btn btn-primary">Save changes</button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <>
              <div className="a2-adr-section"><h3>Context</h3><p>{adr.context}</p></div>
              <div className="a2-adr-section">
                <h3>Options</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <caption className="sr-only">Options for {adr.id}</caption>
                    <thead><tr><th scope="col">Option</th>{adr.optionCols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                    <tbody>
                      {adr.options.map((o) => (
                        <tr key={o.option}>
                          <td>{o.option}{adr.chosen === o.option && <> <Badge tone="green">Chosen</Badge></>}</td>
                          {o.values.map((v, i) => <td key={i}>{v}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="a2-adr-section">
                <h3 className="a2-ai-label">AI recommendation</h3>
                <p>{adr.recommendation}</p>
                <p className="small">Basis: {adr.basis}</p>
              </div>
              <div className="a2-adr-section"><h3>Consequences</h3><p>{adr.consequences}</p></div>
              <p className="muted small">Links: {adr.links.length ? adr.links.join(', ') : 'none'}</p>
            </>
          )}
        </Panel>

        <Panel title="History" id="s16-history">
          <ul className="a2-list">
            {adr.history.map((h, i) => (
              <li key={i}>
                <div><div className="t">{h.what}</div><div className="s">{h.who}, {h.when}</div></div>
                {h.note && <Badge tone={adr.state === 'Decided' || adr.state === 'Superseded' ? 'grey' : h.tone ?? 'grey'}>{adr.state === 'Decided' || adr.state === 'Superseded' ? 'Closed' : h.note}</Badge>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Modal open={aiOpen} title="Draft with AI" onClose={() => setAiOpen(false)}>
        <AiPanel
          title={`AI draft: ${aiDraftAdr.title}`}
          confirmLabel="Add as draft for editing"
          onConfirm={() => {
            const id = nextId()
            setList((l) => [{ ...aiDraftAdr, id, history: [{ what: 'Drafted by AI', who: `For ${user.name}`, when: stamp() }] }, ...l])
            setSelId(id)
            log('Added AI draft ADR', `${id} ${aiDraftAdr.title}`)
            setAiOpen(false)
            toast(`${id} added as a draft. Edit it before sending.`, 'violet')
          }}
          onDismiss={() => setAiOpen(false)}
        >
          <p><strong>Context.</strong> {aiDraftAdr.context}</p>
          <p><strong>Options.</strong> {aiDraftAdr.options.map((o) => o.option).join('; ')}.</p>
          <p><strong>Recommendation.</strong> {aiDraftAdr.recommendation}</p>
          <p className="small">Drafted from {aiDraftAdr.basis}</p>
        </AiPanel>
      </Modal>

      <Modal open={newOpen} title="New ADR" onClose={() => setNewOpen(false)}>
        <form className="stack" onSubmit={createNew}>
          <Field label="Title" htmlFor="new-title"><input id="new-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Context" htmlFor="new-ctx"><textarea id="new-ctx" className="input" rows={3} value={form.context} onChange={(e) => setForm({ ...form, context: e.target.value })} /></Field>
          <Field label="Options, one per line" htmlFor="new-opts"><textarea id="new-opts" className="input" rows={3} value={form.options} onChange={(e) => setForm({ ...form, options: e.target.value })} /></Field>
          <Toggle label="A choice is outside the DX1 stack lock (goes to the CEO)" checked={form.outsideLock} onChange={(v) => setForm({ ...form, outsideLock: v })} />
          <Toggle label="Cost is above the build budget (goes to the CEO)" checked={form.overBudget} onChange={(v) => setForm({ ...form, overBudget: v })} />
          <button type="submit" className="btn btn-primary" disabled={!form.title.trim() || !form.context.trim()}>Create draft</button>
        </form>
      </Modal>

      <Modal open={decideOpen} title={`Decide ${adr.id}`} onClose={() => setDecideOpen(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!choice) return; setDecideOpen(false); setOtp(true) }}>
          <fieldset style={{ border: 0, padding: 0 }} className="stack">
            <legend style={{ fontWeight: 700, marginBottom: 6 }}>Choose an option</legend>
            {adr.options.map((o) => (
              <label key={o.option} className={`select-card ${choice === o.option ? 'on' : ''}`} style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer' }}>
                <input type="radio" name="adr-choice" value={o.option} checked={choice === o.option} onChange={() => setChoice(o.option)} />
                <span><strong>{o.option}</strong><span className="muted small"> {adr.optionCols.map((c, i) => `${c} ${o.values[i]}`).join(', ')}</span></span>
              </label>
            ))}
          </fieldset>
          <AiPanel title="AI recommendation"><p>{adr.recommendation}</p></AiPanel>
          <button type="submit" className="btn btn-primary" disabled={!choice}>Continue to second factor</button>
        </form>
      </Modal>

      <SecondFactorModal open={otp} onClose={() => setOtp(false)} onVerified={() => { setOtp(false); recordDecision() }} action={`Decide ${adr.id}: ${choice}`} />
    </Page>
  )
}
