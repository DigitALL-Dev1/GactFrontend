import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Field, Modal } from '../../components/ui'
import { useStore } from '../../state/store'
import { ApiError, GOOGLE_CLIENT_ID, googleSignIn, passwordSignIn, verifyCode, type MfaChallenge, type Session, type SignInRoute } from '../../api/gactAuth'

const ROUTES: SignInRoute[] = ['HCM staff', 'Client', 'Developer']
const ID_LABEL: Record<SignInRoute, string> = { 'HCM staff': 'HCM staff ID or email', Client: 'Client email', Developer: 'Developer email' }
const ID_PLACEHOLDER: Record<SignInRoute, string> = { 'HCM staff': 'e.g. GL-0142', Client: 'name@company.com', Developer: 'name@company.com' }

/* Google Identity Services, loaded only when a client ID is configured. */
interface GoogleId {
  accounts: { id: {
    initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string; hd?: string }) => void
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void
  } }
}
declare global { interface Window { google?: GoogleId } }
function loadGoogleScript(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google)
  return new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = 'https://accounts.google.com/gsi/client'
    el.async = true
    el.onload = () => (window.google ? resolve(window.google) : reject(new Error('Google did not load')))
    el.onerror = () => reject(new Error('Google did not load'))
    document.head.appendChild(el)
  })
}

