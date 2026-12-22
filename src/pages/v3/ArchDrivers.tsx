import { useMemo, useState } from 'react'
import { AiPanel, Badge, DataTable, Field, Modal, Page, Panel, type KeyFigure } from '../../components/ui'
import {
  constraintSeed, driverInputs, nfrSeed, scenarioSeed, usePersisted,
  type Constraint, type ConstraintType, type Level, type Scenario,
} from '../../data/arch1'
import type { Tone } from '../../data/mock'
import { useStore } from '../../state/store'
import '../../styles/arch1.css'

const OWNERS = ['Bernard George', 'Janet James', 'Zain Israr']
const LEVELS: Level[] = ['H', 'M', 'L']
const rank: Record<Level, number> = { H: 3, M: 2, L: 1 }
const levelTone = (p: Level, r: Level): Tone => (p === 'H' && r === 'H' ? 'red' : p === 'H' ? 'amber' : 'grey')
/** High-priority NFRs: each needs at least one quality attribute scenario (FR-ARC-13). */
const HIGH_PRIORITY_NFRS = ['NFR-001', 'NFR-004', 'NFR-009', 'NFR-012', 'NFR-014', 'NFR-015', 'NFR-018', 'NFR-022', 'NFR-031', 'NFR-044', 'NFR-045']
const isMeasurable = (response: string) => /\d/.test(response) || /\b(no|none|zero|all)\b/i.test(response)
const TYPES: ConstraintType[] = ['Technical', 'Regulatory', 'Business', 'Organisational']

