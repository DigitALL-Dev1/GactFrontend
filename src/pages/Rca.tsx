import { useState } from 'react'
import { AiPanel, Badge, Card, DataTable, Field, Modal, PageHeader, REG_TABS, SubNav } from '../components/ui'
import { fiveWhys, rcaActions, type RcaAction } from '../data/mock25'
import { useStore } from '../state/store'

const proofTone = (p: string | null) => (p === null ? 'amber' : p === 'Draft' ? 'blue' : 'green')

/** S22 RCA record: closes only when every action has proof; a key holder confirms (FR-REG-01). */
export default function Rca() {
  const { user, log, toast, addDecision } = useStore()
  const [actions, setActions] = useState(rcaActions)
  const [state, setState] = useState<'Awaiting proof' | 'Confirmed' | 'Changes requested'>('Awaiting proof')
  const [proofFor, setProofFor] = useState<RcaAction | null>(null)
  const [proof, setProof] = useState('')
  const [changes, setChanges] = useState(false)
  const [note, setNote] = useState('')
  const missing = actions.filter((a) => !a.proof)
  const isKeyHolder = user.role === 'Key holder' || user.role === 'CEO'

  let blocker = ''
  if (missing.length) blocker = `${missing.length} actions have no proof. The RCA closes only when every action is verified.`
  else if (!isKeyHolder) blocker = `A key holder confirms the RCA. You are signed in as ${user.role}.`

  return (
    <>
      <PageHeader crumbs={[{ label: 'Registers and RCA', to: '/registers' }, { label: 'RCA-002' }]} title="Root cause analysis, RCA-002">
        <Badge tone="amber">Trigger: S2 incident T-0142</Badge>
        {state !== 'Awaiting proof' && <Badge tone={state === 'Confirmed' ? 'green' : 'blue'}>{state}</Badge>}
      </PageHeader>
      <SubNav items={REG_TABS} />

      <div className="grid g-2">
        <Card title="What happened">
          <div className="kv"><span className="k">System</span><span className="v">H'FORCE 1.4.2</span></div>
          <div className="kv"><span className="k">Impact</span><span className="v">Leave requests failed 47 min</span></div>
          <div className="kv"><span className="k">Detected</span><span className="v">Outside probe, 09:12</span></div>
          <div className="kv"><span className="k">Restored</span><span className="v">Rollback, 09:59</span></div>
          <div className="kv"><span className="k">Linked</span><span className="v">Bug B-031, change CR-018</span></div>
        </Card>
        <Card title="Five whys">
          <ol className="list-plain">
            {fiveWhys.map((w, i) => (
              <li key={w} className="list-row" style={i === 4 ? { fontWeight: 700 } : undefined}>{i + 1} {w}</li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="grid g-wide-left">
        <Card title="Corrective and preventive actions">
          <DataTable<RcaAction>
            caption="Corrective and preventive actions"
            rows={actions}
            rowKey={(a) => a.action}
            columns={[
              { key: 'a', header: 'Action', primary: true, render: (a) => a.action },
              { key: 't', header: 'Type', render: (a) => a.type },
              { key: 'o', header: 'Owner', render: (a) => a.owner },
              { key: 'd', header: 'Due', render: (a) => a.due },
              {
                key: 'v', header: 'Verified', render: (a) => a.proof
                  ? <Badge tone={proofTone(a.proof)}>{a.proof}</Badge>
                  : <button className="btn btn-secondary btn-sm" disabled={state === 'Confirmed'} onClick={() => setProofFor(a)}>Add proof</button>,
              },
            ]}
          />
        </Card>
        <div className="stack">
          <AiPanel title="AI draft of this RCA">
            <p>Built from logs, release record and incident timeline.</p>
            <p>Confidence: high on cause 5.</p>
            <p className="mt">Janet James to confirm.</p>
          </AiPanel>
          {state !== 'Confirmed' && (
            <>
              {blocker && <p className="disabled-reason">{blocker}</p>}
              <div className="btn-row">
                <button className="btn btn-primary" style={{ flex: 1 }} disabled={!!blocker} onClick={() => {
                  setState('Confirmed')
                  log('Confirmed RCA', 'RCA-002')
                  addDecision({ decision: 'Close RCA-002, sequence check enforced', options: 'Close, extend', review: '30 days' })
                  toast('RCA-002 confirmed and closed.')
                }}>Confirm RCA</button>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setChanges(true)}>Request changes</button>
              </div>
            </>
          )}
        </div>
      </div>

      <Modal open={proofFor !== null} title={`Proof for: ${proofFor?.action ?? ''}`} onClose={() => setProofFor(null)}>
        <form className="stack" onSubmit={(e) => {
          e.preventDefault()
          if (!proof.trim() || !proofFor) return
          setActions(actions.map((a) => (a.action === proofFor.action ? { ...a, proof: 'Verified' } : a)))
          log('Added RCA proof', `${proofFor.action}: ${proof.trim()}`)
          setProof('')
          setProofFor(null)
        }}>
          <Field label="Link or description of the proof" htmlFor="proof">
            <input id="proof" className="input" placeholder="Probe run 2041, all green" value={proof} onChange={(e) => setProof(e.target.value)} autoFocus />
          </Field>
          <button type="submit" className="btn btn-primary" disabled={!proof.trim()}>Attach proof</button>
        </form>
      </Modal>
      <Modal open={changes} title="Request changes" onClose={() => setChanges(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; setState('Changes requested'); log('Requested RCA changes', note); setNote(''); setChanges(false) }}>
          <Field label="What needs to change" htmlFor="rca-note">
            <textarea id="rca-note" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
          </Field>
          <button type="submit" className="btn btn-primary" disabled={!note.trim()}>Send back</button>
        </form>
      </Modal>
    </>
  )
}
