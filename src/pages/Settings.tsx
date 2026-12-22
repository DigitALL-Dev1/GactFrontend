import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Card, Field, OptionList, PageHeader, Toggle } from '../components/ui'
import { useStore, type Density, type Frequency, type Theme } from '../state/store'

function SettingsTabs() {
  return (
    <div className="seg static" role="tablist" style={{ marginBottom: 20 }}>
      <NavLink to="/settings" end className={({ isActive }) => (isActive ? 'on' : '')} style={{ textDecoration: 'none', padding: '6px 14px', borderRadius: 8, fontWeight: 600 }}>Display</NavLink>
      <NavLink to="/settings/reports" className={({ isActive }) => (isActive ? 'on' : '')} style={{ textDecoration: 'none', padding: '6px 14px', borderRadius: 8, fontWeight: 600 }}>Reports</NavLink>
    </div>
  )
}

/** S19 Display settings for GX1X (FR-UX-01). */
export function DisplaySettingsPage() {
  const { display, setDisplay } = useStore()
  return (
    <>
      <PageHeader crumbs={[{ label: 'Settings' }]} title="Display settings, GX1X" />
      <SettingsTabs />
      <div className="grid g-3">
        <Card title="Theme">
          <OptionList<Theme>
            name="Theme"
            value={display.theme}
            onChange={(theme) => setDisplay({ theme })}
            options={[
              { value: 'green-light', label: 'GREEN Light', swatch: '#22a94e' },
              { value: 'high-contrast', label: 'High contrast', swatch: '#111' },
              { value: 'client-brand', label: 'Client brand', swatch: '#2563eb' },
            ]}
          />
        </Card>
        <Card title="Layout">
          <OptionList<Density>
            name="Layout"
            value={display.density}
            onChange={(density) => setDisplay({ density })}
            options={[
              { value: 'comfortable', label: 'Comfortable' },
              { value: 'standard', label: 'Standard' },
              { value: 'compact', label: 'Compact' },
            ]}
          />
        </Card>
        <Card title="Menu">
          <Toggle label="Bottom tabs on phone" checked={display.bottomTabs} onChange={(bottomTabs) => setDisplay({ bottomTabs })} />
          <Toggle label="Pin Approval inbox" checked={display.pinApprovals} onChange={(pinApprovals) => setDisplay({ pinApprovals })} />
          <Toggle label="Show AI rail" checked={display.showAiRail} onChange={(showAiRail) => setDisplay({ showAiRail })} />
          <Toggle label="Group by stage" checked={display.groupByStage} onChange={(groupByStage) => setDisplay({ groupByStage })} />
        </Card>
      </div>
      <p className="muted small mt">Changes apply at once and are saved on this device. Themes, layouts and menus are configuration items under version control.</p>
    </>
  )
}

/** S20 Report frequency settings (FR-PMO-03). */
export function ReportSettingsPage() {
  const { reports, setReports, toast } = useStore()
  const [form, setForm] = useState(reports)
  const [error, setError] = useState('')
  const inc = (k: keyof typeof form.include) => (v: boolean) => setForm({ ...form, include: { ...form.include, [k]: v } })

  return (
    <>
      <PageHeader crumbs={[{ label: 'Settings', to: '/settings' }, { label: 'Reports' }]} title="Report settings" />
      <SettingsTabs />
      <p className="muted" style={{ marginBottom: 16 }}>GACT 2.0 project</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!form.recipients.trim()) { setError('Add at least one recipient.'); return }
          // FR-PMO-08: automatic sending is restricted to GREEN recipients.
          const external = form.recipients.split(',').map((r) => r.trim()).filter((r) => r.includes('@') && !/@greendigitall\.com$/i.test(r))
          if (external.length) { setError(`Refused: ${external.join(', ')} is outside GREEN. Automatic reports go to GREEN recipients only.`); return }
          if (!Object.values(form.include).some(Boolean)) { setError('Include at least one section.'); return }
          setError('')
          setReports(form)
          toast('Report settings saved.')
        }}
      >
        <div className="grid g-2">
          <Card title="Periodic email">
            <OptionList<Frequency>
              name="Frequency"
              value={form.frequency}
              onChange={(frequency) => setForm({ ...form, frequency })}
              options={[
                { value: 'daily', label: 'Daily build digest, 07:00 PNG' },
                { value: 'weekly', label: 'Weekly, Monday 06:00' },
                { value: 'monthly', label: 'Monthly, first working day' },
              ]}
            />
          </Card>
          <Card title="Include">
            <Toggle label="Progress and schedule" checked={form.include.progress} onChange={inc('progress')} />
            <Toggle label="Cost and hours" checked={form.include.cost} onChange={inc('cost')} />
            <Toggle label="AI tokens and money" checked={form.include.tokens} onChange={inc('tokens')} />
            <Toggle label="Risks and decisions" checked={form.include.risks} onChange={inc('risks')} />
          </Card>
        </div>
        <div className="card mt stack">
          <Field label="Recipients" htmlFor="recipients" error={error}>
            <input id="recipients" className="input" value={form.recipients} onChange={(e) => setForm({ ...form, recipients: e.target.value })} />
          </Field>
          <button className="btn btn-primary btn-block" type="submit">Save settings</button>
        </div>
      </form>
    </>
  )
}
