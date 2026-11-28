# LineKural (லைன்குரல்) — Complete Project Summary & Runbook

**LineKural** is a voice-first distribution fault-reporting terminal for **TNPDCL (Tamil Nadu Power Distribution Corporation Limited)** field crews paired with a real-time **Section Dispatch Console** for office engineers.

---

## 1. Repository & Monorepo Architecture

```text
Lineman/
├── shared/                     # Shared TypeScript types, Zod schemas & deterministic domain engines
│   └── src/
│       ├── schemas.ts          # Zod validation & TS types (Ticket, SafetyEvent, CheckIn, Asset, Glossary, Audit)
│       ├── safety.ts           # Pre-parse PTW / Line Clear / Isolation guardrail (exact + fuzzy <50% conf)
│       ├── triage.ts           # P1/P2/P3 severity triage, consumer impact estimates & outage clustering
│       ├── parser.ts           # Tanglish normalization, ASR repairs, 10-field extraction, voice intents
│       ├── seedData.ts         # 30 TNPDCL assets, 12 seeded tickets, 2 demo users, starter glossary
│       └── benchmarkData.ts    # 40 labeled Tanglish utterances for live evaluation
├── server/                     # Node.js + Express + TypeScript + SQLite REST & SSE backend
│   └── src/
│       ├── app.ts              # Express app (Helmet, CORS, Pino, rate limiter, Swagger UI, /api/v1)
│       ├── index.ts            # Server entry point (auto-runs migrations & seed on boot)
│       ├── db/                 # database.ts (SQLite WAL migrations), seed.ts, seedCli.ts
│       ├── controllers/        # authController.ts, ticketsController.ts, operationsController.ts
│       ├── services/           # ticketService.ts, safetyService.ts, checkinService.ts, assetService.ts, glossaryService.ts, auditService.ts
│       ├── middleware/         # auth.ts (JWT + RBAC), errorHandler.ts
│       ├── routes/             # apiRoutes.ts
│       ├── lib/                # env.ts, logger.ts, sse.ts, openapi.ts
│       └── tests/api.test.ts   # Vitest + Supertest integration suite (7 tests)
├── client/                     # React 18 + TypeScript + Vite + Tailwind CSS split-screen web app
│   ├── public/
│   │   ├── manifest.webmanifest
│   │   └── sw.js               # Offline shell service worker (caches static assets, bypasses /api/)
│   └── src/
│       ├── App.tsx             # Voice state machine, offline queue sync, SSE updates, keyboard shortcuts
│       ├── lib/
│       │   ├── asr/index.ts    # Swappable Web Speech API SpeechRecognition engine (en-IN / ta-IN)
│       │   ├── tts/index.ts    # Swappable Web Speech API speechSynthesis engine + acronym expansion
│       │   ├── parser/index.ts # Client parser wrapper, read-back & slot clarification prompt builders
│       │   ├── storage/index.ts# Offline ticket queue, geolocation + TN locality fallback, Demo localStorage
│       │   └── api.ts          # Typed REST client with automatic Demo Mode fallback
│       ├── hooks/useEventSource.ts
│       └── components/
│           ├── LoginScreen.tsx         # Lineman/Dispatcher ID + PIN login with 1-click demo accounts
│           ├── HeaderBar.tsx           # TNPDCL header, Online/Offline toggle, queue counter, Demo badge
│           ├── LinemanTerminal.tsx     # Left 38% dark-slate hands-free voice terminal + 5 test scenarios
│           ├── DispatchConsole.tsx     # Right 62% warm off-white console (KPIs, table, map, safety, eval)
│           ├── AuditDiffDrawer.tsx     # Transcript diff, 10-field view, edit/glossary form, FSMAPP export
│           ├── TamilNaduMap.tsx        # Zero-tile offline SVG map of Tamil Nadu with severity pins
│           ├── EvaluationTab.tsx       # Live 40-utterance benchmark runner & confusion matrix
│           ├── SafetyModal.tsx         # Hard PTW/Line Clear block modal
│           ├── ShiftHandoverModal.tsx  # Print-friendly serif Shift Handover Register
│           └── ShortcutsDialog.tsx     # Keyboard shortcuts reference
├── DATA_POLICY.md              # DPDP Act 2023 alignment (no raw audio stored)
├── .env.example                # Reference environment variables
└── package.json                # Root workspace scripts (dev, build, start, seed, test)
```

---

## 2. Implemented Features

### A. Lineman Hands-Free Voice Terminal (Left Pane — Dark Slate `#0F172A`)
- **State-Reactive Mic Orb (~196px):** Visual states for `IDLE`, `LISTENING` (pulsing blue ring), `PROCESSING` (rotating arc), `SPEAKING` (concentric ripple), and `SAFETY_BLOCK` (red). Supports tap or `Spacebar` to drive the continuous loop:
  `IDLE -> LISTENING -> PROCESSING -> SPEAKING -> (350ms) -> LISTENING`.
