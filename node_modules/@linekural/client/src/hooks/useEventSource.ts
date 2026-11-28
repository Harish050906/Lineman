import { useEffect } from 'react';
import { getEventsUrl, isDemoMode } from '../lib/api';

export interface SseHandlers {
  onTicketEvent?: () => void;
  onSafetyEvent?: () => void;
  onCheckInEvent?: () => void;
}

export function useEventSource(enabled: boolean, handlers: SseHandlers): void {
  useEffect(() => {
    if (!enabled || isDemoMode()) return;

    const url = getEventsUrl();
    const es = new EventSource(url);

    const handleTicket = () => handlers.onTicketEvent?.();
    const handleSafety = () => handlers.onSafetyEvent?.();
    const handleCheckin = () => handlers.onCheckInEvent?.();

    es.addEventListener('ticket.created', handleTicket);
    es.addEventListener('ticket.updated', handleTicket);
    es.addEventListener('safety.event', handleSafety);
    es.addEventListener('checkin.missed', handleCheckin);
    es.addEventListener('checkin.updated', handleCheckin);

    return () => {
      es.removeEventListener('ticket.created', handleTicket);
      es.removeEventListener('ticket.updated', handleTicket);
      es.removeEventListener('safety.event', handleSafety);
      es.removeEventListener('checkin.missed', handleCheckin);
      es.removeEventListener('checkin.updated', handleCheckin);
      es.close();
    };
  }, [enabled, handlers.onTicketEvent, handlers.onSafetyEvent, handlers.onCheckInEvent]);
}
