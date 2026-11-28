import {
  SEED_ASSETS,
  SEED_GLOSSARY,
  SEED_TICKETS,
  TN_FALLBACK_LOCALITIES,
  type Asset,
  type CheckIn,
  type CreateTicketInput,
  type GlossaryEntry,
  type SafetyEvent,
  type Ticket,
} from '@linekural/shared';

const KEYS = {
  TICKETS: 'linekural_demo_tickets_v1',
  OFFLINE_QUEUE: 'linekural_offline_queue_v1',
  SAFETY_EVENTS: 'linekural_demo_safety_v1',
  CHECKINS: 'linekural_demo_checkins_v1',
  GLOSSARY: 'linekural_demo_glossary_v1',
  SESSION_USER: 'linekural_session_user_v1',
  SESSION_TOKEN: 'linekural_session_token_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function getDemoTickets(): Ticket[] {
  const existing = readJson<Ticket[] | null>(KEYS.TICKETS, null);
  if (!existing) {
    writeJson(KEYS.TICKETS, SEED_TICKETS);
    return SEED_TICKETS;
  }
  return existing;
}

export function saveDemoTickets(tickets: Ticket[]): void {
  writeJson(KEYS.TICKETS, tickets);
}

export function getOfflineQueue(): CreateTicketInput[] {
  return readJson<CreateTicketInput[]>(KEYS.OFFLINE_QUEUE, []);
}

export function enqueueOfflineTicket(ticket: CreateTicketInput): CreateTicketInput[] {
  const queue = getOfflineQueue();
  const next = [...queue.filter((q) => q.id !== ticket.id), ticket];
  writeJson(KEYS.OFFLINE_QUEUE, next);
  return next;
}

export function clearOfflineQueueIds(ids: string[]): CreateTicketInput[] {
  const idSet = new Set(ids);
  const remaining = getOfflineQueue().filter((item) => !item.id || !idSet.has(item.id));
  writeJson(KEYS.OFFLINE_QUEUE, remaining);
  return remaining;
}

export function getDemoSafetyEvents(): SafetyEvent[] {
  return readJson<SafetyEvent[]>(KEYS.SAFETY_EVENTS, []);
}

export function saveDemoSafetyEvents(events: SafetyEvent[]): void {
  writeJson(KEYS.SAFETY_EVENTS, events);
}

export function getDemoCheckIns(): CheckIn[] {
  const existing = readJson<CheckIn[] | null>(KEYS.CHECKINS, null);
  if (!existing) {
    const initial: CheckIn[] = [
      {
        id: 'chk-demo-01',
        lineman_id: 'L-1042',
        lineman_name: 'Karthikeyan M.',
        section_office: 'Anna Nagar West Section (CHN-04)',
        status: 'ok',
        trigger_type: 'periodic',
        location: 'Anna Nagar 3rd Street',
        gps_lat: 13.085,
        gps_lng: 80.2101,
        notes: 'Shift start check-in',
        created_at: new Date().toISOString(),
      },
    ];
    writeJson(KEYS.CHECKINS, initial);
    return initial;
  }
  return existing;
}

export function saveDemoCheckIns(checkins: CheckIn[]): void {
  writeJson(KEYS.CHECKINS, checkins);
}

export function getDemoGlossary(): GlossaryEntry[] {
  const existing = readJson<GlossaryEntry[] | null>(KEYS.GLOSSARY, null);
  if (!existing) {
    writeJson(KEYS.GLOSSARY, SEED_GLOSSARY);
    return SEED_GLOSSARY;
  }
  return existing;
}

export function saveDemoGlossary(entries: GlossaryEntry[]): void {
  writeJson(KEYS.GLOSSARY, entries);
}

export function getDemoAssets(): Asset[] {
  return SEED_ASSETS;
}

export async function getCurrentGpsOrFallback(preferredHint?: string): Promise<{
  lat: number;
  lng: number;
  label: string;
  isFallback: boolean;
}> {
  if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 2500,
          maximumAge: 60_000,
        });
      });
      return {
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4)),
        label: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        isFallback: false,
      };
    } catch {
      // Fall back to TN locality list
    }
  }

  const hintLower = (preferredHint || '').toLowerCase();
  const matched =
    TN_FALLBACK_LOCALITIES.find((l) => hintLower && l.name.toLowerCase().includes(hintLower.split(' ')[0])) ||
    TN_FALLBACK_LOCALITIES[0];

  return {
    lat: matched.lat,
    lng: matched.lng,
    label: `${matched.lat.toFixed(4)}, ${matched.lng.toFixed(4)} (${matched.name.split(',')[0]})`,
    isFallback: true,
  };
}

export { KEYS as STORAGE_KEYS };