- **Mic-TTS Coordination & Silence Timeout:** Recognition pauses automatically before TTS speaks and resumes 350ms after; 10 seconds of silence returns to `IDLE`.
- **Status Strip:** Toggleable `Earpiece` status, `en-IN` / `ta-IN` ASR language switch, 3-bar ambient noise meter, battery/signal indicator, Online/Offline status, and `"Simulated"` tooltip tags for production swaps.
- **Live Transcript & Normalization Card:** Displays raw Tanglish speech alongside the normalized output with changed words highlighted, plus a confidence bar with a `70%` threshold marker.
- **Live 10-Field Extraction Card:** Displays `ticket_id`, `location`, `equipment`, `phase`, `fault_type`, `status`, `confidence_score`, `raw_transcript`, `gps`, and `timestamp` (missing values explicitly show `"Unmentioned"`, never guessed), with a `"View JSON"` toggle.
- **Voice & Quick Controls:** 56px touch buttons for `Confirm (Sari)`, `Cancel (Vendaam)`, and `Repeat`, plus `"Type instead of speaking"` fallback text input.
- **Voice Commands Supported:**
  - `"Confirm"` / `"Sari"` — logs the active draft ticket
  - `"Illa, B-phase"` (or `R`/`Y`) — updates only the phase and re-prompts `"Ippo confirm-aa?"`
  - `"Cancel"` / `"Vendaam"` — discards the draft
  - `"Repeat"` — repeats the Tamil-English read-back
  - `"Ticket 104 repair completed"` — closes matching ticket
  - `"Pending count"` / `"Status sollunga"` / `"Open tickets"` — speaks active open and `P1` ticket counts aloud
  - `"Okay"` / `"Sari"` — confirms lone-worker safety check-in

### B. Safety Guardrails, Noise Handling & Offline Resilience
1. **PTW / Isolation Safety Guardrail (Client + Server):**
   - Runs **before** any slot parsing. Blocks PTW, Permit to Work, Line Clear (`LC`), isolation, earthing (`earth pannunga`), shutdown (`line off pannunga`), and phonetic misspellings (`line clier`, `erting`, `shatdown`, `parmit`).
   - **Fail-safe fuzzy matching:** If ASR confidence is `< 50%` and any token/bigram is within Levenshtein distance `<= 2` of a safety keyword, treats it as a safety block.
   - Displays red modal, speaks the safety notice, aborts logging, and records a `SafetyEvent` in SQLite (`422 SAFETY_BLOCK` on the API).
2. **Noise Handling (Attempt 1/2 & 2/2):**
   - Confidence `< 70%` on Attempt 1/2 prompts `"Konjam quiet-aana idathula poi marubadiyum sollunga (Attempt 1/2)"`.
   - On Attempt 2/2, saves the ticket flagged `Needs review` with a red row indicator.
3. **Slot Clarification:**
   - Location without fault locks the location and asks `"Enna fault - fuse, TC, illa line problem-aa?"`.
   - Fault without location locks the fault and asks `"Entha idathula fault - street illa feeder name sollunga?"`.
4. **Offline Queue & Auto-Sync:**
   - Captures browser GPS (falling back to Tamil Nadu section coordinates if denied), queues tickets locally in `localStorage` (`Queued` status + header queue counter), and syncs idempotently by client UUID via `POST /api/v1/tickets/batch` with exponential backoff on reconnect, tagging records `"Offline synced"`.
5. **15-Minute Asset Deduplication:**
   - Snaps locations/coordinates to 30 seeded TNPDCL assets (DTs and 11kV Feeders) and flags matching open tickets within 15 minutes with `"Possible dup"` and a one-click merge action.

### C. Lone-Worker Welfare, PPE Reminder & Severity Triage
- **Lone-Worker Safety Check-in:** Toggleable periodic check-in (`10` / `20` / `30` min) speaking `"Ellam okay-aa?"` with a 60-second countdown; timeout escalates a red `"Missed check-in"` alert to the dispatch console. Includes `"Manual SOS"` and `"Simulate fall"` test triggers.
- **Read-Only PPE Check:** `"PPE check"` button opens a 3-item safety reminder checklist (`Insulated gloves`, `Non-contact voltage tester`, `Safety helmet`) and speaks a reminder (never authorizes PTW/switching).
- **Severity Triage (`P1` / `P2` / `P3`):** Scores tickets by fault type, equipment, and sensitive locations (`school`, `hospital`, `main road`, `market`, `junction`), providing a one-line reason. Reporting a `P1` fault speaks `"Line live-nu consider pannunga. Control room-la confirm pannunga."`

