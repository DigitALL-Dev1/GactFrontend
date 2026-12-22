import { useState } from 'react'
import { AiPanel, Badge, Card, PageHeader } from '../components/ui'
import { designerScreens, linksChecked } from '../data/mock'
import { useStore } from '../state/store'

const PREVIEW_WIDTHS = [360, 390, 768, 1440]

/** S06 Screen designer: screens per product, phone preview, widths and link check (FR-DEF-03). */
export default function ScreenDesigner() {
  const { log, toast } = useStore()
  const [screen, setScreen] = useState('Map')
  const [width, setWidth] = useState(390)
  const [checked, setChecked] = useState<'idle' | 'running' | 'done'>('done')

  function runCheck() {
    setChecked('running')
    setTimeout(() => { setChecked('done'); log('Ran route check', 'Ples SMS, 24 screens'); toast('Route check: no dead ends.') }, 900)
  }

  // Preview frame scales so wide breakpoints still fit the panel.
  const frameWidth = Math.min(340, 340 * (width / 390))

  return (
    <>
      <PageHeader crumbs={[{ label: 'Define', to: '/define' }, { label: 'Ples SMS' }, { label: 'Screens' }]} title="Screen designer, Ples SMS" />
      <div className="grid g-3col">
        <Card title="Screens, 24">
          {designerScreens.map((s) => (
            <button key={s} className={`outline-item ${screen === s ? 'on' : ''}`} onClick={() => setScreen(s)}>{s}</button>
          ))}
          <div className="stack mt" style={{ alignItems: 'flex-start', gap: 8 }}>
            {checked === 'done' ? <Badge tone="green">No dead ends</Badge> : <Badge tone="blue">Checking routes</Badge>}
            <Badge tone="grey">GX1X, GREEN Light</Badge>
            <button className="btn btn-secondary btn-sm" onClick={runCheck} disabled={checked === 'running'}>Run route check</button>
          </div>
        </Card>

        <Card title={`${screen} screen at ${width} px`}>
          <div className="phone-frame" style={{ width: Math.max(frameWidth, 260) }}>
            {screen === 'Map' ? (
              <>
                <svg viewBox="0 0 320 400" role="img" aria-label="Map preview" style={{ background: '#e8eef2', borderRadius: 10 }}>
                  <polygon points="80,110 140,130 190,190 240,210 285,280 260,330 210,320 150,355 100,300 50,280 30,170" fill="#dceadf" stroke="#9cc3a6" strokeWidth="2" />
                  <circle cx="125" cy="200" r="11" fill="#157a3c" stroke="#fff" strokeWidth="3" />
                  <circle cx="190" cy="265" r="11" fill="#d97706" stroke="#fff" strokeWidth="3" />
                  <text x="310" y="390" textAnchor="end" fontSize="12" fill="#6b7280">MapLibre, OpenStreetMap</text>
                </svg>
                <div className="card" style={{ padding: 16 }}><strong>Household H-2231</strong></div>
                <button className="btn btn-primary btn-block" onClick={() => toast('Opens household detail, S03.', 'blue')}>Open household</button>
              </>
            ) : (
              <>
                <div className="card" style={{ padding: 16 }}><strong>{screen}</strong><p className="muted small">GX1X layout, labels above fields.</p></div>
                <div className="card" style={{ padding: 16, height: 160 }} />
                <button className="btn btn-primary btn-block">Primary action</button>
              </>
            )}
          </div>
          <div className="row mt" style={{ justifyContent: 'center' }} role="radiogroup" aria-label="Preview width">
            {PREVIEW_WIDTHS.map((w) => (
              <button key={w} role="radio" aria-checked={w === width} className={`badge ${w === width ? 'badge-blue' : 'badge-green'}`} style={{ border: 0, cursor: 'pointer' }} onClick={() => setWidth(w)}>{w} px</button>
            ))}
          </div>
        </Card>

        <div className="stack">
          <AiPanel title="Designer agent">
            <p>Built from PRD FR-GEO-01.</p>
            <p>Uses GX1 map card and bottom sheet.</p>
            <p>Check: labels above fields, one action.</p>
          </AiPanel>
          <Card title="Links checked">
            <ul className="list-plain">
              {linksChecked.map((l) => (
                <li key={l.from} className="list-row"><span>{l.from}</span><strong>{l.to}</strong></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}