/** S01 Sign in (FR-AUT-01 to 04), backed by the GACT sign-in API. */
export default function SignIn() {
  const { signIn, log, toast, track, display, setDisplay } = useStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')
  const [route, setRoute] = useState<SignInRoute>('HCM staff')
  const [id, setId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [googleError, setGoogleError] = useState('')
  const [breakGlass, setBreakGlass] = useState(false)
  const googleBox = useRef<HTMLDivElement>(null)

  useEffect(() => { document.title = 'Sign in, GACT' }, [])

  function finish(session: Session, via: string) {
    signIn(session)
    log('Signed in', via, session.account.name)
    navigate(track && next ? next : `/track${next ? `?next=${encodeURIComponent(next)}` : ''}`)
  }

  // Render Google's own button when a client ID is configured (Google branding rules).
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || challenge) return
    let cancelled = false
    loadGoogleScript().then((g) => {
      if (cancelled || !googleBox.current) return
      g.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async ({ credential }) => {
          setGoogleError(''); setBusy(true)
          try { finish(await googleSignIn(credential), 'Google Workspace') }
          catch (e) { setGoogleError(e instanceof ApiError ? e.message : 'Google sign-in failed. Try again.') }
          finally { setBusy(false) }
        },
      })
      g.accounts.id.renderButton(googleBox.current, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', width: googleBox.current.offsetWidth || 400 })
    }).catch(() => !cancelled && setGoogleError('Google sign-in could not load. Check your connection, or use another account.'))
    return () => { cancelled = true }
    // finish depends on navigation state only; re-render the button when the step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge])

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault()
    if (!id.trim() || !password) { setError('Enter your ID and password.'); return }
    setError(''); setBusy(true)
    try {
      const c = await passwordSignIn(route, id.trim(), password)
      setChallenge(c); setCode(''); setCodeError('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed. Try again.')
    } finally { setBusy(false) }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault()
    if (!challenge) return
    if (!/^\d{6}$/.test(code)) { setCodeError('Enter the 6-digit code.'); return }
    setCodeError(''); setBusy(true)
    try {
      finish(await verifyCode(challenge.challenge_id, code), `${route} password and email code`)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Verification failed. Try again.'
      // An expired or used-up challenge means starting again from the password.
      if (err instanceof ApiError && (err.status === 401 || err.status === 429)) { setChallenge(null); setPassword(''); setError(msg) }
      else setCodeError(msg)
    } finally { setBusy(false) }
  }

  return (
    <div className="signin">
      <section className="signin-hero" aria-label="About GACT">
        <img src="/green-digitall-logo.png" alt="GREEN DigitALL" className="signin-logo" />
        <h1 className="hero-title">Build what matters.<br /><span>Prove that it works.</span></h1>
        <p className="hero-sub">GACT takes every GREEN build from a business problem to proven value: case, design, code, tests, release and results in one governed flow.</p>
        <svg className="gates" viewBox="0 0 800 130" role="img" aria-label="Gates G0 to G9, current gate G5">
          <polyline points="20,40 110,60 195,75 280,78 365,70 450,53" fill="none" stroke="#22a94e" strokeWidth="3" />
          <polyline points="450,53 535,32 620,13 705,3 790,3" fill="none" stroke="#cfd5d2" strokeWidth="3" />
          {[[20, 40], [110, 60], [195, 75], [280, 78], [365, 70], [450, 53], [535, 32], [620, 13], [705, 3], [790, 3]].map(([x, y], i) => (
            <g key={i}>
              {i === 5 && <circle cx={x} cy={y + 10} r="20" fill="#22a94e" opacity="0.18" />}
              <circle cx={x} cy={y + 10} r="12" fill={i <= 5 ? '#22a94e' : '#fff'} stroke={i <= 5 ? '#22a94e' : '#cfd5d2'} strokeWidth="2" />
              <text x={x} y={y + 14} textAnchor="middle" fontSize="10" fontWeight="700" fill={i <= 5 ? '#fff' : '#6b7280'}>G{i}</text>
            </g>
          ))}
          {[['Prove', 20], ['Define', 195], ['Build', 365], ['Verify', 535], ['Run', 705]].map(([l, x]) => (
            <text key={l} x={Number(x)} y="125" fontSize="13" fill="#56625d" fontWeight="600">{l}</text>
          ))}
        </svg>
        <div className="hero-cards">
          <div className="hero-card"><strong>GACT 2.0, G5 Build</strong><span className="badge badge-green">On track</span><p>Release 2.0.0-rc2, 82% ready</p></div>
          <div className="hero-card"><strong>Plan options, G3</strong><span className="badge badge-green">Approved</span><p>Scenario A, P80 USD 1,300</p></div>
          <div className="hero-card"><strong>AI, for today</strong><span className="badge badge-violet">AI</span><p>2 tips, 1 decision waiting</p></div>
        </div>
        <p className="status"><span className="dot" style={{ background: '#22a94e' }} /> <strong>All systems normal</strong> <span className="muted">Maintenance Sat 20 Dec, 22:00 to 23:00 PNG time; Ping stays up</span></p>
        <p className="muted small">GREEN Limited, Port Moresby. Synthetic data shown.</p>
      </section>

      <section className="signin-form" aria-label="Sign in">
        <p className="brand-line"><span className="brand-name">GACT</span> <span className="muted">GREEN Acumen Concept to Transformation</span></p>
        {!challenge ? (
          <>
            <h2 className="welcome">Welcome back</h2>
            <p className="muted">Sign in to continue. A second factor is always required.</p>
            {GOOGLE_CLIENT_ID ? (
              <div ref={googleBox} className="google-box" aria-label="Continue with Google Workspace" />
            ) : (
              <button className="btn btn-secondary btn-block google" onClick={() => setGoogleError('Google sign-in is not set up yet. Add VITE_GOOGLE_CLIENT_ID to the frontend and GOOGLE_CLIENT_ID to the backend.')}>
                <span className="g">G</span> Continue with Google Workspace
              </button>
            )}
            {googleError ? <p className="field-error center" role="alert">{googleError}</p> : <p className="muted small center">Recommended for GREEN staff</p>}
            <div className="or"><span>or use another account</span></div>
            <div className="seg static route-tabs" role="tablist" aria-label="Account type">
              {ROUTES.map((r) => (
                <button key={r} role="tab" aria-selected={route === r} className={route === r ? 'on' : ''} onClick={() => { setRoute(r); setError('') }}>{r}</button>
              ))}
            </div>
            <form className="stack" onSubmit={submitPassword} noValidate>
              <Field label={ID_LABEL[route]} htmlFor="si-id">
                <input id="si-id" className="input" autoComplete="username" placeholder={ID_PLACEHOLDER[route]} value={id} onChange={(e) => setId(e.target.value)} disabled={busy} />
              </Field>
              <div className="field">
                <div className="row between"><label htmlFor="si-pw">Password</label><button type="button" className="link-btn" onClick={() => toast('Password reset is not connected yet. Ask your GREEN administrator.', 'blue')}>Forgot password</button></div>
                <input id="si-pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
              </div>
              {error && <p className="field-error" role="alert">{error}</p>}
              {error.startsWith('That ID and password do not match') && (
                <p className="muted small">Check you are on the right tab: GREEN staff use <strong>HCM staff</strong>, clients use <strong>Client</strong>, and external developers use <strong>Developer</strong>.</p>
              )}
              <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
              <button type="button" className="btn btn-secondary btn-block" disabled title="Passkeys are not available yet">Sign in with a passkey</button>
              <p className="muted small">Clients and developers join by the link in their invitation, which expires. Passkeys arrive in a later release.</p>
            </form>
          </>
        ) : (
          <form className="stack" onSubmit={submitCode}>
            <h2 className="welcome">Check your email</h2>
            <p className="muted">{challenge.message} It is valid for {Math.round(challenge.expires_in / 60)} minutes.</p>
            {challenge.dev_code && (
              <div className="card new-device"><strong>Development code</strong><p className="small">The server is in development mode and did not send an email. Your code is <strong>{challenge.dev_code}</strong>.</p></div>
            )}
            <Field label="6-digit code" htmlFor="si-code" error={codeError}>
              <input id="si-code" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} disabled={busy} autoFocus />
            </Field>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setChallenge(null); setCode(''); setPassword('') }}>Back</button>
          </form>
        )}
        <div className="signin-links">
          <button className="link-btn" onClick={() => toast('Help: call the GREEN service desk or ask in GCOM Ping.', 'blue')}>Help</button>
          <button className="link-btn" onClick={() => toast('Privacy and acceptable use: your activity is audited; personal data stays in PNG.', 'blue')}>Privacy and acceptable use</button>
          <button className="link-btn danger" onClick={() => setBreakGlass(true)}>Emergency access</button>
        </div>
        <div className="row a11y-row">
          <button className="btn btn-secondary btn-sm" aria-label="Smaller text" onClick={() => setDisplay({ textSize: Math.max(80, display.textSize - 10) })}>A-</button>
          <button className="btn btn-secondary btn-sm" aria-label="Larger text" onClick={() => setDisplay({ textSize: Math.min(140, display.textSize + 10) })}>A+</button>
          <button className="btn btn-secondary btn-sm" aria-pressed={display.theme === 'high-contrast'} onClick={() => setDisplay({ theme: display.theme === 'high-contrast' ? 'green-light' : 'high-contrast' })}>High contrast</button>
          <span className="muted small grow" style={{ textAlign: 'right' }}>English</span>
        </div>
        <p className="muted small">S01 Sign in | Serves BR-AUT-001 to 006, FR-AUT-01 to 04 | GX1X shell V3</p>
      </section>

      <Modal open={breakGlass} title="Emergency access" onClose={() => setBreakGlass(false)}>
        <div className="stack">
          <p>Emergency access works only when Google sign-in is down. Both key holders must authenticate, the CEO is alerted at once, every action is audited, and the credentials must be rotated afterwards.</p>
          <p className="disabled-reason">The break-glass service is not connected yet, so emergency access is not available from this screen.</p>
          <button className="btn btn-secondary" onClick={() => setBreakGlass(false)}>Close</button>
        </div>
      </Modal>
    </div>
  )
}
