# LineKural Data & Privacy Policy (DPDP Act 2023 Alignment)

## 1. Purpose Limitation & Data Minimization
LineKural ("லைன்குரல்") processes field fault reports, safety guardrail events, and lone-worker check-in status solely for distribution network maintenance, crew safety monitoring, and TNPDCL section dispatch operations.

## 2. No Raw Audio Storage
- **Voice Processing**: Speech-to-text transcription occurs in-browser (Web Speech API in prototype; planned on-device ASR in production).
- **Audio Exclusion**: Raw voice recordings are **never** transmitted to, persisted in, or archived on the LineKural server or local database. Only text transcripts (`raw_transcript`, `normalized_transcript`) and structured fault slots are stored.

## 3. Notice & Consent
- Field crew members authenticate with their assigned Lineman ID and explicitly initiate voice capture (tap mic orb or Spacebar) or opt into Lone-Worker Safety Check-in.
- Crew location (`gps_lat`, `gps_lng`) is captured only during fault reporting, SOS, or safety check-in escalation, with graceful fallback to section locality coordinates if device permission is denied.

## 4. Retention & Integrity
- Fault tickets and safety events are retained per utility operational audit requirements.
- Administrative modifications and ticket transitions are recorded in an immutable SHA-256 hash-chained `audit_log` table to ensure non-repudiation.
- Dialect glossary corrections submitted by dispatchers enter a `pending` review queue before adoption.

## 5. Security Safeguards
- Role-based access control restricts ticket edits, closure, and glossary approval to authorized `dispatcher` and `admin` roles.
- Transport security, rate limiting, and JWT session expiration protect API endpoints.
