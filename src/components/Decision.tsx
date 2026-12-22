import { useState } from 'react'
import { Field, Modal } from './ui'

/** Approval needs a fresh second factor (PRD S02, SX1). Prototype: any 6 digits are accepted. */
export function SecondFactorModal({ open, onClose, onVerified, action }: {
  open: boolean
  onClose: () => void
  onVerified: () => void
  action: string
}) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.')
      return
    }
    setCode('')
    setError('')
    onVerified()
  }

  return (
    <Modal open={open} title="Confirm with second factor" onClose={() => { setCode(''); setError(''); onClose() }}>
      <form onSubmit={submit} className="stack">
        <p>{action}. This is recorded with time and device.</p>
        <Field label="Authenticator code" htmlFor="otp" error={error}>
          <input
            id="otp"
            className="input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            autoFocus
          />
        </Field>
        <p className="muted small">Prototype: any 6 digits are accepted.</p>
        <div className="btn-row">
          <button type="submit" className="btn btn-primary">Verify and approve</button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  )
}

/** Reject requires a reason and names the gate the item returns to. */
export function RejectModal({ open, onClose, onReject, returnGate }: {
  open: boolean
  onClose: () => void
  onReject: (reason: string) => void
  returnGate?: string
}) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (reason.trim().length < 5) {
      setError('A reason is required.')
      return
    }
    onReject(reason.trim())
    setReason('')
    setError('')
  }

  return (
    <Modal open={open} title="Reject with reason" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        {returnGate && <p>The item returns to <strong>{returnGate}</strong>.</p>}
        <Field label="Reason" htmlFor="reason" error={error}>
          <textarea id="reason" className="input" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </Field>
        <div className="btn-row">
          <button type="submit" className="btn btn-danger">Reject</button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  )
}
