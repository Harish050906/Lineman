import {
  checkSafetyGuard,
  evaluateSeverity,
  parseUtterance,
  SAFETY_NOTICE_MESSAGE,
  SEED_ASSETS,
  SEED_USERS,
  type Asset,
  type AuditLogEntry,
  type CheckIn,
  type CreateTicketInput,
  type GlossaryEntry,
  type KpiSummary,
  type SafetyEvent,
  type Ticket,
  type UpdateTicketInput,
  type User,
} from '@linekural/shared';
import {
  getDemoCheckIns,
  getDemoGlossary,
  getDemoSafetyEvents,
  getDemoTickets,
  saveDemoCheckIns,
  saveDemoGlossary,
  saveDemoSafetyEvents,
  saveDemoTickets,
  STORAGE_KEYS,
} from './storage';

const API_BASE = (() => {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  if (configured && configured.trim() !== '') {
    return configured.replace(/\/$/, '');
  }
  // In Vite dev, proxy handles /api -> localhost:4000; in static preview without server, health probe determines demo mode
  return '/api/v1';
})();

let inMemoryToken: string | null = null;
let serverReachable = true;
let demoModeListeners = new Set<(isDemo: boolean) => void>();

export function isDemoMode(): boolean {
  return !serverReachable;
}

export function onDemoModeChange(cb: (isDemo: boolean) => void): () => void {
  demoModeListeners.add(cb);
  return () => demoModeListeners.delete(cb);
}

function setServerReachable(val: boolean): void {
  if (serverReachable !== val) {
    serverReachable = val;
    demoModeListeners.forEach((cb) => cb(!val));
  }
}

export function getAuthToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  try {
    const stored = sessionStorage.getItem(STORAGE_KEYS.SESSION_TOKEN);
    if (stored) {
      inMemoryToken = stored;
      return stored;
    }
  } catch {
    // ignore
  }
  return null;
}

export function setSession(token: string | null, user: User | null): void {
  inMemoryToken = token;
  try {
    if (token && user) {
      sessionStorage.setItem(STORAGE_KEYS.SESSION_TOKEN, token);
      sessionStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(STORAGE_KEYS.SESSION_TOKEN);
      sessionStorage.removeItem(STORAGE_KEYS.SESSION_USER);
    }
  } catch {
    // ignore
  }
}

export function getStoredUser(): User | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION_USER);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function getEventsUrl(): string {
  const token = getAuthToken();
  return `${API_BASE}/events${token ? `?token=${encodeURIComponent(token)}` : ''}`;
}

export async function probeServerHealth(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      setServerReachable(false);
      return false;
    }
    const data = (await res.json()) as { status?: string };
    const ok = data.status === 'ok';
    setServerReachable(ok);
    return ok;
  } catch {
    setServerReachable(false);
    return false;
  }
}

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
    });
  } catch {
    setServerReachable(false);
    throw new ApiClientError(0, 'NETWORK_UNREACHABLE', 'API server unreachable');
  }

  // If Vite/static host returns HTML 404 for /api/v1, treat as demo mode
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    setServerReachable(false);
    throw new ApiClientError(res.status, 'NO_BACKEND', 'Backend API unavailable');
  }

  setServerReachable(true);
  const body = await res.json();
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      body?.error?.code || 'API_ERROR',
      body?.error?.message || 'Request failed'
    );
  }
  return body as T;
}

function generateClientUuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function resolveDemoAsset(location: string, raw: string): string | null {
  const q = `${location} ${raw}`.toLowerCase();
  for (const a of SEED_ASSETS) {
    if (q.includes(a.code.toLowerCase())) return a.code;
    if (a.keywords.some((kw) => q.includes(kw.toLowerCase()))) return a.code;
  }
  return null;
}

