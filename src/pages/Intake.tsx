import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, Page, Panel } from '../components/ui'
import { ApiError } from '../api/gactAuth'
import { createIntake, latestDraft, submitIntake, updateIntake, type Intake as SavedIntake, type IntakeFields, type IntakeVoiceField } from '../api/gactIntake'
import { objectives } from '../data/mock25'
import { useStore } from '../state/store'
import '../styles/intake.css'

interface Form { problem: string; user: string; owner: string; objective: string; tier: string; cap: string }

const labels: Record<keyof Form, string> = {
  problem: 'Problem', user: 'Named user', owner: 'Business owner', objective: 'GCOM trace', tier: 'Tier', cap: 'Research cap',
}

// GCOM Charter FY2027 objectives, with the work that already serves each (S51).
const OBJECTIVES = objectives.map((o) => ({ code: o.trace, name: o.objective, programmes: o.programmes, spend: o.spend, status: o.status, tone: o.tone }))

const TIERS = [
  { id: 'T1', name: 'Small', blurb: 'Internal and easy to reverse', gates: 'Express path, 5 gates' },
  { id: 'T2', name: 'Standard', blurb: 'Used by a team or a client', gates: 'All gates, standard review' },
  { id: 'T3', name: 'Critical', blurb: 'Regulated, paid or high impact', gates: 'All gates, CEO at each step' },
]

const CAP_CHIPS = ['20', '40', '80', '120']
const CAP_MIN = 10
const CAP_MAX = 200
const PROBLEM_MAX = 280
const DRAFT_KEY = 'gact.intakeDraft'

// Form field -> API field (Gact backend/api/gact_intake.py).
const VOICE_FIELD: Partial<Record<keyof Form, IntakeVoiceField>> = { problem: 'problem', user: 'named_user', owner: 'business_owner' }

function toApi(form: Form, voice: IntakeVoiceField[]): IntakeFields {
  return {
    problem: form.problem.trim(),
    named_user: form.user.trim(),
    business_owner: form.owner.trim(),
    gcom_objective: form.objective,
    tier: (form.tier || null) as IntakeFields['tier'],
    research_cap_usd: Number(form.cap) > 0 ? Number(form.cap) : null,
    voice_fields: voice,
  }
}

function fromApi(i: SavedIntake, fallbackOwner: string): Form {
  return {
    problem: i.problem, user: i.named_user, owner: i.business_owner || fallbackOwner, objective: i.gcom_objective,
    tier: i.tier ?? '', cap: i.research_cap_usd ? String(i.research_cap_usd) : '40',
  }
}

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

/* ---------- Voice input: browser speech recognition, confirmed before it fills a field ---------- */
type Rec = {
  lang: string; interimResults: boolean; continuous: boolean
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: (e: { error: string }) => void
  onend: () => void; start: () => void; stop: () => void
}
function recognition(): Rec | null {
  const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
  const C = W.SpeechRecognition ?? W.webkitSpeechRecognition
  return C ? new C() : null
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4M8 22h8" />
    </svg>
  )
}
function StopIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" /></svg>
}

