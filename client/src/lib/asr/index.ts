export type AsrLang = 'en-IN' | 'ta-IN';

export interface AsrResult {
  transcript: string;
  confidence: number; // 0-100
  isFinal: boolean;
}

export interface AsrCallbacks {
  onResult: (result: AsrResult) => void;
  onError: (error: string) => void;
  onEnd: () => void;
}

export interface AsrEngine {
  isSupported: boolean;
  start: (lang: AsrLang, callbacks: AsrCallbacks) => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as SpeechRecognitionCtor | null;
}

/**
 * Browser Web Speech API ASR implementation.
 * Swappable interface: production replaces this with on-device Whisper / IndicASR.
 */
export function createWebSpeechAsr(): AsrEngine {
  const Ctor = getSpeechRecognitionCtor();
  let recognition: SpeechRecognitionLike | null = null;
  let manuallyStopped = false;

  return {
    isSupported: Boolean(Ctor),

    start(lang: AsrLang, callbacks: AsrCallbacks) {
      if (!Ctor) {
        callbacks.onError('Browser Web Speech Recognition is unavailable. Use text input or evaluator test scenarios.');
        return;
      }

      if (recognition) {
        try {
          manuallyStopped = true;
          recognition.abort();
        } catch {
          // ignore
        }
      }

      manuallyStopped = false;
      const instance = new Ctor();
      instance.lang = lang;
      instance.continuous = true;
      instance.interimResults = true;
      instance.maxAlternatives = 1;

      instance.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalText = '';
        let finalConf = 88;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const alt = res[0];
          if (res.isFinal) {
            finalText += alt.transcript + ' ';
            // Web Speech sometimes returns 0 for confidence on certain platforms; default to 86 when 0
            finalConf = alt.confidence > 0 ? Math.round(alt.confidence * 100) : 86;
          } else {
            interim += alt.transcript;
          }
        }

        if (finalText.trim()) {
          callbacks.onResult({
            transcript: finalText.trim(),
            confidence: finalConf,
            isFinal: true,
          });
        } else if (interim.trim()) {
          callbacks.onResult({
            transcript: interim.trim(),
            confidence: 80,
            isFinal: false,
          });
        }
      };

      instance.onerror = (event: { error: string }) => {
        if (event.error === 'aborted' && manuallyStopped) return;
        if (event.error === 'no-speech') return;
        callbacks.onError(event.error || 'Speech recognition error');
      };

      instance.onend = () => {
        if (!manuallyStopped) {
          callbacks.onEnd();
        }
      };

      recognition = instance;
      try {
        instance.start();
      } catch (err) {
        callbacks.onError(err instanceof Error ? err.message : 'Failed to start microphone');
      }
    },

    stop() {
      manuallyStopped = true;
      if (recognition) {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
      }
    },

    abort() {
      manuallyStopped = true;
      if (recognition) {
        try {
          recognition.abort();
        } catch {
          // ignore
        }
      }
    },
  };
}