### D. Section Dispatch Console (Right Pane — Warm Off-White `#F7F5F0`)
- **5 KPI Cards with Sparklines:** `Total`, `Pending`, `Needs review`, `Offline synced`, `Closed` (tabular numbers + Recharts sparklines).
- **Fault Queue & Outage Clustering:** Search, status filter pills, sort options, JSON export, `"Outage cluster detected"` alert when `>= 2` open faults hit the same asset/location, and per-row estimated consumer impact (`~420` Feeder, `~85` DT, `~18` LT).
- **Table & Offline SVG Map Toggle:** Dense table with row actions (`Ack` with ETA + Tamil-English spoken reply on the terminal, `Close`, `Merge`, `Audit`, `Export Proposed FSMAPP JSON`) plus an offline-friendly SVG vector map of Tamil Nadu (`TamilNaduMap.tsx`).
- **Audit Diff Drawer & Dynamic Dialect Glossary:** Word-level raw vs normalized diff, 10-field inspection, dispatcher slot correction form, pending/approved Dialect Glossary workflow (approved terms apply on both client and server parsing), Proposed FSMAPP JSON preview/download, and SHA-256 hash-chained `audit_log` integrity status.
- **Safety & Crew Tab:** Displays all PTW safety block events and live lone-worker crew status (`OK` / `Check-in due` / `Missed check-in` / `SOS ALERT`).
- **Evaluation Tab:** Runs a live benchmark across 40 labeled Tanglish utterances reporting field-level accuracy, safety-block recall, false-block rate, average time-to-report, and a confusion table.
- **Print-Friendly Shift Handover Report:** Formal serif register summarizing open faults, `P1` hazards, safety blocks, and missed check-ins (`window.print()`).

### E. Zero-Mic Evaluator Test Harness
Collapsible panel under the terminal with 5 one-click scenarios:
1. Normal fault (`"Anna Nagar 3rd Street 11kV feeder R-phase fuse pochu"`)
2. Noisy retry (`<70%` confidence Attempt 1/2 -> Attempt 2/2 `Needs review`)
3. Missing fault (`"Anna Nagar 3rd Street"` -> slot clarification prompt)
4. PTW safety guardrail (`"Line clear kudunga, earthing pannunga"` -> hard block)
5. Offline auto-sync (toggles offline, queues ticket, reconnects & syncs as `Offline synced`)

---

## 3. Backend API, Security & Privacy

- **REST + SSE Endpoints (`/api/v1`):** Auth (`/auth/login`, `/auth/me`), Tickets (`/tickets`, `/tickets/batch`, `/:id`, `/:id/acknowledge`, `/:id/close`, `/:id/merge`, `/:id/audit`, `/:id/export`), Safety (`/safety-events`), Check-ins & SOS (`/checkins`, `/checkins/missed`, `/sos`, `/crew-status`), Assets (`/assets`, `/assets/resolve`), Glossary (`/glossary`, `/glossary/:id`), KPIs (`/kpis`), Audit Verification (`/audit/verify`), SSE stream (`/events`), and Health (`/health`).
- **OpenAPI / Swagger Docs:** Served at `/api/docs`.
- **RBAC & Tamper-Evident Audit Chain:** JWT auth restricts acknowledge/edit/merge/glossary approval to `dispatcher`/`admin`; `audit_log` chains every record with `SHA-256(prev_hash + payload)`.
- **Demo Mode Fallback:** If `VITE_API_URL` is unset or the backend is unreachable, the frontend switches seamlessly to `localStorage` Demo Mode with a `"Demo mode (no server)"` header pill.
- **DPDP Act 2023 Alignment:** Documented in `DATA_POLICY.md`; raw audio is never transmitted or stored.

---

## 4. How to Run the Project

### Prerequisites
- Node.js `v20+` (verified on `v26.4.0` / `npm 11.17.0`)

### 1. Install Dependencies
```bash
npm install
```
*(If a custom npm mirror blocks downloads, run `npm install --registry=https://registry.npmjs.org`.)*

### 2. Environment Configuration
Default reference config is in `.env.example`:
```env
PORT=4000
JWT_SECRET=linekural-dev-secret-change-in-production
DB_PATH=./server/data/linekural.db
CLIENT_ORIGIN=http://localhost:5173
```
*(In this workspace, `server/.env` and `client/.env` are configured to use port `4050` for the API and `5175` for Vite because ports `4000` and `5173`/`5174` were already in use on this machine.)*

### 3. Seed Database (Optional — also auto-seeds on server start)
```bash
npm run seed
```

### 4. Start Development Servers (Client + Server Together)
```bash
npm run dev
```
- **Web App:** `http://localhost:5175/` (or `http://localhost:5173/` with default `.env`)
- **Backend API:** `http://localhost:4050` (or `http://localhost:4000`)
- **Swagger API Docs:** `http://localhost:4050/api/docs`

### 5. Build, Test & Production Start
```bash
# Build shared, server, and client
npm run build

# Run Vitest + Supertest integration suite (7 tests)
npm test

# Start compiled production server
npm start
```

### Demo Accounts (PIN: `1234`)
- **Field Lineman:** `L-1042` / `1234`
- **Section Dispatcher:** `D-201` / `1234`
