import { useState } from 'react'
import { Badge, Card, DataTable, PageHeader } from '../components/ui'
import { networkSuite, testLayers, widths, type Tone } from '../data/mock'
import { useStore, type Density, type Theme } from '../state/store'

const tone = (v: string): Tone => (v === 'Clean' ? 'green' : 'amber')

/** S09 Verification and network: two cycles, network suite on VPS2 and VPS1, six widths (FR-VER-01 to 05). */
export default function Verification() {
  const { log, toast } = useStore()
  const [theme, setTheme] = useState<Theme>('green-light')
  const [layout, setLayout] = useState<Density>('standard')

  function refuseActive(tool: string) {
    toast(`Refused by configuration: ${tool} never runs against VPS1.`, 'red')
    log('Refused active test', `${tool} on VPS1`, 'Network suite')
  }

  return (
    <>
      <PageHeader crumbs={[{ label: 'Verify', to: '/verify' }, { label: 'GACT 2.0' }, { label: 'Digest 9f2c41ab' }]} title="Verification and network testing" />
      <div className="grid g-2">
        <Card title="Test layers, two cycles">
          <DataTable
            caption="Test layers"
            rows={testLayers}
            rowKey={(r) => r.layer}
            columns={[
              { key: 'layer', header: 'Layer', primary: true, render: (r) => r.layer },
              { key: 'c1', header: 'Cycle 1', render: (r) => <Badge tone={tone(r.c1)}>{r.c1}</Badge> },
              { key: 'c2', header: 'Cycle 2', render: (r) => <Badge tone={tone(r.c2)}>{r.c2}</Badge> },
            ]}
          />
          <p className="muted small mt">Cycle 2 ran on the new digest in a fresh environment.</p>
        </Card>
        <Card title="Network suite">
          <DataTable
            caption="Network suite"
            rows={[...networkSuite]}
            rowKey={(r) => r.tool}
            columns={[
              { key: 'tool', header: 'Tool', primary: true, render: (r) => r.tool },
              { key: 'vps2', header: 'VPS2', render: (r) => <Badge tone={r.vps2Tone}>{r.vps2}</Badge> },
              { key: 'vps1', header: 'VPS1', render: (r) => <Badge tone={r.vps1Tone}>{r.vps1}</Badge> },
            ]}
          />
          <div className="row mt">
            <span className="muted small grow">Active tests are refused on VPS1 by configuration.</span>
            <button className="btn btn-secondary btn-sm" onClick={() => refuseActive('SQLMap')}>Try SQLMap on VPS1</button>
          </div>
        </Card>
      </div>

      <Card title="Screen widths, GX1X themes" className="mt" actions={
        <div className="row">
          <select className="input" style={{ minHeight: 36, width: 'auto' }} value={theme} onChange={(e) => setTheme(e.target.value as Theme)} aria-label="Theme">
            <option value="green-light">GREEN Light</option>
            <option value="high-contrast">High contrast</option>
            <option value="client-brand">Client brand</option>
          </select>
          <select className="input" style={{ minHeight: 36, width: 'auto' }} value={layout} onChange={(e) => setLayout(e.target.value as Density)} aria-label="Layout">
            <option value="comfortable">Comfortable</option>
            <option value="standard">Standard</option>
            <option value="compact">Compact</option>
          </select>
        </div>
      }>
        <div className="width-frames">
          {widths.map((w) => (
            <div key={w} className="width-cell">
              <div className="width-frame" style={{ width: '100%' }}><span style={{ width: `${Math.max(14, (w / 1920) * 90)}%` }} /></div>
              {w} px
              <Badge tone="green">Pass</Badge>
            </div>
          ))}
        </div>
        <p className="muted small mt">All 20 screens pass at six widths in {theme.replace('-', ' ')}, {layout}. A failure at 360 px blocks release.</p>
      </Card>
    </>
  )
}