/** Text field with a microphone: records, shows a live transcript, and fills the field only after you confirm. */
function VoiceField({ id, label, value, onChange, placeholder, multiline, error, hint, maxLength, onConfirmVoice, voice = true }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean
  error?: string; hint?: string; maxLength?: number; onConfirmVoice: (field: string) => void; voice?: boolean
}) {
  const [state, setState] = useState<'idle' | 'recording' | 'review'>('idle')
  const [heard, setHeard] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [problem, setProblem] = useState('')
  const recRef = useRef<Rec | null>(null)
  const supported = typeof window !== 'undefined' && recognition() !== null

  useEffect(() => {
    if (state !== 'recording') return
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [state])
  useEffect(() => () => recRef.current?.stop(), [])

  function start() {
    if (!supported) { setProblem('Voice input needs Chrome or Edge. You can still type.'); return }
    const r = recognition()!
    r.lang = 'en-AU'; r.interimResults = true; r.continuous = true
    r.onresult = (e) => setHeard(Array.from(e.results).map((x) => x[0].transcript).join(' ').trim())
    r.onerror = (e) => { setProblem(e.error === 'not-allowed' ? 'Microphone access was blocked. Allow it in the browser to record.' : 'Recording stopped. Try again.'); setState('idle') }
    r.onend = () => setState((s) => (s === 'recording' ? 'review' : s))
    recRef.current = r
    setHeard(''); setSeconds(0); setProblem(''); setState('recording')
    r.start()
  }
  function stop() { recRef.current?.stop(); setState('review') }

  const Input = multiline ? 'textarea' : 'input'
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <div className={`vf ${error ? 'has-error' : ''} ${state === 'recording' ? 'is-recording' : ''}`}>
      <div className="vf-label-row">
        <label htmlFor={id}>{label}</label>
        {maxLength && <span className="muted small">{value.length} of {maxLength}</span>}
      </div>
      <div className="vf-box">
        <Input
          id={id}
          className={`input ${voice ? 'vf-input' : ''}`}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          rows={multiline ? 3 : undefined}
          aria-invalid={!!error}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value)}
        />
        {!voice ? null : state === 'recording' ? (
          <button type="button" className="mic-btn recording" onClick={stop} aria-label={`Stop recording ${label}`} title="Stop recording"><StopIcon /></button>
        ) : (
          <button type="button" className="mic-btn" onClick={start} aria-label={`Record ${label} by voice`} title={supported ? 'Record by voice' : 'Voice input needs Chrome or Edge'}><MicIcon /></button>
        )}
      </div>
      {hint && state === 'idle' && !error && !problem && <p id={`${id}-hint`} className="muted small">{hint}</p>}
      {problem && <p className="vf-problem small" role="status">{problem}</p>}
      {state === 'recording' && (
        <div className="vf-live" role="status" aria-live="polite">
          <span className="rec-dot" aria-hidden="true" />
          <span className="rec-label">Recording {clock}</span>
          <span className="rec-wave" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 5) * 0.12}s` }} />)}</span>
          <span className="rec-text">{heard || 'Listening…'}</span>
        </div>
      )}
      {state === 'review' && (
        <div className="vf-review">
          <span className="small"><strong>Transcript</strong>, check it before it goes in</span>
          <textarea className="input" rows={2} value={heard} onChange={(e) => setHeard(e.target.value)} aria-label={`Transcript for ${label}`} placeholder="Nothing was heard. Try again or type it." />
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" disabled={!heard.trim()} onClick={() => { onChange(maxLength ? heard.trim().slice(0, maxLength) : heard.trim()); onConfirmVoice(id); setState('idle') }}>Use this</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={start}>Record again</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState('idle')}>Discard</button>
          </div>
        </div>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  )
}

/** S05 Intake, G0 (FR-PRV-01, FR-GCM-01): by text or voice; Submit stays disabled until the owner and GCOM trace are set. */
export default function Intake() {
  const { user, log, toast, track, signedIn } = useStore()
  const navigate = useNavigate()
  const [form, setForm] = useState<Form>(() => {
    try { return { problem: '', user: '', owner: user.name, objective: '', tier: '', cap: '40', ...JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') } }
    catch { return { problem: '', user: '', owner: user.name, objective: '', tier: '', cap: '40' } }
  })
  // The server copy of this intake while it is a draft; null until it is first saved.
  const [draftId, setDraftId] = useState<string | null>(null)
  const [voiceFields, setVoiceFields] = useState<IntakeVoiceField[]>([])
  const [busy, setBusy] = useState(false)

  // Signed in: pick up the newest draft saved on the server, from any device.
  useEffect(() => {
    if (!signedIn) return
    let live = true
    latestDraft()
      .then((d) => {
        if (!live || !d) return
        setDraftId(d.id)
        setForm(fromApi(d, user.name))
        setVoiceFields(d.voice_fields)
      })
      .catch((e) => { if (live) toast(`Could not load your saved draft. ${errorText(e)}`, 'red') })
    return () => { live = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn])
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })) }

  const ready = !!form.owner.trim() && !!form.objective
  const checks: { label: string; done: boolean; required: boolean }[] = [
    { label: 'Problem described', done: !!form.problem.trim(), required: true },
    { label: 'Named user', done: !!form.user.trim(), required: true },
    { label: 'Business owner', done: !!form.owner.trim(), required: true },
    { label: 'GCOM trace', done: !!form.objective, required: true },
    { label: 'Research cap', done: Number(form.cap) > 0, required: true },
    { label: 'Tier', done: !!form.tier, required: false },
  ]
  const doneCount = checks.filter((c) => c.done).length

  async function submit() {
    const errs: typeof errors = {}
    ;(['problem', 'user', 'owner', 'objective', 'cap'] as (keyof Form)[]).forEach((k) => { if (!form[k].trim()) errs[k] = `${labels[k]} is required.` })
    if (form.cap && !(Number(form.cap) > 0)) errs.cap = 'Research cap must be a positive number.'
    setErrors(errs)
    if (Object.keys(errs).length) {
      toast(`Refused: ${Object.keys(errs).map((k) => labels[k as keyof Form]).join(', ')} missing.`, 'red')
      document.getElementById(Object.keys(errs)[0])?.focus()
      return
    }
    if (signedIn) {
      setBusy(true)
      try {
        const payload = toApi(form, voiceFields)
        if (draftId) {
          await updateIntake(draftId, payload)
          await submitIntake(draftId)
        } else {
          await createIntake(payload, true)
        }
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.status === 409)) setDraftId(null)
        toast(`Not submitted. ${errorText(e)}`, 'red')
        return
      } finally {
        setBusy(false)
      }
      setDraftId(null)
    }
    localStorage.removeItem(DRAFT_KEY)
    log('Submitted intake for G0', form.problem)
    // Express path: intake is followed by the BRD; Assured waits for the G0 decision.
    if (track === 'Express') {
      toast('Submitted for G0. Next: write the BRD.')
      navigate('/define/brd')
    } else {
      toast('Submitted for G0 decision.')
      navigate('/inbox')
    }
  }

  async function saveDraft() {
    if (!signedIn) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
      log('Saved intake draft', form.problem || 'Untitled problem')
      toast('Draft saved on this device. Sign in to save it to your account.', 'blue')
      return
    }
    setBusy(true)
    try {
      const payload = toApi(form, voiceFields)
      const saved = draftId ? await updateIntake(draftId, payload) : await createIntake(payload)
      setDraftId(saved.id)
      localStorage.removeItem(DRAFT_KEY)
      log('Saved intake draft', form.problem || 'Untitled problem')
      toast('Draft saved to your account.', 'blue')
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 409)) setDraftId(null)
      toast(`Draft not saved. ${errorText(e)}`, 'red')
    } finally {
      setBusy(false)
    }
  }

  const voiceConfirmed = (field: string) => {
    const api = VOICE_FIELD[field as keyof Form]
    if (api) setVoiceFields((v) => (v.includes(api) ? v : [...v, api]))
    log('Confirmed voice transcript', `Intake, ${labels[field as keyof Form] ?? field}`)
  }
  const submitAction = { label: busy ? 'Saving…' : 'Submit for G0 decision', onClick: submit, disabled: !ready || busy, reason: busy ? 'Saving to the server.' : 'Set the business owner and GCOM trace first.' }

  return (
    <Page
      code="S05"
      crumbs={[{ label: 'Prove and define', to: '/prove' }, { label: 'New problem' }]}
      title="New problem, G0"
      actions={{ primary: submitAction, secondary: [{ label: 'Save draft', onClick: saveDraft }] }}
      showHeader={false}
      floatingActions={false}
    >
      <div className="intake">
        <form className="intake-main" onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
          <Panel title="The problem" sub="Say it or type it" id="intake-problem">
            <VoiceField
              id="problem" label="What is the problem?" multiline maxLength={PROBLEM_MAX}
              value={form.problem} onChange={(v) => set('problem', v)} error={errors.problem}
              placeholder="Engineers lose 6 hours a week re-entering site data"
              hint="One or two sentences: who loses what, and how much. Press the microphone to say it."
              onConfirmVoice={voiceConfirmed}
            />
          </Panel>

          <Panel title="People" id="intake-people">
            <div className="intake-two">
              <VoiceField
                id="user" label="Named user" value={form.user} onChange={(v) => set('user', v)} error={errors.user}
                placeholder="Site engineers, Lae" hint="The people who feel the problem." onConfirmVoice={voiceConfirmed} voice={false}
              />
              <VoiceField
                id="owner" label="Business owner" value={form.owner} onChange={(v) => set('owner', v)} error={errors.owner}
                placeholder="Bernard George" hint="Accountable for the value." onConfirmVoice={voiceConfirmed} voice={false}
              />
            </div>
          </Panel>

          <Panel title="Governance" sub="How it serves GCOM and what research to fund" id="intake-governance">
            <div className="gov">
              <div className={`gov-row ${errors.objective ? 'has-error' : ''}`}>
                <div className="gov-label">
                  <h3 id="objective" tabIndex={-1}>GCOM trace <span className="req">Required</span></h3>
                  <p className="muted small">Which company objective does this problem serve? Work with no trace is reported to the Board as unplanned.</p>
                </div>
                <div className="gov-control">
                  <div className="select-wrap">
                    <select
                      id="objective-select"
                      className="input gov-select"
                      value={form.objective}
                      aria-labelledby="objective"
                      aria-invalid={!!errors.objective}
                      onChange={(e) => set('objective', e.target.value)}
                    >
                      <option value="">Choose a GCOM objective</option>
                      {OBJECTIVES.map((o) => <option key={o.code} value={`${o.code} ${o.name}`}>{o.code}, {o.name}</option>)}
                    </select>
                  </div>
                  {(() => {
                    const o = OBJECTIVES.find((x) => form.objective === `${x.code} ${x.name}`)
                    return o ? (
                      <div className="obj-summary">
                        <span className="obj-code">{o.code}</span>
                        <span className="obj-meta">{o.programmes}{o.spend ? ` · USD ${o.spend} to date` : ''}</span>
                        <Badge tone={o.tone}>{o.status}</Badge>
                      </div>
                    ) : null
                  })()}
                  {errors.objective && <p className="field-error" role="alert">{errors.objective}</p>}
                </div>
              </div>

              <div className="gov-row">
                <div className="gov-label">
                  <h3 id="tier-label">Tier <span className="opt">Optional</span></h3>
                  <p className="muted small">Sets how much governance the build gets. Not sure? Leave it: the CEO confirms the tier at G0.</p>
                </div>
                <div className="gov-control">
                  <div className="tier-cards" role="radiogroup" aria-labelledby="tier-label">
                    {TIERS.map((t) => {
                      const on = form.tier === t.id
                      return (
                        <button key={t.id} type="button" role="radio" aria-checked={on} className={`tier-card ${on ? 'on' : ''}`} onClick={() => set('tier', on ? '' : t.id)}>
                          <span className="tier-top"><span className="radio-dot" aria-hidden="true" /><strong>{t.id}</strong><span className="tier-name">{t.name}</span></span>
                          <span className="tier-blurb">{t.blurb}</span>
                          <span className="tier-gates">{t.gates}</span>
                        </button>
                      )
                    })}
                  </div>
                  {form.tier && <button type="button" className="link-btn" style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => set('tier', '')}>Clear tier</button>}
                </div>
              </div>

              <div className={`gov-row ${errors.cap ? 'has-error' : ''}`}>
                <div className="gov-label">
                  <h3><label htmlFor="cap">Research cap</label></h3>
                  <p className="muted small">The most AI research may spend on the research pack. It stops at the cap and asks before going further.</p>
                </div>
                <div className="gov-control">
                  <div className="cap-row">
                    <div className="money">
                      <span className="money-unit">USD</span>
                      <input id="cap" className="input" inputMode="decimal" value={form.cap} onChange={(e) => set('cap', e.target.value.replace(/[^\d.]/g, ''))} aria-invalid={!!errors.cap} />
                    </div>
                    <input
                      type="range" className="cap-slider" min={CAP_MIN} max={CAP_MAX} step={10} aria-label="Research cap in USD"
                      value={Math.min(CAP_MAX, Math.max(CAP_MIN, Number(form.cap) || CAP_MIN))}
                      onChange={(e) => set('cap', e.target.value)}
                      style={{ '--fill': `${((Math.min(CAP_MAX, Math.max(CAP_MIN, Number(form.cap) || CAP_MIN)) - CAP_MIN) / (CAP_MAX - CAP_MIN)) * 100}%` } as React.CSSProperties}
                    />
                  </div>
                  <div className="cap-foot">
                    <div className="chips">
                      {CAP_CHIPS.map((c) => (
                        <button key={c} type="button" className={`cap-chip ${form.cap === c ? 'on' : ''}`} aria-pressed={form.cap === c} onClick={() => set('cap', c)}>USD {c}</button>
                      ))}
                    </div>
                    {Number(form.cap) > 0 && <span className="muted small">About {Math.max(1, Math.round(Number(form.cap) / 2.5))} sourced research questions</span>}
                  </div>
                  {errors.cap && <p className="field-error" role="alert">{errors.cap}</p>}
                </div>
              </div>
            </div>
          </Panel>
        </form>

        <aside className="intake-side">
          <section className="card ready-card" aria-label="Ready for G0">
            <div className="row between">
              <h2 className="card-title">Ready for G0</h2>
              <span className={`badge badge-${ready ? 'green' : 'amber'}`}>{doneCount} of {checks.length}</span>
            </div>
            <div className="ready-bar" aria-hidden="true"><span style={{ width: `${(doneCount / checks.length) * 100}%` }} /></div>
            <ul className="ready-list">
              {checks.map((c) => (
                <li key={c.label} className={c.done ? 'done' : ''}>
                  <span className="ready-tick" aria-hidden="true">{c.done ? '✓' : ''}</span>
                  <span className="grow">{c.label}</span>
                  {!c.required && <span className="muted small">Optional</span>}
                  <span className="sr-only">{c.done ? 'done' : 'not done'}</span>
                </li>
              ))}
            </ul>
            {!ready && <p className="disabled-reason small">Submit stays disabled until the business owner and GCOM trace are set.</p>}
            <button className="btn btn-primary btn-block" disabled={!ready || busy} onClick={submit}>{busy ? 'Saving…' : 'Submit for G0 decision'}</button>
            <button className="btn btn-ghost btn-block" disabled={busy} onClick={saveDraft}>Save draft</button>
          </section>

        </aside>
      </div>
    </Page>
  )
}
