// Starting documents for S07 BRD and PRD studio (synthetic, Ples SMS).
// Each level-2 heading is one section; the outline and the checks read them from the document.

export type DocKind = 'brd' | 'prd'

export const DOC_META: Record<DocKind, { label: string; title: string; version: string; standard: string }> = {
  brd: { label: 'BRD', title: 'Business Requirements Document', version: 'V1.3', standard: 'BX1, GTD' },
  prd: { label: 'PRD', title: 'Product Requirements Document', version: 'V1.1', standard: 'PX1, GTD' },
}

/** BX1 sections that must not be empty before the BRD can move on (FR-DEF-01). */
export const BRD_REQUIRED = ['USPs', 'Success factors', 'AI value', 'GIS value', 'Monetisation', 'Value measures']
/** PRD sections that must not be empty (FR-DEF-02). */
export const PRD_REQUIRED = ['Overview', 'Functional requirements', 'Non-functional requirements']

export const BRD_HTML = `
<h1>Ples SMS, Business Requirements Document</h1>
<p><em>Version 1.3, draft. Owner Bernard George. Standard BX1, format GTD. Synthetic data.</em></p>
<h2>Summary</h2>
<p>Ples SMS gives field teams offline capture, voice entry with checks and map-first dashboards, so household data is captured once and is visible the same day.</p>
<h2>Problem</h2>
<p>Household data is captured on paper and entered twice. Errors reach 12 per cent and reports arrive two weeks late.</p>
<h2>Objectives</h2>
<ul><li>Halve data entry time for field officers.</li><li>Map every household visited.</li><li>Cut entry errors below 2 per cent.</li></ul>
<h2>Scope</h2>
<p><strong>In scope:</strong> field capture, offline sync, dashboards and the household map.</p>
<p><strong>Out of scope:</strong> payments and payroll.</p>
<h2>Stakeholders</h2>
<p>Field officers, province managers, the NMCA programme team and GREEN DigitALL.</p>
<h2>Assumptions</h2>
<ul><li>Officers have Android phones.</li><li>Mobile coverage is patchy, so the app must work offline for a full day.</li></ul>
<h2>USPs</h2>
<table><tbody>
<tr><th><p>USP</p></th><th><p>Proof</p></th><th><p>Status</p></th></tr>
<tr><td><p>Offline field capture</p></td><td><p>Pilot data</p></td><td><p>Proven</p></td></tr>
<tr><td><p>Voice with checks</p></td><td><p>Test set</p></td><td><p>Partial</p></td></tr>
<tr><td><p>Map-first dashboards</p></td><td><p>Prototype</p></td><td><p>Proven</p></td></tr>
<tr><td><p>Push upgrade</p></td><td><p>Not yet</p></td><td><p>Open</p></td></tr>
</tbody></table>
<p>Each USP is tested against named competitors.</p>
<h2>Success factors</h2>
<ol><li>Uptake: 80 per cent of officers active weekly by month 3.</li><li>Sync success above 98 per cent.</li><li>Data quality: errors below 2 per cent.</li></ol>
<h2>AI value</h2>
<p>Voice capture with validation cuts entry time by half and catches impossible values before they are saved.</p>
<h2>GIS value</h2>
<p>Every household sits on a map, with visits by province and gaps in coverage shown to managers.</p>
<h2>Monetisation</h2>
<p></p>
<h2>Processes</h2>
<p>Capture, check, sync, review and report.</p>
<h2>Requirements</h2>
<p>42 requirements, 31 of them Must. Detailed requirements are in the PRD.</p>
<h2>Value measures</h2>
<table><tbody>
<tr><th><p>Measure</p></th><th><p>Baseline</p></th><th><p>Target</p></th></tr>
<tr><td><p>Entry time per household</p></td><td><p>14 minutes</p></td><td><p>7 minutes</p></td></tr>
<tr><td><p>Error rate</p></td><td><p>12 per cent</p></td><td><p>2 per cent</p></td></tr>
<tr><td><p>Households mapped</p></td><td><p>0</p></td><td><p>All visited</p></td></tr>
</tbody></table>
`

