import { CompassVoiceId, LanguageCode } from '../types';

export function prepareSpeechText(raw: string, language: LanguageCode): string {
  const withoutCode = raw
    .replace(/```[\s\S]*?```/g, language === 'es' ? ' (código en pantalla) ' : ' (code shown on screen) ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_~>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutCode) {
    return language === 'es'
      ? 'He preparado el contenido en pantalla para ti.'
      : 'I have prepared the content on screen for you.';
  }
  return withoutCode.slice(0, 1400);
}

class CompassVoicePlayer {
  private audioEl: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private abortCtrl: AbortController | null = null;
  private activeId: string | null = null;
  private listeners = new Set<(playingId: string | null) => void>();

  subscribe(fn: (playingId: string | null) => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private notify() {
    for (const fn of this.listeners) {
      fn(this.activeId);
    }
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  stop() {
    this.abortCtrl?.abort();
    this.abortCtrl = null;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
      this.audioEl = null;
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.activeId !== null) {
      this.activeId = null;
      this.notify();
    }
  }

  async speak(
    id: string,
    rawText: string,
    opts: { voice: CompassVoiceId; language: LanguageCode }
  ): Promise<void> {
    this.stop();

    const text = prepareSpeechText(rawText, opts.language);
    if (!text) return;

    this.activeId = id;
    this.notify();

    const ctrl = new AbortController();
    this.abortCtrl = ctrl;

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voice: opts.voice,
          language: opts.language,
        }),
        signal: ctrl.signal,
      });

      if (!res.ok) {
        throw new Error('Cloud TTS unavailable');
      }

      const blob = await res.blob();
      if (ctrl.signal.aborted || blob.size < 64) {
        throw new Error('Empty audio response');
      }

      const url = URL.createObjectURL(blob);
      this.objectUrl = url;
      const audio = new Audio(url);
      this.audioEl = audio;

      await new Promise<void>((resolve, reject) => {
        audio.onended = () => {
          this.stop();
          resolve();
        };
        audio.onerror = () => {
          reject(new Error('Audio playback failed'));
        };
        void audio.play().catch(reject);
      });
      return;
    } catch (err) {
      if ((err as Error).name === 'AbortError' || this.activeId !== id) {
        return;
      }
      // Seamless browser speechSynthesis fallback
      this.speakWithBrowserSynthesis(id, text, opts.language);
    }
  }

  private speakWithBrowserSynthesis(id: string, text: string, language: LanguageCode) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.stop();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'es' ? 'es-ES' : 'en-US';
    utterance.rate = 1.02;
    utterance.onend = () => {
      if (this.activeId === id) {
        this.activeId = null;
        this.notify();
      }
    };
    utterance.onerror = () => {
      if (this.activeId === id) {
        this.activeId = null;
        this.notify();
      }
    };
    this.activeId = id;
    this.notify();
    window.speechSynthesis.speak(utterance);
  }
}

export const compassVoicePlayer = new CompassVoicePlayer();
