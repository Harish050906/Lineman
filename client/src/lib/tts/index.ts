import { expandAcronymsForTts } from '@linekural/shared';

export interface TtsEngine {
  isSupported: boolean;
  speak: (text: string, lang?: 'en-IN' | 'ta-IN') => Promise<void>;
  cancel: () => void;
}

/**
 * Browser speechSynthesis TTS implementation.
 * Swappable interface: production replaces this with on-device IndicTTS.
 */
export function createWebSpeechTts(): TtsEngine {
  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return {
    isSupported,

    speak(text: string, lang: 'en-IN' | 'ta-IN' = 'en-IN'): Promise<void> {
      const expanded = expandAcronymsForTts(text);

      if (!isSupported) {
        return new Promise((resolve) => setTimeout(resolve, 600));
      }

      return new Promise((resolve) => {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(expanded);
          utterance.lang = lang;
          utterance.rate = 0.96;
          utterance.pitch = 1.0;

          const voices = window.speechSynthesis.getVoices();
          const preferred =
            voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('en'));
          if (preferred) {
            utterance.voice = preferred;
          }

          let settled = false;
          const finish = () => {
            if (!settled) {
              settled = true;
              resolve();
            }
          };

          utterance.onend = finish;
          utterance.onerror = finish;
          // Safety fallback in case browser speechSynthesis stalls
          const timeoutMs = Math.min(8000, Math.max(1500, expanded.length * 75));
          setTimeout(finish, timeoutMs);

          window.speechSynthesis.speak(utterance);
        } catch {
          resolve();
        }
      });
    },

    cancel() {
      if (isSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    },
  };
}
