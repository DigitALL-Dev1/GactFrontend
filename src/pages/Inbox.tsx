import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AiPanel, Badge, Card, DataTable, PageHeader } from '../components/ui'
import { RejectModal, SecondFactorModal } from '../components/Decision'
import { useStore } from '../state/store'
import type { EvidenceRow } from '../data/mock'

/** S02 Approval inbox: evidence for one digest, AI recommendation, one-click approval. */
export default function Inbox() {
  const { approvals, decideApproval, can, toast, user } = useStore()
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState(approvals.find((a) => a.status === 'waiting')?.id ?? approvals[0].id)
  const [twoFactor, setTwoFactor] = useState(false)
  const [reject, setReject] = useState(false)
  const item = approvals.find((a) => a.id === selectedId)!
  const waiting = approvals.filter((a) => a.status === 'waiting')
  const complete = item.evidence.every((e) => e.tone === 'green')
  const canApprove = can('approve') && item.status === 'waiting' && complete
  const approveLabel = item.kind === 'release' ? 'Approve and release by one click' : 'Approve'

  return (
    <>
      <PageHeader crumbs={[{ label: 'Approval inbox' }]} title="Approval inbox" />
      <div className="grid g-wide-right">
        <Card title={`Waiting for you, ${waiting.length}`}>
          <div role="listbox" aria-label="Decisions">
            {approvals.map((a) => (
              <button
                key={a.id}
                role="option"
                aria-selected={a.id === selectedId}
                className={`select-card ${a.id === selectedId ? 'on' : ''}`}
                onClick={() => setSelectedId(a.id)}
              >
                <h3>{a.status === 'waiting' ? a.title : a.title.startsWith('Decided') ? a.title : `Decided: ${a.title}`}</h3>
                <p>{a.status === 'waiting' ? a.subtitle : a.decidedNote ?? a.subtitle}</p>
                {a.status === 'waiting' ? <Badge tone={a.dueTone}>{a.due}</Badge> : <Badge tone={a.status === 'approved' ? 'green' : 'red'}>{a.status === 'approved' ? 'Closed' : 'Rejected'}</Badge>}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="card-title">{item.heading}</h2>
          <p className="muted" style={{ margin: '6px 0 18px' }}>{item.detail}</p>
          <DataTable<EvidenceRow>
            caption="Evidence"
            rows={item.evidence}
            rowKey={(e) => e.item}
            columns={[
              { key: 'item', header: 'Evidence', primary: true, render: (e) => e.item },
              { key: 'result', header: 'Result', render: (e) => <Badge tone={e.tone}>{e.result}</Badge> },
              { key: 'source', header: 'Source', render: (e) => e.source },
            ]}
          />
          <AiPanel title="AI recommendation" className="mt"><p>{item.recommendation}</p></AiPanel>

          {item.status === 'waiting' ? (
            <>
              <p className="muted small mt">Approval needs a fresh second factor. Recorded with time and device.</p>
              {!can('approve') && <p className="disabled-reason">Only the CEO can approve. You are signed in as {user.role}.</p>}
              {can('approve') && !complete && <p className="disabled-reason">The record is incomplete, so approval is unavailable.</p>}
              <div className="btn-row mt">
                <button className="btn btn-primary" disabled={!canApprove} onClick={() => setTwoFactor(true)}>{approveLabel}</button>
                <button className="btn btn-secondary" disabled={!can('approve')} onClick={() => setReject(true)}>Reject with reason</button>
                {item.link && <Link to={item.link} className="btn btn-ghost">Open record</Link>}
              </div>
            </>
          ) : (
            <p className="mt"><Badge tone={item.status === 'approved' ? 'green' : 'red'}>{item.status === 'approved' ? 'Approved' : 'Rejected'}</Badge> <span className="muted">{item.decidedNote}</span></p>
          )}
        </Card>
      </div>

      <SecondFactorModal
        open={twoFactor}
        action={`Approve ${item.title}`}
        onClose={() => setTwoFactor(false)}
        onVerified={() => {
          setTwoFactor(false)
          decideApproval(item.id, 'approved', `Approved ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} by ${user.name}`)
          toast(item.kind === 'release' ? 'Approved. Release started.' : 'Approved and recorded.')
          if (item.kind === 'release') navigate('/release')
          if (item.kind === 'plan') navigate('/invest')
        }}
      />
      <RejectModal
        open={reject}
        returnGate={item.returnGate}
        onClose={() => setReject(false)}
        onReject={(reason) => {
          setReject(false)
          decideApproval(item.id, 'rejected', `Returned to ${item.returnGate}: ${reason}`)
          toast(`Rejected and returned to ${item.returnGate}.`, 'red')
        }}
      />
    </>
  )
}
