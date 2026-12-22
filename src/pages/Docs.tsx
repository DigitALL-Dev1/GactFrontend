import { useEffect, useState } from 'react'
import { Badge, Card, DataTable, Field, Modal, PageHeader } from '../components/ui'
import { docSet, docTone, voiceOver } from '../data/mock'
import { useStore } from '../state/store'

/** S14 Docs and videos (FR-DOC-01 to 03): publish only after approval. */
export default function Docs() {
  const { can, log, toast } = useStore()
  const [playing, setPlaying] = useState(false)
  const [step, setStep] = useState(2)
  const [videoState, setVideoState] = useState<'For approval' | 'Published' | 'Sent back'>('For approval')
  const [docs, setDocs] = useState(docSet)
  const [sendBack, setSendBack] = useState(false)
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => setStep((s) => {
      if (s >= voiceOver.length - 1) { setPlaying(false); return s }
      return s + 1
    }), 2200)
    return () => clearInterval(t)
  }, [playing])

  return (
    <>
      <PageHeader crumbs={[{ label: 'Docs and videos', to: '/docs' }, { label: 'GACT 2.0.0' }]} title="Documents and training videos" />
      <div className="grid g-wide-left">
        <Card title="Video 04: Approve a release">
          <div className="video">
            <img src="/green-digitall-logo.png" alt="GREEN DigitALL" className="logo" />
            <button
              className={playing ? 'pause' : 'play'}
              aria-label={playing ? 'Pause' : 'Play'}
              onClick={() => { if (!playing && step >= voiceOver.length - 1) setStep(0); setPlaying(!playing) }}
            />
            <div className="caption" aria-live="polite">Step {step + 1}: {voiceOver[step].replace(/\.$/, '')}{step === 2 ? ' is green.' : '.'}</div>
            <div className="progress" style={{ width: `${((step + 1) / voiceOver.length) * 100}%` }} />
          </div>
          <div className="btn-row mt">
            {videoState === 'Published' ? (
              <Badge tone="green">Published, visible to users</Badge>
            ) : (
              <>
                <button className="btn btn-primary" disabled={!can('approve')} onClick={() => { setVideoState('Published'); log('Approved and published', 'Video 04'); toast('Video 04 published.') }}>Approve and publish</button>
                <button className="btn btn-secondary" disabled={!can('approve')} onClick={() => setSendBack(true)}>Send back</button>
                <span className="muted small">{videoState === 'Sent back' ? 'Sent back for regeneration.' : 'Hidden from users until approved.'}</span>
              </>
            )}
          </div>
        </Card>
        <Card title="Voice-over script">
          <ol className="list-plain">
            {voiceOver.map((s, i) => (
              <li key={s} className={`script-step ${i === step ? 'on' : ''}`}>
                <button className="outline-item" style={{ padding: 0, fontWeight: 'inherit', color: 'inherit' }} onClick={() => setStep(i)}>{i + 1} {s}</button>
              </li>
            ))}
          </ol>
          <div className="row mt"><Badge tone="blue">Phone and desktop</Badge><Badge tone="grey">Version 2.0.0</Badge></div>
        </Card>
      </div>

      <Card title="Documentation set, 2.0.0" className="mt">
        <DataTable
          caption="Documentation set"
          rows={docs}
          rowKey={(d) => d.doc}
          columns={[
            { key: 'd', header: 'Document', primary: true, render: (d) => d.doc },
            { key: 'f', header: 'Format', render: (d) => d.format },
            { key: 's', header: 'State', render: (d) => <Badge tone={docTone[d.state]}>{d.state}</Badge> },
            {
              key: 'a', header: 'Action', render: (d) => d.state === 'For review' && can('approve') ? (
                <button className="btn btn-secondary btn-sm" onClick={() => { setDocs(docs.map((x) => (x.doc === d.doc ? { ...x, state: 'Approved' } : x))); log('Approved document', d.doc) }}>Approve</button>
              ) : <span className="muted small">None</span>,
            },
          ]}
        />
        <p className="muted small mt">Every document carries the GREEN DigitALL logo and follows GTD. An undocumented screen blocks release.</p>
      </Card>

      <Modal open={sendBack} title="Send back with reason" onClose={() => setSendBack(false)}>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!reason.trim()) return; setVideoState('Sent back'); log('Sent back', `Video 04: ${reason}`); setReason(''); setSendBack(false) }}>
          <Field label="Reason" htmlFor="sb-reason">
            <textarea id="sb-reason" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          </Field>
          <button className="btn btn-primary" type="submit" disabled={!reason.trim()}>Send back</button>
        </form>
      </Modal>
    </>
  )
}