export const PRD_HTML = `
<h1>Ples SMS, Product Requirements Document</h1>
<p><em>Version 1.1, draft. Owner Zain Israr. Standard PX1, format GTD. Synthetic data.</em></p>
<h2>Overview</h2>
<p>Ples SMS is a mobile-first app for field officers, with a web dashboard for managers. This PRD turns each BRD requirement into functional requirements with acceptance conditions.</p>
<h2>Roles and permissions</h2>
<table><tbody>
<tr><th><p>Role</p></th><th><p>Can</p></th><th><p>Cannot</p></th></tr>
<tr><td><p>Field officer</p></td><td><p>Capture and sync households</p></td><td><p>See other provinces</p></td></tr>
<tr><td><p>Province manager</p></td><td><p>Review, approve and report</p></td><td><p>Edit captured data</p></td></tr>
<tr><td><p>NMCA viewer</p></td><td><p>Read dashboards</p></td><td><p>Edit anything</p></td></tr>
</tbody></table>
<h2>Functional requirements</h2>
<table><tbody>
<tr><th><p>ID</p></th><th><p>Requirement</p></th><th><p>Priority</p></th><th><p>Source</p></th><th><p>Acceptance</p></th></tr>
<tr><td><p>FR-CAP-01</p></td><td><p>Capture a household offline</p></td><td><p>M</p></td><td><p>BR-CAP-001</p></td><td><p>Given no signal, when a household is saved, then it is stored and synced later.</p></td></tr>
<tr><td><p>FR-CAP-02</p></td><td><p>Voice entry with validation</p></td><td><p>M</p></td><td><p>BR-CAP-002</p></td><td><p>Given an impossible age, when spoken, then the field is flagged before saving.</p></td></tr>
<tr><td><p>FR-MAP-01</p></td><td><p>Show visited households on a map</p></td><td><p>M</p></td><td><p>BR-GIS-001</p></td><td><p></p></td></tr>
<tr><td><p>FR-RPT-01</p></td><td><p>Weekly province report</p></td><td><p>S</p></td><td><p>BR-RPT-001</p></td><td><p>Given Monday 06:00, then each manager receives last week's report.</p></td></tr>
</tbody></table>
<h2>Non-functional requirements</h2>
<ul><li>Works offline for 24 hours on a mid-range Android phone.</li><li>Dashboard loads in under 2 seconds on 4G.</li><li>WCAG 2.2 AA in every theme.</li></ul>
<h2>Screens</h2>
<p>24 screens, designed on GX1X in the screen designer (S18).</p>
<h2>Open items</h2>
<p>Hourly rates for the cost ledger, from the CEO.</p>
`

/** Sample drafts shown by the AI assist panel until a real AI model is connected. */
export const SAMPLE_DRAFTS: Record<string, string> = {
  Monetisation: '<p>Per-household subscription for NMCA at PGK 2 a month, plus a set-up fee of PGK 4,000 per province. Break-even at 9 provinces.</p><ul><li>Year 1: 3 provinces, PGK 156,000.</li><li>Year 2: 9 provinces, PGK 468,000.</li></ul>',
  'Value measures': '<p>Entry time per household, error rate and households mapped, each with a baseline and a target, reported monthly against this BRD.</p>',
  'GIS value': '<p>Every household is placed on a map, so managers see visits by province and gaps in coverage the same day.</p>',
  'AI value': '<p>Voice capture with validation halves entry time and catches impossible values before they are saved.</p>',
  'Success factors': '<ol><li>80 per cent of officers active weekly by month 3.</li><li>Sync success above 98 per cent.</li><li>Errors below 2 per cent.</li></ol>',
  'Open items': '<ul><li>Hourly rates for the cost ledger, from the CEO.</li><li>Voice-over option for training videos.</li></ul>',
  Screens: '<p>24 GX1X screens covering every function, checked for dead ends by the route checker.</p>',
}

export function sampleDraft(section: string): string {
  return SAMPLE_DRAFTS[section] ?? `<p>Draft for ${section}: state the facts, the figures with their sources, and what the reader must decide.</p>`
}

/** Sample acceptance condition for a requirement row (FR-DEF-02). */
export function sampleAcceptance(requirement: string): string {
  return `Given a field officer, when they ${requirement.charAt(0).toLowerCase()}${requirement.slice(1)}, then the result is visible on the dashboard within 1 minute.`
}

export const COMPARE: Record<DocKind, { section: string; change: string; tone: 'green' | 'blue' | 'red' }[]> = {
  brd: [
    { section: 'USPs', change: 'Added USP 4', tone: 'green' },
    { section: 'GIS value', change: 'Changed', tone: 'blue' },
    { section: 'Requirements', change: '+3 Must', tone: 'blue' },
    { section: 'Monetisation', change: 'Removed text', tone: 'red' },
  ],
  prd: [
    { section: 'Functional requirements', change: 'Added FR-RPT-01', tone: 'green' },
    { section: 'Non-functional requirements', change: 'Changed load time', tone: 'blue' },
  ],
}
