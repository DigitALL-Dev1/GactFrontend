import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Toggle } from '../../components/ui'
import { useStore, type Track } from '../../state/store'

const TRACKS: { track: Track; tag: string; blurb: string; points: string[]; builds: number }[] = [
  {
    track: 'Express', tag: 'Short track', builds: 3,
    blurb: 'Small, internal, reversible builds with the minimum set of functions.',
    points: ['5 gates: G0, Go, Verify, Release, Value', 'One-page case, light BRD and PRD', 'AI does about 95% of the work', 'Baseline NFRs, standard architecture', 'Typical build: 2 to 5 days'],
  },
  {
    track: 'Assured', tag: 'Long track', builds: 4,
    blurb: 'Everything else: full governance, architecture and system testing.',
    points: ['All 10 gates, G0 to G9', 'Full case, BRD, PRD, NFRs, architecture', 'AI does 50 to 75% of the work', 'System testing, UAT, DR drill', 'Typical build: 1 to 4 weeks'],
  },
]

/** S02 Choose track (FR-TRK-03): sets the person's menu and home only. */
export default function ChooseTrack() {
  const { user, track, setTrack, log } = useStore()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [remember, setRemember] = useState(true)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  function choose(t: Track) {
    setTrack(t)
    if (!remember) localStorage.removeItem('gact.track')
    log('Chose track', t)
    navigate(params.get('next') ?? (t === 'Express' ? '/build' : '/'))
  }

  return (
    <div className="track-page">
      <header className="track-top">
        <div><span className="brand-name">GACT</span><p className="muted small">GREEN Acumen Concept to Transformation</p></div>
        <img src="/green-digitall-logo.png" alt="GREEN DigitALL" className="logo" />
      </header>
      <main className="track-card card">
        <h1 className="page-title">{greeting}, {user.name.split(' ')[0]}</h1>
        <p className="muted">Signed in, second factor confirmed. Which track are you working in today?</p>
        <div className="grid g-2 mt">
          {TRACKS.map((t) => (
            <section key={t.track} className={`track-option ${t.track === (track ?? 'Assured') ? 'suggested' : ''}`} aria-label={`${t.track} track`}>
              <h2>{t.track} <span className={`badge badge-${t.track === 'Express' ? 'blue' : 'green'}`}>{t.tag}</span></h2>
              <p className="muted">{t.blurb}</p>
              <ul className="list-plain check-list">
                {t.points.map((p) => <li key={p}><span className="check" aria-hidden="true">✓</span>{p}</li>)}
              </ul>
              <div className="row between mt">
                <span className="muted small"><strong>{t.builds} of your builds</strong></span>
                <button className={`btn ${t.track === (track ?? 'Assured') ? 'btn-primary' : 'btn-secondary'}`} onClick={() => choose(t.track)}>Work in {t.track}</button>
              </div>
            </section>
          ))}
        </div>
        <div className="ai-panel mt">
          <h2 className="ai-title" style={{ fontSize: 16 }}>Good to know</h2>
          <p>Your choice sets your menu and home screen only. Each build's own track is set at G0 by the eligibility rules and confirmed by the CEO. An Express build moves to Assured by itself if a rule stops holding, such as personal data being added.</p>
        </div>
        <div className="row between mt">
          <div style={{ width: 240 }}><Toggle label="Remember my choice" checked={remember} onChange={setRemember} /></div>
          <span className="muted small">Switch any time from your name in the menu</span>
        </div>
      </main>
      <p className="muted small track-foot">S02 Choose track | Serves BR-TRK-001 to 008, FR-TRK-01 to 05 | GX1X shell V3</p>
    </div>
  )
}