/** S10 Architecture drivers: inputs from the NFR catalogue, quality attribute scenarios in a utility tree, constraints (FR-ARC-08, 13). */
export default function ArchDrivers() {
  const { log, toast, can, user } = useStore()
  const [, setDriversConfirmed] = usePersisted<boolean>('driversConfirmed', false)
  const [confirmedAt, setConfirmedAt] = usePersisted<string | null>('driversConfirmedAt', null)
  const [inputs, setInputs] = useState<Record<string, number>>(() => Object.fromEntries(driverInputs.map((d) => [d.key, d.value])))
  const [hosting, setHosting] = useState('Contabo, Sydney, VPS1 and VPS2')
  const [dataClasses, setDataClasses] = useState('D2, staff names only')
  const [attachments, setAttachments] = useState<string[]>(['current ERD.pdf'])
  const [scenarios, setScenarios] = usePersisted<Scenario[]>('scenarios', scenarioSeed)
  const [constraints, setConstraints] = usePersisted<Constraint[]>('constraints', constraintSeed)
  const [addingScenario, setAddingScenario] = useState(false)
  const [addingConstraint, setAddingConstraint] = useState(false)
  const [suggestDismissed, setSuggestDismissed] = useState(false)
  const [sd, setSd] = useState({ attribute: 'Performance', stimulus: '', response: '', priority: 'H' as Level, risk: 'M' as Level, nfr: 'NFR-001', owner: OWNERS[1] })
  const [cd, setCd] = useState({ type: 'Technical' as ConstraintType, text: '', source: '' })
  const canEdit = can('edit')

  // Any edit after confirmation reopens the drivers for confirmation.
  const changed = () => {
    if (confirmedAt) { setConfirmedAt(null); setDriversConfirmed(false) }
  }

  const sorted = useMemo(() => [...scenarios].sort((a, b) => rank[b.priority] * 10 + rank[b.risk] - (rank[a.priority] * 10 + rank[a.risk])), [scenarios])
  const uncovered = HIGH_PRIORITY_NFRS.filter((id) => !scenarios.some((s) => s.nfr === id))
  const unowned = scenarios.filter((s) => !s.owner)
  const unmeasurable = scenarios.filter((s) => !isMeasurable(s.response))
  const noSource = constraints.filter((c) => !c.source.trim())
  const drivers = driverInputs.length + constraints.length + 8 // inputs, constraints and the 8 baseline NFR drivers
  const driverIssues = unowned.length + uncovered.length + unmeasurable.length + noSource.length
  const tree = [
    { label: 'High priority, high risk', n: scenarios.filter((s) => s.priority === 'H' && s.risk === 'H').length, cls: 'a1-fill-red' },
    { label: 'High priority, medium risk', n: scenarios.filter((s) => s.priority === 'H' && s.risk === 'M').length, cls: 'a1-fill-amber' },
    { label: 'High priority, low risk', n: scenarios.filter((s) => s.priority === 'H' && s.risk === 'L').length, cls: 'a1-fill-blue' },
    { label: 'Medium priority', n: scenarios.filter((s) => s.priority === 'M').length, cls: 'a1-fill-grey' },
    { label: 'Low priority', n: scenarios.filter((s) => s.priority === 'L').length, cls: 'a1-fill-grey' },
  ].filter((t) => t.n > 0)
  const maxN = Math.max(...tree.map((t) => t.n), 1)
  const byAttribute = useMemo(() => {
    const m = new Map<string, Scenario[]>()
    sorted.forEach((s) => m.set(s.attribute, [...(m.get(s.attribute) ?? []), s]))
    return [...m.entries()]
  }, [sorted])
  const hh = scenarios.filter((s) => s.priority === 'H' && s.risk === 'H').length

  let block = ''
  if (!canEdit) block = `A ${user.role.toLowerCase()} cannot confirm drivers.`
  else if (uncovered.length) block = `${uncovered.join(', ')} ${uncovered.length === 1 ? 'is a high-priority NFR' : 'are high-priority NFRs'} with no scenario.`
  else if (unowned.length) block = `${unowned.length} scenario${unowned.length === 1 ? ' has' : 's have'} no owner.`
  else if (unmeasurable.length) block = `${unmeasurable.map((s) => s.id).join(', ')} need a measurable response.`
  else if (noSource.length) block = 'Every constraint needs a source.'
  else if (confirmedAt) block = `Confirmed at ${confirmedAt}.`

  const keyFigures: KeyFigure[] = [
    { label: 'Drivers', value: drivers, tone: 'blue', trend: `${driverInputs.length} inputs from NFRs, ${constraints.length} constraints` },
    { label: 'Scenarios', value: scenarios.length, tone: 'green', trend: `${hh} high priority and high risk` },
    { label: 'Constraints', value: constraints.length, tone: 'blue' },
    {
      label: 'Confirmed', value: confirmedAt ? `${drivers} of ${drivers}` : `${drivers - driverIssues} of ${drivers}`, tone: confirmedAt ? 'green' : 'amber',
      why: confirmedAt ? undefined : {
        reasons: [
          ...uncovered.map((id) => `${id} is high priority with no scenario`),
          ...unowned.map((s) => `${s.id} ${s.attribute} has no owner`),
          ...unmeasurable.map((s) => `${s.id} response is not measurable`),
        ],
        facts: [{ fact: `${HIGH_PRIORITY_NFRS.length} high-priority NFRs`, source: 'NFR catalogue, S08' }, { fact: `${scenarios.length} scenarios`, source: 'Utility tree' }],
        rationale: 'Drivers are confirmed only when every high-priority NFR has a measurable scenario with an owner (FR-ARC-13).',
        validation: 'Janet James owns similar scenarios on H\'FORCE; AI can draft a scenario for NFR-045 from the offline intake answer.',
      },
    },
  ]

  return (
    <Page
      code="S10"
      crumbs={[{ label: 'Architecture', to: '/architecture' }, { label: 'Drivers' }, { label: 'GACT 2.0' }]}
      title="Architecture drivers"
      actions={{
        primary: {
          label: confirmedAt ? 'Drivers confirmed' : 'Confirm drivers', disabled: !!block, reason: block,
          onClick: () => {
            const t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
            setConfirmedAt(t)
            setDriversConfirmed(true)
            log('Confirmed architecture drivers', `${drivers} drivers, ${scenarios.length} scenarios, ${constraints.length} constraints`)
            toast('Drivers confirmed. The AI architect and the manual review now use them.')
          },
        },
        secondary: [
          {
            label: 'Import from NFRs', onClick: () => {
              setInputs(Object.fromEntries(driverInputs.map((d) => [d.key, d.value])))
              changed()
              log('Imported drivers from NFR catalogue', `${driverInputs.length} inputs pre-filled with sources`)
              toast(`${driverInputs.length} inputs pre-filled from the NFR catalogue, each with its source.`, 'blue')
            },
          },
          { label: 'Add scenario', onClick: () => setAddingScenario(true), disabled: !canEdit, reason: 'You cannot edit drivers.' },
        ],
      }}
      keyFigures={keyFigures}
      tips={[
        `${hh} scenarios are high priority and high risk. The AI architect weighs these most when it scores options.`,
        unowned.length ? `${unowned.map((s) => s.attribute).join(' and ')} ${unowned.length === 1 ? 'has' : 'have'} no owner yet. Janet James owns similar scenarios on H'FORCE.` : 'Every scenario has an owner.',
        uncovered.length ? `${uncovered.join(', ')} ${uncovered.length === 1 ? 'has' : 'have'} no scenario. Accept the AI draft below or add one.` : 'Every high-priority NFR has a scenario.',
      ]}
      headerExtra={confirmedAt ? <Badge tone="green">Confirmed {confirmedAt}</Badge> : undefined}
    >
      <div className="a1-g-drivers">
        <Panel title="Inputs" sub="parameters" id="drv-inputs">
          {driverInputs.map((d) => (
            <div className="a1-slider" key={d.key}>
              <div className="a1-slider-head">
                <label htmlFor={`drv-${d.key}`}>{d.label}</label>
                <span className="a1-val">{d.unit(inputs[d.key])}</span>
              </div>
              <input id={`drv-${d.key}`} type="range" min={d.min} max={d.max} step={d.step} value={inputs[d.key]} aria-valuetext={d.unit(inputs[d.key])}
                onChange={(e) => { setInputs({ ...inputs, [d.key]: Number(e.target.value) }); changed() }}
                onMouseUp={() => log('Changed architecture input', `${d.label}: ${d.unit(inputs[d.key])}`)}
                onKeyUp={() => log('Changed architecture input', `${d.label}: ${d.unit(inputs[d.key])}`)}
              />
              <div className="a1-note">From {d.source}{inputs[d.key] !== d.value ? ', changed by hand' : ''}</div>
            </div>
          ))}
          <div className="stack" style={{ gap: 10, marginTop: 8 }}>
            <Field label="Hosting" htmlFor="drv-hosting"><input id="drv-hosting" className="input" value={hosting} onChange={(e) => { setHosting(e.target.value); changed() }} onBlur={() => log('Changed architecture input', `Hosting: ${hosting}`)} /></Field>
            <Field label="Data classes" htmlFor="drv-classes"><input id="drv-classes" className="input" value={dataClasses} onChange={(e) => { setDataClasses(e.target.value); changed() }} onBlur={() => log('Changed architecture input', `Data classes: ${dataClasses}`)} /></Field>
            <div className="chips">
              {attachments.map((a) => <Badge key={a} tone="grey">Attached: {a}</Badge>)}
            </div>
            <label className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
              Attach a file
              <input type="file" className="sr-only" onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                setAttachments([...attachments, f.name])
                changed()
                log('Attached architecture input', f.name)
                toast(`${f.name} attached as an input.`, 'blue')
              }} />
            </label>
          </div>
        </Panel>

        <div className="stack">
          <Panel title="Quality attribute scenarios, utility tree" id="drv-scenarios" badge={<Badge tone="green">Linked to NFRs</Badge>}>
            <DataTable<Scenario>
              caption="Quality attribute scenarios ranked by business priority and technical risk"
              rows={sorted}
              rowKey={(s) => s.id}
              columns={[
                { key: 'a', header: 'Attribute', primary: true, render: (s) => s.attribute },
                { key: 's', header: 'Scenario and response measure', render: (s) => <>{s.stimulus}; {s.response}{!isMeasurable(s.response) && <> <Badge tone="amber">Not measurable</Badge></>}</> },
                { key: 'p', header: 'Priority, risk', render: (s) => <Badge tone={levelTone(s.priority, s.risk)}>{s.priority}, {s.risk}</Badge> },
                { key: 'n', header: 'NFR', render: (s) => s.nfr },
                {
                  key: 'o', header: 'Owner', render: (s) => s.owner ?? (
                    <select className="input" style={{ minHeight: 32, padding: '2px 8px', fontSize: 13 }} aria-label={`Assign owner for ${s.id} ${s.attribute}`} value="" disabled={!canEdit}
                      onChange={(e) => {
                        const owner = e.target.value
                        setScenarios(scenarios.map((x) => (x.id === s.id ? { ...x, owner } : x)))
                        changed()
                        log('Assigned scenario owner', `${s.id} ${s.attribute}: ${owner}`)
                      }}>
                      <option value="" disabled>No owner, assign</option>
                      {OWNERS.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ),
                },
              ]}
            />
          </Panel>

          <Panel title="Utility tree, by priority and risk" id="drv-tree">
            {tree.map((t) => (
              <div className="a1-ubar" key={t.label}>
                <span>{t.label}</span>
                <div className="a1-ubar-row">
                  <div className="a1-track"><span className={t.cls} style={{ width: `${(t.n / maxN) * 100}%` }} /></div>
                  <span className="a1-cnt">{t.n} scenario{t.n === 1 ? '' : 's'}</span>
                </div>
              </div>
            ))}
            <details className="a1-mt">
              <summary className="small">Show the tree by quality attribute</summary>
              <ul className="a1-tree" style={{ marginTop: 8 }}>
                <li><strong>Utility, GACT 2.0</strong>
                  <ul>
                    {byAttribute.map(([attr, list]) => (
                      <li key={attr}>{attr}
                        <ul>{list.map((s) => <li key={s.id}>({s.priority}, {s.risk}) {s.stimulus}; {s.response} <span className="muted small">{s.nfr}</span></li>)}</ul>
                      </li>
                    ))}
                  </ul>
                </li>
              </ul>
            </details>
          </Panel>
        </div>

        <div className="stack">
          {uncovered.length > 0 && !suggestDismissed && (
            <AiPanel
              title={`Draft scenario for ${uncovered[0]}`}
              confirmLabel="Add this scenario"
              onConfirm={canEdit ? () => {
                const nfr = nfrSeed.find((n) => n.id === uncovered[0])
                const id = `QS-${String(scenarios.length + 1).padStart(2, '0')}`
                setScenarios([...scenarios, { id, attribute: nfr?.category === 'Usability' ? 'Usability' : nfr?.category ?? 'Performance', stimulus: 'Field officer loses network for a day', response: 'reads the last 7 days of tasks offline', priority: 'H', risk: 'M', nfr: uncovered[0], owner: 'Zain Israr' }])
                changed()
                log('Added AI-drafted scenario', `${id} for ${uncovered[0]}, confirmed by ${user.name}`)
                toast(`${id} added for ${uncovered[0]}.`)
              } : undefined}
              onDismiss={() => setSuggestDismissed(true)}
            >
              <p>{nfrSeed.find((n) => n.id === uncovered[0])?.name ?? uncovered[0]} is high priority but has no scenario.</p>
              <p className="mt" style={{ marginTop: 8 }}><strong>Usability:</strong> Field officer loses network for a day; reads the last 7 days of tasks offline. Priority H, risk M. Owner Zain Israr.</p>
            </AiPanel>
          )}
          <Panel title="Constraints" id="drv-constraints" actions={<button className="btn btn-secondary btn-sm" disabled={!canEdit} onClick={() => setAddingConstraint(true)}>Add</button>}>
            <ul className="list-plain">
              {constraints.map((c) => (
                <li key={c.type + c.text} className="a1-row">
                  <div className="a1-grow"><div className="a1-title">{c.type}</div><div className="a1-sub">{c.text}</div><div className="a1-sub">Source: {c.source}</div></div>
                  <Badge tone={c.tone}>{c.badge}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Modal open={addingScenario} title="Add quality attribute scenario" onClose={() => setAddingScenario(false)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!sd.stimulus.trim() || !isMeasurable(sd.response)) return
          const id = `QS-${String(scenarios.length + 1).padStart(2, '0')}`
          setScenarios([...scenarios, { id, attribute: sd.attribute, stimulus: sd.stimulus.trim(), response: sd.response.trim(), priority: sd.priority, risk: sd.risk, nfr: sd.nfr, owner: sd.owner }])
          changed()
          log('Added quality attribute scenario', `${id} ${sd.attribute} (${sd.priority}, ${sd.risk}) for ${sd.nfr}`)
          toast(`${id} added and ranked.`)
          setSd({ ...sd, stimulus: '', response: '' })
          setAddingScenario(false)
        }}>
          <Field label="Quality attribute" htmlFor="sc-attr">
            <select id="sc-attr" className="input" value={sd.attribute} onChange={(e) => setSd({ ...sd, attribute: e.target.value })}>
              {['Performance', 'Availability', 'Security', 'Modifiability', 'Usability', 'Recoverability', 'Cost', 'Capacity', 'Observability', 'Accessibility', 'AI quality'].map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
          <Field label="Stimulus, what happens" htmlFor="sc-stim"><input id="sc-stim" className="input" value={sd.stimulus} onChange={(e) => setSd({ ...sd, stimulus: e.target.value })} placeholder="Month-end report run by 40 users" /></Field>
          <Field label="Response measure" htmlFor="sc-resp" error={sd.response && !isMeasurable(sd.response) ? 'Give a measurable response, for example under 2 s.' : undefined}>
            <input id="sc-resp" className="input" value={sd.response} onChange={(e) => setSd({ ...sd, response: e.target.value })} placeholder="finishes in under 30 s" />
          </Field>
          <div className="grid g-2">
            <Field label="Business priority" htmlFor="sc-pri"><select id="sc-pri" className="input" value={sd.priority} onChange={(e) => setSd({ ...sd, priority: e.target.value as Level })}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></Field>
            <Field label="Technical risk" htmlFor="sc-risk"><select id="sc-risk" className="input" value={sd.risk} onChange={(e) => setSd({ ...sd, risk: e.target.value as Level })}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></Field>
          </div>
          <Field label="Linked NFR" htmlFor="sc-nfr"><select id="sc-nfr" className="input" value={sd.nfr} onChange={(e) => setSd({ ...sd, nfr: e.target.value })}>{nfrSeed.map((n) => <option key={n.id} value={n.id}>{n.id} {n.name}</option>)}</select></Field>
          <Field label="Owner" htmlFor="sc-owner"><select id="sc-owner" className="input" value={sd.owner} onChange={(e) => setSd({ ...sd, owner: e.target.value })}>{OWNERS.map((o) => <option key={o}>{o}</option>)}</select></Field>
          <button type="submit" className="btn btn-primary" disabled={!sd.stimulus.trim() || !isMeasurable(sd.response)}>Add scenario</button>
        </form>
      </Modal>

      <Modal open={addingConstraint} title="Add constraint" onClose={() => setAddingConstraint(false)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!cd.text.trim() || !cd.source.trim()) return
          setConstraints([...constraints, { type: cd.type, text: cd.text.trim(), source: cd.source.trim(), badge: 'New', tone: 'blue' }])
          changed()
          log('Added architecture constraint', `${cd.type}: ${cd.text.trim()} (source ${cd.source.trim()})`)
          setCd({ type: 'Technical', text: '', source: '' })
          setAddingConstraint(false)
        }}>
          <Field label="Type" htmlFor="cn-type"><select id="cn-type" className="input" value={cd.type} onChange={(e) => setCd({ ...cd, type: e.target.value as ConstraintType })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
          <Field label="Constraint" htmlFor="cn-text"><input id="cn-text" className="input" value={cd.text} onChange={(e) => setCd({ ...cd, text: e.target.value })} placeholder="No paid monitoring tools" /></Field>
          <Field label="Source" htmlFor="cn-src"><input id="cn-src" className="input" value={cd.source} onChange={(e) => setCd({ ...cd, source: e.target.value })} placeholder="Business case, S06" /></Field>
          <button type="submit" className="btn btn-primary" disabled={!cd.text.trim() || !cd.source.trim()}>Add constraint</button>
        </form>
      </Modal>
    </Page>
  )
}
