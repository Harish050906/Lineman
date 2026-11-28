# LineKural | லைன்குரல்

A voice-first distribution fault-reporting terminal and live Section Dispatch Console built for TNPDCL (Tamil Nadu Power Distribution Corporation) field crews.

## Monorepo Architecture

- `client/` — React + TypeScript + Vite + Tailwind CSS split-screen UI (Lineman Hands-Free Voice Terminal + Section Dispatch Console)
- `server/` — Node.js + Express + TypeScript + SQLite (`better-sqlite3`) REST & Server-Sent Events (SSE) API
- `shared/` — Shared TypeScript types, Zod schemas, deterministic Tanglish parser, PTW safety guardrail, severity triage engine, and seed/benchmark datasets

### Swappable Client Modules (`client/src/lib/`)
- `asr/index.ts` — Web Speech API (`SpeechRecognition`) adapter (`en-IN` / `ta-IN`)
- `tts/index.ts` — Web Speech API (`speechSynthesis`) adapter with Tamil-English acronym expansion (`LT` → `Low Tension`, `HT` → `High Tension`, `TC` → `T C`)
- `parser/index.ts` — Deterministic Tanglish normalization, slot extraction, and clarification prompts
- `storage/index.ts` — Offline ticket queue, geolocation with Tamil Nadu locality fallback, and demo-mode localStorage persistence
- `api.ts` — Typed REST + SSE client with automatic fallback to Demo Mode when no server is running

## Prototype vs. Production Architecture

| Capability | Prototype (This Repo) | Planned for Production |
| --- | --- | --- |
| Speech Recognition (ASR) | Browser Web Speech API (`en-IN` / `ta-IN`) | On-device quantized Whisper / IndicASR |
| Text-to-Speech (TTS) | Browser `speechSynthesis` | On-device IndicTTS |
| Edge Persistence | `localStorage` offline queue | On-device SQLite queue |
| Backend Database | `better-sqlite3` with SHA-256 audit chain | Managed PostgreSQL + immutable audit ledger |
| Utility Integration | Proposed FSMAPP schema JSON export | Authenticated FSMAPP REST/SOAP bridge |

## Environment Variables

Copy `.env.example` to `.env` in the root or `server/` directory:

```env
PORT=4000
JWT_SECRET=linekural-dev-secret-change-in-production
DB_PATH=./server/data/linekural.db
CLIENT_ORIGIN=http://localhost:5173
```

For the frontend (`client/.env`, optional):
```env
VITE_API_URL=http://localhost:4000/api/v1
```

## Setup & Running Locally

```bash
# 1. Install all workspace dependencies
npm install

# 2. Seed SQLite database (auto-runs on server boot as well)
npm run seed

# 3. Run client (5173) and server (4000) together
npm run dev
```

### Demo Credentials
- **Field Lineman:** `L-1042` / PIN `1234`
- **Section Dispatcher:** `D-201` / PIN `1234`

### API Documentation (OpenAPI / Swagger)
When the server is running, inspect interactive API docs at `http://localhost:4000/api/docs`.

### Running Tests & Production Build

```bash
# Run Supertest + Vitest integration tests (tickets, safety guard, duplicates, audit hash chain)
npm test

# Build shared, server, and client
npm run build

# Start production server (serves API + built client SPA)
npm start
```

### Running with Docker

A multi-stage `Dockerfile` and `docker-compose.yml` package the Express API, SQLite database volume, and built React SPA into a single container on port `4000`:

```bash
# Using Docker Compose (recommended — persists SQLite data in a named volume)
docker compose up --build -d

# Or build and run directly with Docker
docker build -t linekural:latest .
docker run -d --name linekural-app -p 4000:4000 -v linekural_data:/data linekural:latest
```

Then open `http://localhost:4000` (API docs at `http://localhost:4000/api/docs`).

## Deploying Server (Render / Railway)

1. Build command: `npm install && npm run build`
2. Start command: `npm start`
3. Set environment variables: `PORT`, `JWT_SECRET`, `DB_PATH` (mount a persistent disk e.g. `/data/linekural.db`), and `CLIENT_ORIGIN` pointing to your deployed frontend URL.
4. Set `VITE_API_URL=https://<your-server-domain>/api/v1` on the static frontend build.

## Privacy & Data Policy

See [DATA_POLICY.md](./DATA_POLICY.md). LineKural never transmits or stores raw voice audio; only text transcripts and structured fault records are stored.
