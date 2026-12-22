import { lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Shell } from './components/Shell'
import { useStore } from './state/store'
const Portfolio = lazy(() => import('./pages/Portfolio'))
const Inbox = lazy(() => import('./pages/Inbox'))
const Intake = lazy(() => import('./pages/Intake'))
const BusinessCase = lazy(() => import('./pages/BusinessCase'))
const Studio = lazy(() => import('./pages/Studio'))
const BuildMonitor = lazy(() => import('./pages/BuildMonitor'))
const Verification = lazy(() => import('./pages/Verification'))
const Release = lazy(() => import('./pages/Release'))
const Programmes = lazy(() => import('./pages/Programmes').then((m) => ({ default: m.Programmes })))
const ProjectDashboard = lazy(() => import('./pages/Programmes').then((m) => ({ default: m.ProjectDashboard })))
const Team = lazy(() => import('./pages/Team'))
const CostLedger = lazy(() => import('./pages/CostLedger'))
const Docs = lazy(() => import('./pages/Docs'))
const Operate = lazy(() => import('./pages/Operate'))
const Configuration = lazy(() => import('./pages/Configuration'))
const Audit = lazy(() => import('./pages/Audit'))
const ServiceDesk = lazy(() => import('./pages/ServiceDesk'))
const DisplaySettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.DisplaySettingsPage })))
const ReportSettingsPage = lazy(() => import('./pages/Settings').then((m) => ({ default: m.ReportSettingsPage })))
const Alerts = lazy(() => import('./pages/Alerts'))
const SignIn = lazy(() => import('./pages/v3/SignIn'))
const ChooseTrack = lazy(() => import('./pages/v3/ChooseTrack'))
const TestExplorer = lazy(() => import('./pages/v3/TestExplorer'))
const Traces = lazy(() => import('./pages/v3/Traces'))
const Troubleshooter = lazy(() => import('./pages/v3/Troubleshooter'))
const Integrations = lazy(() => import('./pages/v3/Integrations'))
const PacketDetail = lazy(() => import('./pages/v3/PacketDetail'))
const BrdFlow = lazy(() => import('./pages/v3/BrdFlow'))
const ExternalLogs = lazy(() => import('./pages/v3/ExternalLogs'))
const DevWorkspace = lazy(() => import('./pages/v3/DevWorkspace'))
const PullRequest = lazy(() => import('./pages/v3/PullRequest'))
const ArchDeployment = lazy(() => import('./pages/v3/ArchDeployment'))
const ThreatModel = lazy(() => import('./pages/v3/ThreatModel'))
const SimulationLab = lazy(() => import('./pages/v3/SimulationLab'))
const DecisionRecords = lazy(() => import('./pages/v3/DecisionRecords'))
const ArchReview = lazy(() => import('./pages/v3/ArchReview'))
const TestCentre = lazy(() => import('./pages/v3/TestCentre'))
const PerformanceTests = lazy(() => import('./pages/v3/PerformanceTests'))
const SecurityTesting = lazy(() => import('./pages/v3/SecurityTesting'))
const EndToEnd = lazy(() => import('./pages/v3/EndToEnd'))
const Uat = lazy(() => import('./pages/v3/Uat'))
const Resilience = lazy(() => import('./pages/v3/Resilience'))
const Accessibility = lazy(() => import('./pages/v3/Accessibility'))
const NfrCatalogue = lazy(() => import('./pages/v3/NfrCatalogue'))
const ArchHub = lazy(() => import('./pages/v3/ArchHub'))
const ArchDrivers = lazy(() => import('./pages/v3/ArchDrivers'))
const AiArchitect = lazy(() => import('./pages/v3/AiArchitect'))
const ArchCanvas = lazy(() => import('./pages/v3/ArchCanvas'))
const ScreenStudio = lazy(() => import('./pages/v3/ScreenStudio'))
const ScreenHistory = lazy(() => import('./pages/v3/ScreenHistory'))
const PlanOptionsV3 = lazy(() => import('./pages/v3/PlanOptionsV3'))
const Lessons = lazy(() => import('./pages/v3/Lessons'))
// V3_IMPORTS
const Registers = lazy(() => import('./pages/Registers'))
const Rca = lazy(() => import('./pages/Rca'))
const Repositories = lazy(() => import('./pages/Repositories'))
const AgentConsole = lazy(() => import('./pages/AgentConsole'))
const Environments = lazy(() => import('./pages/Environments'))
const LiveBuild = lazy(() => import('./pages/LiveBuild'))
const Meetings = lazy(() => import('./pages/Meetings'))
const Objectives = lazy(() => import('./pages/Objectives'))
const GcomInbox = lazy(() => import('./pages/GcomInbox'))
const Ping = lazy(() => import('./pages/Ping'))
const Gdoc = lazy(() => import('./pages/Gdoc'))

