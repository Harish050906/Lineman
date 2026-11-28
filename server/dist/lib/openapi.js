export const openApiSpec = {
    openapi: '3.0.3',
    info: {
        title: 'LineKural (லைன்குரல்) API',
        version: '1.0.0',
        description: 'REST & SSE API for TNPDCL voice-first fault reporting, safety guardrails, lone-worker check-ins, and Section Dispatch Console.',
    },
    servers: [{ url: '/api/v1', description: 'API v1' }],
    components: {
        securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
    },
    security: [{ bearerAuth: [] }],
    paths: {
        '/health': { get: { summary: 'Health check', security: [], responses: { '200': { description: 'OK' } } } },
        '/auth/login': {
            post: {
                summary: 'Login with Lineman/Dispatcher ID and PIN',
                security: [],
                responses: { '200': { description: 'JWT token and user profile' }, '401': { description: 'Invalid credentials' } },
            },
        },
        '/auth/me': { get: { summary: 'Current authenticated user', responses: { '200': { description: 'User profile' } } } },
        '/tickets': {
            get: { summary: 'List tickets with search, filter, sort, pagination', responses: { '200': { description: 'Paginated tickets' } } },
            post: { summary: 'Create fault ticket (with server-side safety guard & duplicate check)', responses: { '201': { description: 'Created' }, '422': { description: 'Safety guardrail blocked' } } },
        },
        '/tickets/batch': {
            post: { summary: 'Idempotent batch sync for offline queued tickets', responses: { '200': { description: 'Sync summary' } } },
        },
        '/tickets/{id}': {
            get: { summary: 'Get ticket details', responses: { '200': { description: 'Ticket' } } },
            patch: { summary: 'Edit/correct ticket slots (dispatcher/admin)', responses: { '200': { description: 'Updated ticket' } } },
        },
        '/tickets/{id}/acknowledge': {
            post: { summary: 'Acknowledge ticket with optional ETA minutes (dispatcher/admin)', responses: { '200': { description: 'Acknowledged' } } },
        },
        '/tickets/{id}/close': {
            post: { summary: 'Close ticket', responses: { '200': { description: 'Closed' } } },
        },
        '/tickets/{id}/merge': {
            post: { summary: 'Merge/close possible duplicate ticket', responses: { '200': { description: 'Merged' } } },
        },
        '/tickets/{id}/audit': {
            get: { summary: 'Get hash-chained audit history for ticket', responses: { '200': { description: 'Audit entries' } } },
        },
        '/tickets/{id}/export': {
            get: { summary: 'Export Proposed FSMAPP schema JSON', responses: { '200': { description: 'FSMAPP JSON' } } },
        },
        '/safety-events': {
            get: { summary: 'List safety guardrail events', responses: { '200': { description: 'Safety events' } } },
            post: { summary: 'Record a safety guardrail event', responses: { '201': { description: 'Recorded' } } },
        },
        '/checkins': { post: { summary: 'Record lone-worker periodic OK check-in', responses: { '201': { description: 'Recorded' } } } },
        '/checkins/missed': { post: { summary: 'Record missed check-in escalation', responses: { '201': { description: 'Recorded' } } } },
        '/sos': { post: { summary: 'Trigger manual SOS or fall alert', responses: { '201': { description: 'SOS recorded' } } } },
        '/crew-status': { get: { summary: 'Get latest status per crew member and active alerts', responses: { '200': { description: 'Crew status' } } } },
        '/assets': { get: { summary: 'List TNPDCL DTs and 11kV feeders', responses: { '200': { description: 'Asset list' } } } },
        '/assets/resolve': { get: { summary: 'Resolve nearest asset by lat/lng or location query', responses: { '200': { description: 'Matched asset' } } } },
        '/glossary': {
            get: { summary: 'List dialect glossary entries', responses: { '200': { description: 'Glossary entries' } } },
            post: { summary: 'Submit a dialect glossary correction', responses: { '201': { description: 'Created pending entry' } } },
        },
        '/glossary/{id}': {
            patch: { summary: 'Approve or reject glossary entry (dispatcher/admin)', responses: { '200': { description: 'Updated entry' } } },
        },
        '/kpis': { get: { summary: 'Get dispatch KPI summary and 7-day trend', responses: { '200': { description: 'KPIs' } } } },
        '/audit/verify': { get: { summary: 'Verify integrity of SHA-256 audit hash chain', responses: { '200': { description: 'Verification result' } } } },
        '/events': { get: { summary: 'Server-Sent Events stream for live console updates', responses: { '200': { description: 'SSE stream' } } } },
    },
};
