# GACT 2.0 frontend

React prototype of the GACT 2.0 PRD (V3.0 Alpha, 17 Dec 2026) with GX1X screens. All data is synthetic.

```
npm install
npm run dev
```

## Stack

Vite, React 18, TypeScript, React Router, MapLibre GL with OpenStreetMap tiles. Plain CSS with theme variables (`src/styles.css`). State is in memory (`src/state/store.tsx`); display and report settings are saved in localStorage.

## Screens and routes

60 screens, S01 to S60 in menu order (PRD V3.0). The registry is `src/data/screens.ts`; the menu, screen codes, references, footer and AI actions all come from it.

| Screen | Menu group | Route |
| --- | --- | --- |
| S01 Sign in | Start | `/signin` |
| S02 Choose track | Start | `/track` |
| S03 Portfolio | Home | `/` |
| S04 Approval inbox | Home | `/inbox` |
| S05 Intake, G0 | Prove and define | `/prove/intake` |
| S06 Business case and evidence | Prove and define | `/prove` |
| S07 BRD and PRD studio | Prove and define | `/define` |
| S08 NFR catalogue and intake | Prove and define | `/define/nfr` |
| S09 Architecture hub and mode | Architecture | `/architecture` |
| S10 Architecture drivers and quality scenarios | Architecture | `/architecture/drivers` |
| S11 AI architect, options | Architecture | `/architecture/ai` |
| S12 Architecture canvas, manual | Architecture | `/architecture/canvas` |
| S13 Deployment, data and interfaces | Architecture | `/architecture/deployment` |
| S14 Threat model | Architecture | `/architecture/threats` |
| S15 Simulation lab | Architecture | `/architecture/simulation` |
| S16 Decision records | Architecture | `/architecture/decisions` |
| S17 Architecture review and approval | Architecture | `/architecture/review` |
| S18 Screen designer | Design and invest | `/define/screens` |
| S19 Screen history and compare | Design and invest | `/design/history` |
| S20 Plan options | Design and invest | `/invest` |
| S21 Build monitor | Build | `/build` |
| S22 Live build | Build | `/dev/live` |
| S23 Task packet detail | Build | `/build/packet` |
| S24 External logs and alerts | Develop | `/dev/external-logs` |
| S25 Developer workspace | Develop | `/dev/workspace` |
| S26 Pull request review | Develop | `/dev/pr` |
| S27 Test explorer and coverage | Develop | `/dev/tests` |
| S28 Logs, traces and errors | Develop | `/dev/traces` |
| S29 Troubleshooter | Develop | `/dev/troubleshoot` |
| S30 Integrations and API console | Develop | `/dev/integrations` |
| S31 Repositories and pipelines | Develop | `/dev` |
| S32 Agent console | Develop | `/dev/agents` |
| S33 System test centre | Verify and test | `/test` |
| S34 Performance and load tests | Verify and test | `/test/performance` |
| S35 Security testing | Verify and test | `/test/security` |
| S36 End-to-end and regression | Verify and test | `/test/e2e` |
| S37 UAT and acceptance | Verify and test | `/test/uat` |
| S38 Resilience and DR tests | Verify and test | `/test/resilience` |
| S39 Accessibility and compatibility | Verify and test | `/test/accessibility` |
| S40 Verification and network | Verify and test | `/verify` |
| S41 Release record and status | Verify and test | `/release` |
| S42 Environments and deployments | Verify and test | `/dev/environments` |
| S43 Operate and value | Run and value | `/operate` |
| S44 Docs and videos | Run and value | `/docs` |
| S45 Project dashboard | Programmes | `/programmes` |
| S46 Team workspace | Programmes | `/team` |
| S47 Cost ledger and ratings | Programmes | `/cost-ledger` |
| S48 Meetings, GCOM | GCOM | `/gcom/meetings` |
| S49 GCOM Inbox | GCOM | `/gcom/inbox` |
| S50 GCOM Ping | GCOM | `/gcom/ping` |
| S51 GCOM objectives and alignment | GCOM | `/gcom/objectives` |
| S52 Documents and artifacts, GDOC | GDOC | `/gdoc` |
| S53 Registers | Control | `/registers` |
| S54 RCA record | Control | `/registers/rca` |
| S55 Solutions and lessons learnt | Control | `/registers/lessons` |
| S56 Service desk, per build | Control | `/service-desk` |
| S57 Versions and configuration | Control | `/configuration` |
| S58 Audit trail and usage | Control | `/audit` |
| S59 Display settings | Settings | `/settings` |
| S60 Report frequency settings | Settings | `/settings/reports` |
| Alerts (from the bell) | | `/alerts` |

## GX1X shell V3

- Top bar 72 px: menu toggle, GACT, screen code and title, search (Ctrl K), alerts, Present, one Display button (theme incl. dark, text size 80 to 140 per cent, brightness, contrast, density), Guide, logo rightmost.
- Left menu: 72 px icon rail that expands to 292 px with nested groups, counts and screen codes; Keep menu open pins it. The Express track shows only Home, the eight Express path screens, Communicate and Settings.
- Information rail on the right (56 px, opens at 340 px): screen references, what you can do here, AI chat.
- Floating Ask GACT AI (text or voice where the browser supports it), floating Actions (repeats the action bar), and Assist: Voice briefing (browser speech, captions, speed, Stop), GCOM point and take, Learn, Focus mode.
- Every titled panel has Minimise, Maximise (Esc to restore) and Hide with a Restore chip, saved per person and screen. Charts show tooltips with an AI insight; marked key figures open Why on right-click.
- Sign in (S01) and Choose track (S02) come first. Prototype: Google route or any ID with an 8+ character password, then any 6-digit code.

## PRD rules the prototype enforces

- Approvals need a second factor (any 6 digits in the prototype); rejection needs a reason and names the return gate.
- Only the CEO role can approve. Switch roles from the user box, bottom left. External developers and client viewers cannot see costs.
- Submit for G1 stays disabled until outside evidence is attached; unsourced research figures show as Assumption.
- The intake form is refused with the missing field named.
- The BRD cannot pass the challenger stage while issues are open, empty BX1 sections block submission, and approval freezes the baseline.
- Go on a plan option sets the baseline and caps from that option.
- Packets without a test cannot start; the merge bot refuses failed tests.
- Active tests against VPS1 are refused; reused version numbers are refused; an LLM rating of a person is refused.
- Every AI output is violet and changes nothing until a person confirms. The AI rail shows the three calls to action from PRD table 2.2 for each screen, plus an Ask AI box.
- Gate, plan, release, BRD and RCA decisions write to the decision register (S21) automatically.
- An RCA closes only when every action has proof, confirmed by a key holder.
- Meetings cannot start without an agenda; approved minutes create one task per action pointer.
- Email action pointers and Ping instructions become board tasks only after a person confirms; no email leaves without a person pressing Send.
- Legal hold on a Ping room blocks deleting messages. Filing a new GDOC version marks the earlier one superseded.
- A mirror older than 30 minutes shows out of sync; a hard step failing two retries pages a person; Stop on the live build halts the packet.
- Automatic reports refuse recipients outside greendigitall.com.
- Actions are written to the hash-chained audit trail (S17). Task board moves sync between open browser tabs.
- Layouts follow table 2.1: tables become cards and bottom tabs appear below 768 px, a drawer menu below 1024 px, and the AI rail from 1440 px (a sheet below that).

## Not included

There is no backend, authentication, real AI engine, GitLab or Cloudflare integration, and no automated tests. Hourly rates and the voice-over option are still open items in the PRD.