function NoAccess() {
  const { user } = useStore()
  return (
    <div className="card empty">
      <h1 className="page-title">No access</h1>
      <p className="mt">The {user.role} role cannot see costs. <Link to="/">Back to Portfolio</Link></p>
    </div>
  )
}

function NotFound() {
  return (
    <div className="card empty">
      <h1 className="page-title">Page not found</h1>
      <p className="mt"><Link to="/">Back to Portfolio</Link></p>
    </div>
  )
}

const loading = <div className="empty" aria-busy="true">Loading</div>

export default function App() {
  const { signedIn, track } = useStore()
  const { pathname, search } = useLocation()
  const here = encodeURIComponent(pathname + search)
  if (pathname === '/signin') return <Suspense fallback={loading}><SignIn /></Suspense>
  if (!signedIn) return <Navigate to={`/signin?next=${here}`} replace />
  if (pathname === '/track') return <Suspense fallback={loading}><ChooseTrack /></Suspense>
  if (!track) return <Navigate to={`/track?next=${here}`} replace />
  return <ShellRoutes />
}

function ShellRoutes() {
  const { can } = useStore()
  return (
    <Shell>
      <Suspense fallback={loading}>
      <Routes>
        <Route path="/" element={<Portfolio />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/prove" element={<BusinessCase />} />
        <Route path="/prove/intake" element={<Intake />} />
        <Route path="/define" element={<Studio />} />
        <Route path="/define/screens" element={<ScreenStudio />} />
        <Route path="/invest" element={<PlanOptionsV3 />} />
        <Route path="/build" element={<BuildMonitor />} />
        <Route path="/verify" element={<Verification />} />
        <Route path="/release" element={<Release />} />
        <Route path="/operate" element={<Operate />} />
        <Route path="/programmes" element={<Programmes />} />
        <Route path="/programmes/:id" element={<ProjectDashboard />} />
        <Route path="/team" element={<Team />} />
        <Route path="/cost-ledger" element={can('seeCosts') ? <CostLedger /> : <NoAccess />} />
        <Route path="/docs" element={<Docs />} />
        <Route path="/configuration" element={<Configuration />} />
        <Route path="/audit" element={<Audit />} />
        <Route path="/service-desk" element={<ServiceDesk />} />
        <Route path="/settings" element={<DisplaySettingsPage />} />
        <Route path="/settings/reports" element={<ReportSettingsPage />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/registers" element={<Registers />} />
        <Route path="/registers/rca" element={<Rca />} />
        <Route path="/dev" element={<Repositories />} />
        <Route path="/dev/agents" element={<AgentConsole />} />
        <Route path="/dev/environments" element={<Environments />} />
        <Route path="/dev/live" element={<LiveBuild />} />
        <Route path="/gcom/meetings" element={<Meetings />} />
        <Route path="/gcom/objectives" element={<Objectives />} />
        <Route path="/gcom/inbox" element={<GcomInbox />} />
        <Route path="/gcom/ping" element={<Ping />} />
        <Route path="/gdoc" element={<Gdoc />} />
        <Route path="/gcom" element={<Meetings />} />
        <Route path="/dev/tests" element={<TestExplorer />} />
        <Route path="/dev/traces" element={<Traces />} />
        <Route path="/dev/troubleshoot" element={<Troubleshooter />} />
        <Route path="/dev/integrations" element={<Integrations />} />
        <Route path="/build/packet" element={<PacketDetail />} />
        <Route path="/define/brd" element={<BrdFlow />} />
        <Route path="/dev/external-logs" element={<ExternalLogs />} />
        <Route path="/dev/workspace" element={<DevWorkspace />} />
        <Route path="/dev/pr" element={<PullRequest />} />
        <Route path="/architecture/deployment" element={<ArchDeployment />} />
        <Route path="/architecture/threats" element={<ThreatModel />} />
        <Route path="/architecture/simulation" element={<SimulationLab />} />
        <Route path="/architecture/decisions" element={<DecisionRecords />} />
        <Route path="/architecture/review" element={<ArchReview />} />
        <Route path="/test" element={<TestCentre />} />
        <Route path="/test/performance" element={<PerformanceTests />} />
        <Route path="/test/security" element={<SecurityTesting />} />
        <Route path="/test/e2e" element={<EndToEnd />} />
        <Route path="/test/uat" element={<Uat />} />
        <Route path="/test/resilience" element={<Resilience />} />
        <Route path="/test/accessibility" element={<Accessibility />} />
        <Route path="/define/nfr" element={<NfrCatalogue />} />
        <Route path="/architecture" element={<ArchHub />} />
        <Route path="/architecture/drivers" element={<ArchDrivers />} />
        <Route path="/architecture/ai" element={<AiArchitect />} />
        <Route path="/architecture/canvas" element={<ArchCanvas />} />
        <Route path="/design/history" element={<ScreenHistory />} />
        <Route path="/registers/lessons" element={<Lessons />} />
        {/* V3_ROUTES */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </Shell>
  )
}
