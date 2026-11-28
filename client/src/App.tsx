import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Mic, LayoutDashboard } from 'lucide-react';
import {
  checkSafetyGuard,
  detectVoiceCommand,
  evaluateSeverity,
  parseUtterance,
  SAFETY_NOTICE_MESSAGE,
  type CheckIn,
  type CreateTicketInput,
  type GlossaryEntry,
  type KpiSummary,
  type SafetyEvent,
  type Ticket,
  type User,
} from '@linekural/shared';
import { createWebSpeechAsr, type AsrLang } from '@/lib/asr';
import { createWebSpeechTts } from '@/lib/tts';
import { buildReadbackPrompt, buildSlotClarificationPrompt } from '@/lib/parser';
import {
  clearOfflineQueueIds,
  enqueueOfflineTicket,
  getCurrentGpsOrFallback,
  getOfflineQueue,
} from '@/lib/storage';
import {
  api,
  ApiClientError,
  getAuthToken,
  getStoredUser,
  isDemoMode,
  onDemoModeChange,
  probeServerHealth,
  setSession,
} from '@/lib/api';
import { useEventSource } from '@/hooks/useEventSource';
import { HeaderBar } from '@/components/HeaderBar';
import { LoginScreen } from '@/components/LoginScreen';
import { LinemanTerminal, type DraftTicketView, type OrbState } from '@/components/LinemanTerminal';
import { DispatchConsole } from '@/components/DispatchConsole';
import { AuditDiffDrawer } from '@/components/AuditDiffDrawer';
import { SafetyModal } from '@/components/SafetyModal';
import { ShiftHandoverModal } from '@/components/ShiftHandoverModal';
import { ShortcutsDialog } from '@/components/ShortcutsDialog';
import { ToastContainer, type ToastItem } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';

const EMPTY_DRAFT: DraftTicketView = {
  ticket_id: 'Unmentioned',
  location: 'Unmentioned',
  equipment: 'Unmentioned',
  phase: 'Unmentioned',
  fault_type: 'Unmentioned',
  status: 'Draft',
  confidence_score: null,
  raw_transcript: '',
  normalized_transcript: '',
  diffTokens: [],
  gps: 'Unmentioned',
  timestamp: 'Unmentioned',
};

function createUuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const token = getAuthToken();
    const stored = getStoredUser();
    return token && stored ? stored : null;
  });
  const [demoMode, setDemoMode] = useState<boolean>(() => isDemoMode());

  // Network & mobile view
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [mobilePane, setMobilePane] = useState<'terminal' | 'dispatch'>('terminal');
  const [shift, setShift] = useState('Morning (06:00–14:00)');

  // Terminal state
  const [orbState, setOrbState] = useState<OrbState>('IDLE');
  const [lang, setLang] = useState<AsrLang>('en-IN');
  const [earpieceConnected, setEarpieceConnected] = useState(true);
  const [noiseLevel, setNoiseLevel] = useState<1 | 2 | 3>(1);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [draft, setDraft] = useState<DraftTicketView>(EMPTY_DRAFT);
  const [draftCoords, setDraftCoords] = useState<{ lat: number | null; lng: number | null }>({
    lat: null,
    lng: null,
  });
  const [asrPrompt, setAsrPrompt] = useState('');
  const [dispatcherReply, setDispatcherReply] = useState<{
    shortId: string;
    etaMinutes?: number | null;
    message: string;
  } | null>(null);

  // Safety modal
  const [safetyModal, setSafetyModal] = useState<{
    open: boolean;
    rawTranscript: string;
    matchedKeyword: string;
    matchType: 'exact' | 'fuzzy';
  }>({ open: false, rawTranscript: '', matchedKeyword: '', matchType: 'exact' });

  // Check-in state
  const [checkInEnabled, setCheckInEnabled] = useState(true);
  const [checkInIntervalMin, setCheckInIntervalMin] = useState<10 | 20 | 30>(20);
  const [checkInCountdown, setCheckInCountdown] = useState<number | null>(null);

  // Dispatch Console state
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [kpis, setKpis] = useState<KpiSummary | null>(null);
  const [safetyEvents, setSafetyEvents] = useState<SafetyEvent[]>([]);
  const [crewStatus, setCrewStatus] = useState<{ latestByCrew: CheckIn[]; alerts: CheckIn[] }>({
    latestByCrew: [],
    alerts: [],
  });
  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  const [queuedItems, setQueuedItems] = useState<CreateTicketInput[]>(() => getOfflineQueue());
  const [loadingConsole, setLoadingConsole] = useState(false);
  const [consoleError, setConsoleError] = useState<string | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const asrRef = useRef(createWebSpeechAsr());
  const ttsRef = useRef(createWebSpeechTts());
  const silenceTimerRef = useRef<number | null>(null);
  const loopActiveRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const pushToast = useCallback(
    (title: string, tone: ToastItem['tone'] = 'info', description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, tone, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  useEffect(() => {
    probeServerHealth().then((ok) => setDemoMode(!ok));
    return onDemoModeChange(setDemoMode);
  }, []);

  // Refresh console data
  const refreshAll = useCallback(async () => {
    if (!user) return;
    setLoadingConsole(true);
    setConsoleError(null);
    try {
      const [tList, kpiRes, safList, crewRes, glsList] = await Promise.all([
        api.listTickets(),
        api.getKpis(),
        api.listSafetyEvents(),
        api.getCrewStatus(),
        api.listGlossary(),
      ]);

      // Merge local queued tickets so user sees "Queued" items immediately while offline
      const pendingQueue = getOfflineQueue();
      const queuedAsTickets: Ticket[] = pendingQueue.map((q) => ({
        id: q.id || createUuid(),
        short_id: q.short_id || 'QUEUED',
        location: q.location || 'Unmentioned',
        asset_id: q.asset_id ?? null,
        equipment: q.equipment || 'Unmentioned',
        phase: q.phase || 'Unmentioned',
        fault_type: q.fault_type || 'Unmentioned',
        status: 'queued',
        confidence_score: q.confidence_score,
        raw_transcript: q.raw_transcript,
        normalized_transcript: q.normalized_transcript || q.raw_transcript,
        gps_lat: q.gps_lat ?? null,
        gps_lng: q.gps_lng ?? null,
        gps_label: q.gps_label || 'Queued GPS',
        severity: evaluateSeverity({
          fault_type: q.fault_type || 'Unmentioned',
          equipment: q.equipment || 'Unmentioned',
          location: q.location || 'Unmentioned',
          raw_transcript: q.raw_transcript,
        }).severity,
        severity_reason: 'Queued offline — awaiting automatic reconnect sync',
        source: 'offline_synced',
        needs_review: q.confidence_score < 70,
        duplicate_of: null,
        created_by: user.lineman_id,
        created_at: q.created_at || new Date().toISOString(),
        closed_at: null,
      }));

      setTickets([...queuedAsTickets, ...tList]);
      setKpis(kpiRes);
      setSafetyEvents(safList);
      setCrewStatus(crewRes);
      setGlossary(glsList);
    } catch (err) {
      setConsoleError(err instanceof Error ? err.message : 'Failed to load dispatch console');
    } finally {
      setLoadingConsole(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      refreshAll();
    }
  }, [user, refreshAll]);

  // Live SSE subscription when backend is active
  useEventSource(Boolean(user && !demoMode && isOnline), {
    onTicketEvent: refreshAll,
    onSafetyEvent: refreshAll,
    onCheckInEvent: refreshAll,
  });

  // Pause ASR -> speak TTS -> wait 350ms -> optionally resume continuous LISTENING
  const speakPrompt = useCallback(
    async (text: string, resumeListening = true) => {
      asrRef.current.stop();
      setOrbState('SPEAKING');
      setAsrPrompt(text);
      await ttsRef.current.speak(text, lang);

      if (resumeListening && loopActiveRef.current) {
        await new Promise((r) => setTimeout(r, 350));
        if (loopActiveRef.current) {
          startListeningSession();
        }
      } else if (!loopActiveRef.current) {
        setOrbState('IDLE');
      }
    },
    [lang]
  );

  const resetSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
    }
    silenceTimerRef.current = window.setTimeout(() => {
      loopActiveRef.current = false;
      asrRef.current.stop();
      setOrbState('IDLE');
      setAsrPrompt('10s silence — returned to Idle');
    }, 10_000);
  }, []);

  const persistTicket = useCallback(
    async (
      targetDraft: DraftTicketView,
      coords: { lat: number | null; lng: number | null },
      options?: { needsReview?: boolean; source?: 'voice' | 'offline_synced' | 'text'; forceOffline?: boolean }
    ) => {
      if (!user) return;
      const gps =
        coords.lat !== null && coords.lng !== null
          ? { lat: coords.lat, lng: coords.lng, label: targetDraft.gps }
          : await getCurrentGpsOrFallback(targetDraft.location);

      const clientUuid = createUuid();
      const shortPreview = `LK-${String(new Date().getDate()).padStart(2, '0')}${String(
        new Date().getMonth() + 1
      ).padStart(2, '0')}-${String(Math.floor(1000 + Math.random() * 9000))}`;

      const payload: CreateTicketInput = {
        id: clientUuid,
        short_id: shortPreview,
        location: targetDraft.location,
        equipment: targetDraft.equipment,
        phase: targetDraft.phase,
        fault_type: targetDraft.fault_type,
        confidence_score: targetDraft.confidence_score ?? 85,
        raw_transcript: targetDraft.raw_transcript,
        normalized_transcript: targetDraft.normalized_transcript,
        gps_lat: gps.lat,
        gps_lng: gps.lng,
        gps_label: gps.label,
        source: options?.source ?? 'voice',
        needs_review: options?.needsReview ?? (targetDraft.confidence_score ?? 85) < 70,
        created_at: new Date().toISOString(),
      };

      const offlineNow = options?.forceOffline || !isOnline;
      if (offlineNow) {
        const nextQueue = enqueueOfflineTicket(payload);
        setQueuedItems(nextQueue);
        pushToast('Saved to offline queue', 'warning', `${shortPreview} will auto-sync on reconnect`);
        await refreshAll();
        return;
      }

      try {
        const created = await api.createTicket(payload, user);
        pushToast(`Logged ${created.short_id}`, 'success', `${created.location} · ${created.fault_type}`);
        if (created.duplicate_of) {
          pushToast(
            `Possible duplicate of ${created.duplicate_of}`,
            'warning',
            'Flagged in Dispatch Console for merge review'
          );
        }
        if (created.severity === 'P1') {
          await speakPrompt(
            'Line live-nu consider pannunga. Control room-la confirm pannunga.',
            false
          );
        } else {
          await speakPrompt(`Ticket ${created.short_id} logged.`, false);
        }
        await refreshAll();
      } catch (err) {
        if (err instanceof ApiClientError && err.code === 'SAFETY_BLOCK') {
          setOrbState('SAFETY_BLOCK');
          setSafetyModal({
            open: true,
            rawTranscript: targetDraft.raw_transcript,
            matchedKeyword: 'PTW/Isolation',
            matchType: 'exact',
          });
          await refreshAll();
          return;
        }
        // Network error -> fallback to offline queue
        const nextQueue = enqueueOfflineTicket(payload);
        setQueuedItems(nextQueue);
        pushToast('Network unavailable — queued locally', 'warning');
        await refreshAll();
      }
    },
    [user, isOnline, pushToast, refreshAll, speakPrompt]
  );

  // Offline auto-sync with exponential backoff on reconnect
  useEffect(() => {
    if (!isOnline || !user || queuedItems.length === 0) return;

    let cancelled = false;
    const syncWithBackoff = async (attempt = 0) => {
      if (cancelled) return;
      try {
        const synced = await api.syncBatchTickets(queuedItems, user);
        const syncedIds = synced.map((s) => s.id);
        const remaining = clearOfflineQueueIds(syncedIds);
        setQueuedItems(remaining);
        pushToast(
          `Synced ${synced.length} offline ticket(s)`,
          'success',
          'Tagged Offline synced in dispatch console'
        );
        ttsRef.current.speak('Offline ticket synced to dispatch console.', lang);
        await refreshAll();
      } catch {
        if (attempt < 3 && !cancelled) {
          const delay = Math.pow(2, attempt) * 1000;
          setTimeout(() => syncWithBackoff(attempt + 1), delay);
        }
      }
    };

    syncWithBackoff();
    return () => {
      cancelled = true;
    };
  }, [isOnline, user, queuedItems.length]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Main deterministic utterance pipeline
  const processUtterance = useCallback(
    async (
      rawText: string,
      confidenceScore = 90,
      options?: { source?: 'voice' | 'text'; forceOffline?: boolean }
    ) => {
      if (!user) return;
      const trimmed = rawText.trim();
      if (!trimmed) return;

      setOrbState('PROCESSING');
      setNoiseLevel(confidenceScore < 70 ? 3 : confidenceScore < 85 ? 2 : 1);

      // 1. SAFETY GUARD FIRST — before any parsing or voice command
      const safety = checkSafetyGuard(trimmed, confidenceScore);
      if (safety.blocked) {
        loopActiveRef.current = false;
        asrRef.current.stop();
        setOrbState('SAFETY_BLOCK');
        setDraft(EMPTY_DRAFT);
        setRetryAttempt(0);

        const gps = await getCurrentGpsOrFallback();
        await api.recordSafetyEvent(
          {
            raw_transcript: trimmed,
            matched_keyword: safety.matchedKeyword || 'ptw',
            match_type: safety.matchType || 'exact',
            confidence_score: confidenceScore,
            gps_lat: gps.lat,
            gps_lng: gps.lng,
          },
          user
        );

        setSafetyModal({
          open: true,
          rawTranscript: trimmed,
          matchedKeyword: safety.matchedKeyword || 'ptw',
          matchType: safety.matchType || 'exact',
        });

        await speakPrompt(SAFETY_NOTICE_MESSAGE, false);
        setOrbState('SAFETY_BLOCK');
        await refreshAll();
        return;
      }

      // 2. Check voice commands
      const cmd = detectVoiceCommand(trimmed);
      if (cmd.type === 'query_status') {
        const openCount = tickets.filter((t) => t.status !== 'closed').length;
        const p1Count = tickets.filter((t) => t.status !== 'closed' && t.severity === 'P1').length;
        const msg = `${openCount} open fault tickets, including ${p1Count} critical P1.`;
        pushToast('Section status query', 'info', msg);
        await speakPrompt(msg, false);
        return;
      }
      if (cmd.type === 'checkin_ok' && checkInCountdown !== null) {
        await handleAckCheckIn();
        return;
      }
      if (cmd.type === 'close_ticket' && cmd.ticketNumber) {
        try {
          const closed = await api.closeTicket(cmd.ticketNumber);
          pushToast(`Ticket ${closed.short_id} closed via voice`, 'success');
          await speakPrompt(`Ticket ${closed.short_id} closed.`, false);
          await refreshAll();
        } catch {
          pushToast(`Ticket ${cmd.ticketNumber} not found`, 'warning');
          await speakPrompt(`Ticket ${cmd.ticketNumber} kandupidikka mudiyala.`);
        }
        return;
      }
      if (cmd.type === 'confirm' && draft.raw_transcript) {
        await handleConfirmDraft(options?.forceOffline);
        return;
      }
      if (cmd.type === 'cancel') {
        handleCancelDraft();
        return;
      }
      if (cmd.type === 'repeat' && draft.raw_transcript) {
        await handleRepeatDraft();
        return;
      }
      if (cmd.type === 'update_phase' && cmd.phase && draft.raw_transcript) {
        const updatedDraft = { ...draft, phase: cmd.phase };
        setDraft(updatedDraft);
        await speakPrompt(`Phase ${cmd.phase}-aa maathiyachu. Ippo confirm-aa?`);
        return;
      }

      // 3. Noise handling (< 70% confidence)
      if (confidenceScore < 70) {
        if (retryAttempt === 0) {
          setRetryAttempt(1);
          setDraft((prev) => ({
            ...prev,
            raw_transcript: trimmed,
            confidence_score: confidenceScore,
            status: 'Retry Attempt 1/2',
          }));
          await speakPrompt('Konjam quiet-aana idathula poi marubadiyum sollunga (Attempt 1/2)');
          return;
        } else {
          // Attempt 2/2 -> save flagged Needs review
          setRetryAttempt(2);
          const approvedGlossary = glossary
            .filter((g) => g.status === 'approved')
            .map((g) => ({ raw_phrase: g.raw_phrase, normalized_phrase: g.normalized_phrase }));
          const parsed = parseUtterance(trimmed, approvedGlossary);
          const gps = await getCurrentGpsOrFallback(parsed.location);
          const triage = evaluateSeverity({
            fault_type: parsed.fault_type,
            equipment: parsed.equipment,
            location: parsed.location,
            raw_transcript: trimmed,
          });
          const reviewDraft: DraftTicketView = {
            ticket_id: 'Assigning...',
            location: parsed.location,
            equipment: parsed.equipment,
            phase: parsed.phase,
            fault_type: parsed.fault_type,
            status: 'Needs review (Attempt 2/2)',
            confidence_score: confidenceScore,
            raw_transcript: trimmed,
            normalized_transcript: parsed.normalized_transcript,
            diffTokens: parsed.diffTokens,
            gps: gps.label,
            timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false }),
            severity: triage.severity,
            severity_reason: triage.reason,
          };
          setDraft(reviewDraft);
          setDraftCoords({ lat: gps.lat, lng: gps.lng });
          await persistTicket(reviewDraft, { lat: gps.lat, lng: gps.lng }, {
            needsReview: true,
            source: options?.source ?? 'voice',
            forceOffline: options?.forceOffline,
          });
          setRetryAttempt(0);
          return;
        }
      }

      // 4. Parse utterance & merge locked location/fault if clarifying a missing slot
      setRetryAttempt(0);
      const approvedGlossary = glossary
        .filter((g) => g.status === 'approved')
        .map((g) => ({ raw_phrase: g.raw_phrase, normalized_phrase: g.normalized_phrase }));
      const parsed = parseUtterance(trimmed, approvedGlossary);

      const mergedLocation =
        draft.lockedLocation && draft.location !== 'Unmentioned'
          ? draft.location
          : parsed.location !== 'Unmentioned'
          ? parsed.location
          : draft.location;

      const mergedFault =
        parsed.fault_type !== 'Unmentioned'
          ? parsed.fault_type
          : draft.fault_type !== 'Unmentioned'
          ? draft.fault_type
          : 'Unmentioned';

      const mergedEquipment =
        parsed.equipment !== 'Unmentioned'
          ? parsed.equipment
          : draft.equipment !== 'Unmentioned'
          ? draft.equipment
          : 'Unmentioned';

      const mergedPhase = parsed.phase !== 'Unmentioned' ? parsed.phase : draft.phase;

      const gps = await getCurrentGpsOrFallback(mergedLocation);
      const triage = evaluateSeverity({
        fault_type: mergedFault,
        equipment: mergedEquipment,
        location: mergedLocation,
        raw_transcript: trimmed,
      });

      const clarification = buildSlotClarificationPrompt({
        location: mergedLocation,
        fault_type: mergedFault,
      });

      const nextDraft: DraftTicketView = {
        ticket_id: 'Pending confirm',
        location: mergedLocation,
        equipment: mergedEquipment,
        phase: mergedPhase,
        fault_type: mergedFault,
        status: clarification.missingSlot ? 'Needs slot' : 'Ready to confirm',
        confidence_score: confidenceScore,
        raw_transcript: draft.raw_transcript ? `${draft.raw_transcript} / ${trimmed}` : trimmed,
        normalized_transcript: parsed.normalized_transcript,
        diffTokens: parsed.diffTokens,
        gps: gps.label,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false }),
        severity: mergedFault !== 'Unmentioned' ? triage.severity : undefined,
        severity_reason: mergedFault !== 'Unmentioned' ? triage.reason : undefined,
        lockedLocation: mergedLocation !== 'Unmentioned' && mergedFault === 'Unmentioned',
      };

      setDraft(nextDraft);
      setDraftCoords({ lat: gps.lat, lng: gps.lng });

      if (clarification.missingSlot) {
        await speakPrompt(clarification.prompt);
      } else {
        const readback = buildReadbackPrompt({
          location: nextDraft.location,
          equipment: nextDraft.equipment,
          phase: nextDraft.phase,
          fault_type: nextDraft.fault_type,
        });
        await speakPrompt(readback);
      }
    },
    [user, checkInCountdown, draft, retryAttempt, glossary, pushToast, refreshAll, persistTicket, speakPrompt]
  );

  const startListeningSession = useCallback(() => {
    loopActiveRef.current = true;
    setOrbState('LISTENING');
    resetSilenceTimer();

    asrRef.current.start(lang, {
      onResult: (res) => {
        resetSilenceTimer();
        setDraft((prev) => ({ ...prev, raw_transcript: res.transcript }));
        if (res.isFinal) {
          if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
          processUtterance(res.transcript, res.confidence, { source: 'voice' });
        }
      },
      onError: (err) => {
        pushToast('Microphone notice', 'warning', err);
        loopActiveRef.current = false;
        setOrbState('IDLE');
      },
      onEnd: () => {
        if (loopActiveRef.current) {
          // Keep listening until silence timeout or user stops
        }
      },
    });
  }, [lang, processUtterance, pushToast, resetSilenceTimer]);

  const handleOrbTap = useCallback(() => {
    if (orbState === 'IDLE' || orbState === 'SAFETY_BLOCK') {
      startListeningSession();
    } else {
      loopActiveRef.current = false;
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      asrRef.current.stop();
      ttsRef.current.cancel();
      setOrbState('IDLE');
    }
  }, [orbState, startListeningSession]);

  const handleConfirmDraft = useCallback(
    async (forceOffline?: boolean) => {
      if (!draft.raw_transcript) return;
      loopActiveRef.current = false;
      asrRef.current.stop();
      await persistTicket(draft, draftCoords, { source: 'voice', forceOffline });
      setDraft(EMPTY_DRAFT);
      setAsrPrompt('');
      setOrbState('IDLE');
    },
    [draft, draftCoords, persistTicket]
  );

  const handleCancelDraft = useCallback(() => {
    loopActiveRef.current = false;
    if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
    asrRef.current.stop();
    ttsRef.current.cancel();
    setDraft(EMPTY_DRAFT);
    setRetryAttempt(0);
    setAsrPrompt('Draft discarded');
    setOrbState('IDLE');
  }, []);

  const handleRepeatDraft = useCallback(async () => {
    if (!draft.raw_transcript) return;
    const readback = buildReadbackPrompt({
      location: draft.location,
      equipment: draft.equipment,
      phase: draft.phase,
      fault_type: draft.fault_type,
    });
    await speakPrompt(readback, false);
  }, [draft, speakPrompt]);

  // Lone-worker check-in timer & countdown
  const triggerCheckInPrompt = useCallback(() => {
    setCheckInCountdown(60);
    ttsRef.current.speak('Safety check-in. Ellam okay-aa?', lang);
    pushToast('Safety check-in prompt', 'warning', 'Reply "Okay" or tap Okay / Sari within 60s');
  }, [lang, pushToast]);

  const handleAckCheckIn = useCallback(async () => {
    if (!user) return;
    setCheckInCountdown(null);
    const gps = await getCurrentGpsOrFallback();
    await api.recordCheckIn(
      'ok',
      {
        location: draft.location !== 'Unmentioned' ? draft.location : user.section_office,
        gps_lat: gps.lat,
        gps_lng: gps.lng,
        trigger_type: 'periodic',
        notes: 'Lineman confirmed OK',
      },
      user
    );
    pushToast('Safety check-in confirmed', 'success');
    await refreshAll();
  }, [user, draft.location, pushToast, refreshAll]);

  useEffect(() => {
    if (!checkInEnabled || !user) return;
    const intervalMs = checkInIntervalMin * 60_000;
    const timer = window.setInterval(triggerCheckInPrompt, intervalMs);
    return () => window.clearInterval(timer);
  }, [checkInEnabled, checkInIntervalMin, user, triggerCheckInPrompt]);

  useEffect(() => {
    if (checkInCountdown === null || !user) return;
    if (checkInCountdown <= 0) {
      setCheckInCountdown(null);
      (async () => {
        const gps = await getCurrentGpsOrFallback();
        await api.recordCheckIn(
          'missed',
          {
            location: draft.location !== 'Unmentioned' ? draft.location : user.section_office,
            gps_lat: gps.lat,
            gps_lng: gps.lng,
            trigger_type: 'missed_timeout',
            notes: 'No response within 60s of Ellam okay-aa prompt',
          },
          user
        );
        pushToast('Missed check-in escalated', 'danger', 'Red alert posted to Section Dispatch Console');
        await refreshAll();
      })();
      return;
    }

    const t = window.setTimeout(() => setCheckInCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(t);
  }, [checkInCountdown, user, draft.location, pushToast, refreshAll]);

  const handleManualSos = useCallback(async () => {
    if (!user) return;
    const gps = await getCurrentGpsOrFallback();
    await api.recordCheckIn(
      'sos',
      {
        location: draft.location !== 'Unmentioned' ? draft.location : user.section_office,
        gps_lat: gps.lat,
        gps_lng: gps.lng,
        trigger_type: 'manual_sos',
        notes: 'Manual SOS pressed on field terminal',
      },
      user
    );
    pushToast('SOS Alert sent to Dispatch Console', 'danger');
    ttsRef.current.speak('Emergency SOS alert sent to section control room.', lang);
    await refreshAll();
  }, [user, draft.location, lang, pushToast, refreshAll]);

  const handleSimulateFall = useCallback(async () => {
    if (!user) return;
    const gps = await getCurrentGpsOrFallback();
    await api.recordCheckIn(
      'sos',
      {
        location: draft.location !== 'Unmentioned' ? draft.location : user.section_office,
        gps_lat: gps.lat,
        gps_lng: gps.lng,
        trigger_type: 'fall_detected',
        notes: 'Simulated accelerometer fall detection trigger',
      },
      user
    );
    pushToast('Fall detection alert escalated', 'danger');
    await refreshAll();
  }, [user, draft.location, pushToast, refreshAll]);

  // 5 Evaluator test scenarios
  const handleRunScenario = useCallback(
    async (id: 1 | 2 | 3 | 4 | 5) => {
      if (id === 1) {
        await processUtterance('Anna Nagar 3rd Street 11kV feeder R-phase fuse pochu', 94);
      } else if (id === 2) {
        setRetryAttempt(0);
        await processUtterance('Gandhipuram piyush pochu noise', 58);
        setTimeout(() => {
          processUtterance('Gandhipuram piyush pochu heavy wind', 62);
        }, 1400);
      } else if (id === 3) {
        setDraft(EMPTY_DRAFT);
        await processUtterance('Anna Nagar 3rd Street', 91);
      } else if (id === 4) {
        await processUtterance('Line clear kudunga, earthing pannunga', 95);
      } else if (id === 5) {
        setIsOnline(false);
        pushToast('Simulated offline mode', 'warning', 'Queuing ticket locally...');
        const parsed = parseUtterance('Melur LT Y-phase fuse pochu');
        const gps = await getCurrentGpsOrFallback('Melur');
        const offlineDraft: DraftTicketView = {
          ticket_id: 'Queued',
          location: parsed.location,
          equipment: parsed.equipment,
          phase: parsed.phase,
          fault_type: parsed.fault_type,
          status: 'Queued',
          confidence_score: 90,
          raw_transcript: 'Melur LT Y-phase fuse pochu',
          normalized_transcript: parsed.normalized_transcript,
          diffTokens: parsed.diffTokens,
          gps: gps.label,
          timestamp: new Date().toLocaleTimeString('en-IN', { hour12: false }),
        };
        setDraft(offlineDraft);
        await persistTicket(offlineDraft, { lat: gps.lat, lng: gps.lng }, {
          source: 'offline_synced',
          forceOffline: true,
        });
        setTimeout(() => {
          setIsOnline(true);
        }, 1800);
      }
    },
    [processUtterance, persistTicket, pushToast]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!user) return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        if (safetyModal.open) setSafetyModal((s) => ({ ...s, open: false }));
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (handoverOpen) setHandoverOpen(false);
        else if (selectedTicket) setSelectedTicket(null);
        else handleCancelDraft();
        return;
      }

      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleOrbTap();
      } else if (e.key === 'Enter' && draft.raw_transcript) {
        e.preventDefault();
        handleConfirmDraft();
      } else if (e.key.toLowerCase() === 'r' && draft.raw_transcript) {
        e.preventDefault();
        handleRepeatDraft();
      } else if (e.key === '/') {
        e.preventDefault();
        setMobilePane('dispatch');
        searchInputRef.current?.focus();
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    user,
    safetyModal.open,
    shortcutsOpen,
    handoverOpen,
    selectedTicket,
    draft.raw_transcript,
    handleOrbTap,
    handleConfirmDraft,
    handleCancelDraft,
    handleRepeatDraft,
  ]);

  // Console handlers
  const handleAcknowledge = async (ticket: Ticket, etaMinutes?: number) => {
    if (!user) return;
    try {
      const updated = await api.acknowledgeTicket(ticket.id, etaMinutes, user);
      const replyText = etaMinutes
        ? `Ticket ${updated.short_id} acknowledged. Crew ETA ${etaMinutes} nimisham.`
        : `Ticket ${updated.short_id} acknowledged by control room.`;
      setDispatcherReply({
        shortId: updated.short_id,
        etaMinutes,
        message: replyText,
      });
      ttsRef.current.speak(replyText, lang);
      pushToast(`Acknowledged ${updated.short_id}`, 'success');
      await refreshAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Acknowledge failed', 'danger');
    }
  };

  const handleCloseTicket = async (ticket: Ticket) => {
    try {
      const closed = await api.closeTicket(ticket.id);
      pushToast(`Closed ${closed.short_id}`, 'success');
      await refreshAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Close failed', 'danger');
    }
  };

  const handleMergeDuplicate = async (ticket: Ticket) => {
    try {
      await api.mergeDuplicate(ticket.id);
      pushToast(`Merged ${ticket.short_id} into ${ticket.duplicate_of}`, 'success');
      await refreshAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Merge failed', 'danger');
    }
  };

  const handleExportFsmapp = async (ticket: Ticket) => {
    const data = await api.exportFsmapp(ticket.id);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ticket.short_id}-proposed-fsmapp.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${ticket.short_id} (Proposed FSMAPP schema)`, 'info');
  };

  const handleReviewGlossary = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await api.updateGlossaryStatus(id, status);
      pushToast(`Glossary entry ${status}`, 'success');
      await refreshAll();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Glossary update failed', 'danger');
    }
  };

  if (!user) {
    return (
      <LoginScreen
        onAuthenticated={(u, isDemo) => {
          setUser(u);
          setDemoMode(isDemo);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F5F0]">
      <HeaderBar
        user={user}
        isOnline={isOnline}
        onToggleOnline={() => setIsOnline((o) => !o)}
        queuedCount={queuedItems.length}
        isDemoMode={demoMode}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onLogout={() => {
          setSession(null, null);
          setUser(null);
        }}
      />

      {/* Desktop Split Screen (38% / 62%) | Mobile Tab Switcher */}
      <main className="no-print flex flex-1 flex-col lg:flex-row pb-16 lg:pb-0">
        <div
          className={cn(
            'lg:block lg:w-[38%] lg:border-r lg:border-slate-800 bg-[#0F172A]',
            mobilePane === 'terminal' ? 'block' : 'hidden'
          )}
        >
          <LinemanTerminal
            orbState={orbState}
            onOrbTap={handleOrbTap}
            lang={lang}
            onToggleLang={() => setLang((l) => (l === 'en-IN' ? 'ta-IN' : 'en-IN'))}
            earpieceConnected={earpieceConnected}
            onToggleEarpiece={() => setEarpieceConnected((e) => !e)}
            isOnline={isOnline}
            noiseLevel={noiseLevel}
            retryAttempt={retryAttempt}
            draft={draft}
            asrPrompt={asrPrompt}
            dispatcherReply={dispatcherReply}
            onDismissDispatcherReply={() => setDispatcherReply(null)}
            onConfirm={() => handleConfirmDraft()}
            onCancel={handleCancelDraft}
            onRepeat={handleRepeatDraft}
            onSubmitText={(txt) => processUtterance(txt, 92, { source: 'text' })}
            onRunScenario={handleRunScenario}
            checkInEnabled={checkInEnabled}
            onToggleCheckIn={() => setCheckInEnabled((v) => !v)}
            checkInIntervalMin={checkInIntervalMin}
            onChangeCheckInInterval={setCheckInIntervalMin}
            checkInCountdown={checkInCountdown}
            onTriggerCheckInPrompt={triggerCheckInPrompt}
            onAckCheckIn={handleAckCheckIn}
            onManualSos={handleManualSos}
            onSimulateFall={handleSimulateFall}
            onPpeCheck={() => {
              ttsRef.current.speak(
                'PPE reminder: insulated gloves, voltage tester, safety helmet check pannunga.',
                lang
              );
            }}
          />
        </div>

        <div
          className={cn(
            'lg:block lg:w-[62%] bg-[#F7F5F0]',
            mobilePane === 'dispatch' ? 'block' : 'hidden'
          )}
        >
          <DispatchConsole
            user={user}
            tickets={tickets}
            kpis={kpis}
            safetyEvents={safetyEvents}
            crewStatus={crewStatus}
            glossary={glossary}
            loading={loadingConsole}
            error={consoleError}
            searchInputRef={searchInputRef}
            onAcknowledge={handleAcknowledge}
            onCloseTicket={handleCloseTicket}
            onMergeDuplicate={handleMergeDuplicate}
            onInspectTicket={setSelectedTicket}
            onExportFsmapp={handleExportFsmapp}
            onReviewGlossary={handleReviewGlossary}
            onOpenHandover={() => setHandoverOpen(true)}
            shift={shift}
            onChangeShift={setShift}
          />
        </div>
      </main>

      {/* Tablet / Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile pane switcher"
        className="no-print fixed bottom-0 left-0 right-0 z-30 grid grid-cols-2 border-t border-slate-300 bg-white lg:hidden"
      >
        <button
          type="button"
          onClick={() => setMobilePane('terminal')}
          className={cn(
            'flex min-h-[52px] items-center justify-center gap-2 text-xs font-semibold',
            mobilePane === 'terminal' ? 'bg-[#0F172A] text-white' : 'text-slate-700'
          )}
        >
          <Mic className="h-4 w-4" />
          Terminal
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('dispatch')}
          className={cn(
            'flex min-h-[52px] items-center justify-center gap-2 text-xs font-semibold',
            mobilePane === 'dispatch' ? 'bg-[#1D4ED8] text-white' : 'text-slate-700'
          )}
        >
          <LayoutDashboard className="h-4 w-4" />
          Dispatch ({tickets.length})
        </button>
      </nav>

      {/* Drawers & Modals */}
      <AuditDiffDrawer
        ticket={selectedTicket}
        user={user}
        onClose={() => setSelectedTicket(null)}
        onUpdated={(updated) => {
          setSelectedTicket(updated);
          refreshAll();
        }}
        onToast={(title, tone) => pushToast(title, tone)}
      />

      <SafetyModal
        open={safetyModal.open}
        rawTranscript={safetyModal.rawTranscript}
        matchedKeyword={safetyModal.matchedKeyword}
        matchType={safetyModal.matchType}
        onClose={() => {
          setSafetyModal((s) => ({ ...s, open: false }));
          setOrbState('IDLE');
        }}
      />

      <ShiftHandoverModal
        open={handoverOpen}
        onClose={() => setHandoverOpen(false)}
        user={user}
        shift={shift}
        tickets={tickets}
        safetyEvents={safetyEvents}
        crewAlerts={crewStatus.alerts}
      />

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </div>
  );
}