export const api = {
  async login(user_id: string, pin: string): Promise<{ token: string; user: User; demo: boolean }> {
    const healthy = await probeServerHealth();
    if (healthy) {
      try {
        const res = await apiFetch<{ token: string; user: User }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ user_id, pin }),
        });
        setSession(res.token, res.user);
        return { ...res, demo: false };
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          throw err;
        }
      }
    }

    // Demo fallback login
    const found = SEED_USERS.find(
      (u) => u.lineman_id.toUpperCase() === user_id.trim().toUpperCase() && u.pin === pin.trim()
    );
    if (!found) {
      throw new ApiClientError(401, 'INVALID_CREDENTIALS', 'Invalid ID or PIN. Try L-1042 / 1234 or D-201 / 1234.');
    }
    const profile: User = {
      id: found.id,
      name: found.name,
      lineman_id: found.lineman_id,
      role: found.role,
      section_office: found.section_office,
    };
    const token = `demo-token-${profile.lineman_id}`;
    setSession(token, profile);
    return { token, user: profile, demo: true };
  },

  async listTickets(params?: {
    status?: string;
    severity?: string;
    q?: string;
    sort?: string;
  }): Promise<Ticket[]> {
    if (!isDemoMode()) {
      try {
        const qs = new URLSearchParams();
        if (params?.status && params.status !== 'all') qs.set('status', params.status);
        if (params?.severity) qs.set('severity', params.severity);
        if (params?.q) qs.set('q', params.q);
        if (params?.sort) qs.set('sort', params.sort);
        qs.set('limit', '150');
        const res = await apiFetch<{ items: Ticket[] }>(`/tickets?${qs.toString()}`);
        return res.items;
      } catch (err) {
        if (err instanceof ApiClientError && err.status > 0 && err.status < 500 && err.status !== 404) throw err;
      }
    }

    let items = [...getDemoTickets()];
    if (params?.status && params.status !== 'all') {
      if (params.status === 'needs_review') items = items.filter((t) => t.status === 'needs_review' || t.needs_review);
      else if (params.status === 'offline_synced') items = items.filter((t) => t.status === 'offline_synced' || t.source === 'offline_synced');
      else items = items.filter((t) => t.status === params.status);
    }
    if (params?.q) {
      const q = params.q.toLowerCase();
      items = items.filter(
        (t) =>
          t.short_id.toLowerCase().includes(q) ||
          t.location.toLowerCase().includes(q) ||
          t.fault_type.toLowerCase().includes(q) ||
          t.raw_transcript.toLowerCase().includes(q) ||
          t.normalized_transcript.toLowerCase().includes(q)
      );
    }
    if (params?.sort === 'oldest') items.sort((a, b) => a.created_at.localeCompare(b.created_at));
    else if (params?.sort === 'severity') items.sort((a, b) => a.severity.localeCompare(b.severity));
    else items.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return items;
  },

  async createTicket(input: CreateTicketInput, actor: User): Promise<Ticket> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ ticket: Ticket }>('/tickets', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        return res.ticket;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 422) throw err;
        if (err instanceof ApiClientError && err.status > 0 && err.status !== 404) throw err;
      }
    }

    const safety = checkSafetyGuard(input.raw_transcript, input.confidence_score);
    if (safety.blocked) {
      await api.recordSafetyEvent(
        {
          raw_transcript: input.raw_transcript,
          matched_keyword: safety.matchedKeyword || 'ptw',
          match_type: safety.matchType || 'exact',
          confidence_score: input.confidence_score,
          gps_lat: input.gps_lat,
          gps_lng: input.gps_lng,
        },
        actor
      );
      throw new ApiClientError(422, 'SAFETY_BLOCK', SAFETY_NOTICE_MESSAGE);
    }

    const tickets = getDemoTickets();
    const parsed = parseUtterance(input.raw_transcript);
    const location = input.location && input.location !== 'Unmentioned' ? input.location : parsed.location;
    const equipment = input.equipment && input.equipment !== 'Unmentioned' ? input.equipment : parsed.equipment;
    const fault_type = input.fault_type && input.fault_type !== 'Unmentioned' ? input.fault_type : parsed.fault_type;
    const phase = input.phase || parsed.phase;
    const asset_id = input.asset_id ?? resolveDemoAsset(location, input.raw_transcript);

    const recentDup = asset_id
      ? tickets.find(
          (t) =>
            t.asset_id === asset_id &&
            t.status !== 'closed' &&
            Date.now() - new Date(t.created_at).getTime() <= 15 * 60_000
        )
      : undefined;

    const triage = evaluateSeverity({
      fault_type,
      equipment,
      location,
      raw_transcript: input.raw_transcript,
    });
    const needsReview = Boolean(input.needs_review) || input.confidence_score < 70 || Boolean(recentDup);
    const now = new Date();
    const shortId =
      input.short_id ||
      `LK-${String(now.getDate()).padStart(2, '0')}${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        tickets.length + 101
      ).padStart(4, '0')}`;

    const created: Ticket = {
      id: input.id || generateClientUuid(),
      short_id: shortId,
      location,
      asset_id,
      equipment,
      phase,
      fault_type,
      status: input.source === 'offline_synced' ? (needsReview ? 'needs_review' : 'offline_synced') : needsReview ? 'needs_review' : 'pending',
      confidence_score: Math.round(input.confidence_score),
      raw_transcript: input.raw_transcript,
      normalized_transcript: input.normalized_transcript || parsed.normalized_transcript,
      gps_lat: input.gps_lat ?? null,
      gps_lng: input.gps_lng ?? null,
      gps_label: input.gps_label || 'Unmentioned',
      severity: triage.severity,
      severity_reason: triage.reason,
      source: input.source,
      needs_review: needsReview,
      duplicate_of: recentDup?.short_id ?? null,
      eta_minutes: null,
      acknowledged_by: null,
      acknowledged_at: null,
      created_by: actor.lineman_id,
      created_at: input.created_at || now.toISOString(),
      closed_at: null,
    };

    saveDemoTickets([created, ...tickets]);
    return created;
  },

  async syncBatchTickets(items: CreateTicketInput[], actor: User): Promise<Ticket[]> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ synced: Ticket[] }>('/tickets/batch', {
          method: 'POST',
          body: JSON.stringify({ tickets: items }),
        });
        return res.synced;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 0) throw err;
      }
    }

    const synced: Ticket[] = [];
    for (const item of items) {
      const t = await api.createTicket({ ...item, source: 'offline_synced' }, actor);
      synced.push(t);
    }
    return synced;
  },

  async updateTicket(id: string, patch: UpdateTicketInput, actor: User): Promise<Ticket> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ ticket: Ticket }>(`/tickets/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        return res.ticket;
      } catch (err) {
        if (err instanceof ApiClientError && err.status > 0 && err.status !== 404) throw err;
      }
    }

    const tickets = getDemoTickets();
    const updatedList = tickets.map((t) => {
      if (t.id !== id && t.short_id !== id) return t;
      const nextLocation = patch.location ?? t.location;
      const nextEquipment = patch.equipment ?? t.equipment;
      const nextFault = patch.fault_type ?? t.fault_type;
      const nextPhase = patch.phase ?? t.phase;
      const triage = evaluateSeverity({
        fault_type: nextFault,
        equipment: nextEquipment,
        location: nextLocation,
        raw_transcript: t.raw_transcript,
      });
      return {
        ...t,
        location: nextLocation,
        equipment: nextEquipment,
        fault_type: nextFault,
        phase: nextPhase,
        needs_review: patch.needs_review ?? false,
        status: patch.status ?? (t.status === 'needs_review' ? 'pending' : t.status),
        severity: triage.severity,
        severity_reason: triage.reason,
      };
    });
    saveDemoTickets(updatedList);

    if (patch.glossary_correction) {
      const gls = getDemoGlossary();
      const entry: GlossaryEntry = {
        id: `gls-${Date.now()}`,
        raw_phrase: patch.glossary_correction.raw_phrase,
        normalized_phrase: patch.glossary_correction.normalized_phrase,
        region: patch.glossary_correction.region || 'Tamil Nadu',
        added_by: actor.lineman_id,
        status: 'pending',
        created_at: new Date().toISOString(),
      };
      saveDemoGlossary([entry, ...gls]);
    }

    return updatedList.find((t) => t.id === id || t.short_id === id)!;
  },

  async acknowledgeTicket(id: string, eta_minutes: number | undefined, actor: User): Promise<Ticket> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ ticket: Ticket }>(`/tickets/${id}/acknowledge`, {
          method: 'POST',
          body: JSON.stringify({ eta_minutes }),
        });
        return res.ticket;
      } catch (err) {
        if (err instanceof ApiClientError && err.status > 0 && err.status !== 404) throw err;
      }
    }

    const tickets = getDemoTickets();
    const updatedList = tickets.map((t) =>
      t.id === id || t.short_id === id
        ? {
            ...t,
            status: 'acknowledged' as const,
            eta_minutes: eta_minutes ?? t.eta_minutes ?? null,
            acknowledged_by: actor.lineman_id,
            acknowledged_at: new Date().toISOString(),
            needs_review: false,
          }
        : t
    );
    saveDemoTickets(updatedList);
    return updatedList.find((t) => t.id === id || t.short_id === id)!;
  },

  async closeTicket(idOrShort: string): Promise<Ticket> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ ticket: Ticket }>(`/tickets/${encodeURIComponent(idOrShort)}/close`, {
          method: 'POST',
        });
        return res.ticket;
      } catch (err) {
        if (err instanceof ApiClientError && err.status > 0 && err.status !== 404) throw err;
      }
    }

    const tickets = getDemoTickets();
    const match = tickets.find(
      (t) =>
        t.id === idOrShort ||
        t.short_id.toUpperCase() === idOrShort.toUpperCase() ||
        t.short_id.endsWith(`-${idOrShort}`)
    );
    if (!match) {
      throw new ApiClientError(404, 'NOT_FOUND', `Ticket ${idOrShort} not found`);
    }
    const updated = tickets.map((t) =>
      t.id === match.id ? { ...t, status: 'closed' as const, closed_at: new Date().toISOString(), needs_review: false } : t
    );
    saveDemoTickets(updated);
    return updated.find((t) => t.id === match.id)!;
  },

  async mergeDuplicate(id: string): Promise<Ticket> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ ticket: Ticket }>(`/tickets/${id}/merge`, { method: 'POST' });
        return res.ticket;
      } catch (err) {
        if (err instanceof ApiClientError && err.status > 0 && err.status !== 404) throw err;
      }
    }
    return api.closeTicket(id);
  },

  async getTicketAudit(id: string): Promise<{ ticket: Ticket; audit_entries: AuditLogEntry[] }> {
    if (!isDemoMode()) {
      try {
        return await apiFetch<{ ticket: Ticket; audit_entries: AuditLogEntry[] }>(`/tickets/${id}/audit`);
      } catch (err) {
        if (err instanceof ApiClientError && err.status > 0 && err.status !== 404) throw err;
      }
    }
    const ticket = getDemoTickets().find((t) => t.id === id || t.short_id === id)!;
    return {
      ticket,
      audit_entries: [
        {
          id: 1,
          entity: 'ticket',
          entity_id: ticket.id,
          action: 'create',
          actor: ticket.created_by,
          payload: JSON.stringify({ short_id: ticket.short_id, status: ticket.status }),
          prev_hash: 'GENESIS',
          hash: 'demo-sha256-chain',
          created_at: ticket.created_at,
        },
      ],
    };
  },

  async exportFsmapp(id: string): Promise<Record<string, unknown>> {
    if (!isDemoMode()) {
      try {
        return await apiFetch<Record<string, unknown>>(`/tickets/${id}/export`);
      } catch {
        // fallback below
      }
    }
    const t = getDemoTickets().find((x) => x.id === id || x.short_id === id)!;
    return {
      schema: 'Proposed FSMAPP schema v0.1 (simulated bridge — planned for production)',
      exported_at: new Date().toISOString(),
      ticket_ref: t.short_id,
      uuid: t.id,
      asset_code: t.asset_id ?? 'UNMAPPED',
      location_text: t.location,
      equipment_type: t.equipment,
      phase_affected: t.phase,
      fault_classification: t.fault_type,
      priority_code: t.severity,
      lifecycle_status: t.status,
      transcript_raw: t.raw_transcript,
      transcript_normalized: t.normalized_transcript,
    };
  },

  async getKpis(): Promise<KpiSummary> {
    if (!isDemoMode()) {
      try {
        return await apiFetch<KpiSummary>('/kpis');
      } catch {
        // fallback below
      }
    }
    const rows = getDemoTickets();
    return {
      total: rows.length,
      pending: rows.filter((r) => r.status === 'pending' || r.status === 'acknowledged').length,
      needs_review: rows.filter((r) => r.status === 'needs_review' || r.needs_review).length,
      offline_synced: rows.filter((r) => r.status === 'offline_synced' || r.source === 'offline_synced').length,
      closed: rows.filter((r) => r.status === 'closed').length,
      trend_7d: [6, 5, 4, 3, 2, 1, 0].map((i) => ({
        date: new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10),
        total: i === 0 ? rows.length : Math.max(2, (i * 3) % 7),
        p1: i === 0 ? rows.filter((r) => r.severity === 'P1').length : i % 3,
      })),
    };
  },

  async listSafetyEvents(): Promise<SafetyEvent[]> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ items: SafetyEvent[] }>('/safety-events');
        return res.items;
      } catch {
        // fallback
      }
    }
    return getDemoSafetyEvents();
  },

  async recordSafetyEvent(
    payload: {
      raw_transcript: string;
      matched_keyword: string;
      match_type: 'exact' | 'fuzzy';
      confidence_score: number;
      gps_lat?: number | null;
      gps_lng?: number | null;
    },
    actor: User
  ): Promise<SafetyEvent> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ safety_event: SafetyEvent }>('/safety-events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        return res.safety_event;
      } catch {
        // fallback
      }
    }
    const event: SafetyEvent = {
      id: `saf-${Date.now()}`,
      raw_transcript: payload.raw_transcript,
      matched_keyword: payload.matched_keyword,
      match_type: payload.match_type,
      confidence_score: payload.confidence_score,
      lineman_id: actor.lineman_id,
      section_office: actor.section_office,
      gps_lat: payload.gps_lat ?? null,
      gps_lng: payload.gps_lng ?? null,
      created_at: new Date().toISOString(),
    };
    const existing = getDemoSafetyEvents();
    saveDemoSafetyEvents([event, ...existing]);
    return event;
  },

  async getCrewStatus(): Promise<{ latestByCrew: CheckIn[]; alerts: CheckIn[] }> {
    if (!isDemoMode()) {
      try {
        return await apiFetch<{ latestByCrew: CheckIn[]; alerts: CheckIn[] }>('/crew-status');
      } catch {
        // fallback
      }
    }
    const rows = getDemoCheckIns();
    const latest = new Map<string, CheckIn>();
    for (const r of rows) {
      if (!latest.has(r.lineman_id)) latest.set(r.lineman_id, r);
    }
    return {
      latestByCrew: Array.from(latest.values()),
      alerts: rows.filter((r) => r.status === 'missed' || r.status === 'sos').slice(0, 20),
    };
  },

  async recordCheckIn(
    kind: 'ok' | 'missed' | 'sos',
    payload: { location: string; gps_lat?: number | null; gps_lng?: number | null; trigger_type?: 'periodic' | 'manual_sos' | 'fall_detected' | 'missed_timeout'; notes?: string },
    actor: User
  ): Promise<CheckIn> {
    if (!isDemoMode()) {
      try {
        const endpoint = kind === 'ok' ? '/checkins' : kind === 'missed' ? '/checkins/missed' : '/sos';
        const res = await apiFetch<{ checkin: CheckIn }>(endpoint, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        return res.checkin;
      } catch {
        // fallback
      }
    }

    const entry: CheckIn = {
      id: `chk-${Date.now()}`,
      lineman_id: actor.lineman_id,
      lineman_name: actor.name,
      section_office: actor.section_office,
      status: kind,
      trigger_type:
        payload.trigger_type ||
        (kind === 'ok' ? 'periodic' : kind === 'missed' ? 'missed_timeout' : 'manual_sos'),
      location: payload.location,
      gps_lat: payload.gps_lat ?? null,
      gps_lng: payload.gps_lng ?? null,
      notes: payload.notes ?? null,
      created_at: new Date().toISOString(),
    };
    saveDemoCheckIns([entry, ...getDemoCheckIns()]);
    return entry;
  },

  async listAssets(): Promise<Asset[]> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ items: Asset[] }>('/assets');
        return res.items;
      } catch {
        // fallback
      }
    }
    return SEED_ASSETS;
  },

  async listGlossary(): Promise<GlossaryEntry[]> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ items: GlossaryEntry[] }>('/glossary');
        return res.items;
      } catch {
        // fallback
      }
    }
    return getDemoGlossary();
  },

  async updateGlossaryStatus(id: string, status: 'approved' | 'rejected'): Promise<GlossaryEntry> {
    if (!isDemoMode()) {
      try {
        const res = await apiFetch<{ entry: GlossaryEntry }>(`/glossary/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
        return res.entry;
      } catch (err) {
        if (err instanceof ApiClientError && err.status > 0 && err.status !== 404) throw err;
      }
    }
    const list = getDemoGlossary().map((g) => (g.id === id ? { ...g, status } : g));
    saveDemoGlossary(list);
    return list.find((g) => g.id === id)!;
  },

  async verifyAuditChain(): Promise<{ valid: boolean; totalEntries: number; brokenAtId: number | null }> {
    if (!isDemoMode()) {
      try {
        return await apiFetch<{ valid: boolean; totalEntries: number; brokenAtId: number | null }>('/audit/verify');
      } catch {
        // fallback
      }
    }
    return { valid: true, totalEntries: getDemoTickets().length, brokenAtId: null };
  },
};
