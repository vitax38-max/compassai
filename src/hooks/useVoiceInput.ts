import { useCallback, useEffect, useRef, useState } from 'react';
import { LanguageCode } from '../types';
import { transcribeVoiceAudio } from '../services/geminiClient';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type BrowserSpeechCtor = new () => BrowserSpeechRecognition;

function getSpeechCtor(): BrowserSpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: BrowserSpeechCtor;
    webkitSpeechRecognition?: BrowserSpeechCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

function formatMicError(language: LanguageCode, reason?: string): string {
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  if (reason === 'not-allowed' || reason === 'PermissionDeniedError' || reason === 'NotAllowedError') {
    if (inIframe) {
      return language === 'es'
        ? 'El navegador o la vista previa bloqueó el micrófono. Permite el micrófono en el candado de la barra de direcciones o abre la app en una pestaña nueva.'
        : 'Microphone permission was blocked by the browser or preview frame. Allow mic access in the address bar or open the app in a new tab.';
    }
    return language === 'es'
      ? 'Permiso de micrófono denegado. Actívalo en el icono del candado junto a la URL e inténtalo de nuevo.'
      : 'Microphone permission denied. Enable it via the lock icon in your browser address bar and try again.';
  }
  if (reason === 'NotFoundError' || reason === 'audio-capture') {
    return language === 'es'
      ? 'No se detectó ningún micrófono conectado en este dispositivo.'
      : 'No microphone hardware was detected on this device.';
  }
  return language === 'es'
    ? 'No se pudo iniciar el dictado por voz. Verifica que tu micrófono esté disponible.'
    : 'Unable to start voice dictation. Please check that your microphone is available.';
}

interface UseVoiceInputOptions {
  language: LanguageCode;
  onTranscript: (text: string) => void;
  onError?: (msg: string) => void;
  onStartListening?: () => void;
}

export function useVoiceInput({
  language,
  onTranscript,
  onError,
  onStartListening,
}: UseVoiceInputOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [mode, setMode] = useState<'speech' | 'recorder' | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const speechRef = useRef<BrowserSpeechRecognition | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const manualStopRef = useRef(false);
  const preferRecorderRef = useRef(false);
  const receivedResultRef = useRef(false);

  const onTranscriptRef = useRef(onTranscript);
  const onErrorRef = useRef(onError);
  const onStartListeningRef = useRef(onStartListening);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    onStartListeningRef.current = onStartListening;
  }, [onStartListening]);

  const hasSpeechApi = Boolean(getSpeechCtor());
  const hasMediaRecorder =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';
  const supported = hasSpeechApi || hasMediaRecorder;

  const reportError = useCallback((msg: string) => {
    setVoiceError(msg);
    onErrorRef.current?.(msg);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecordingSeconds(0);
  }, []);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    clearTimer();
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      speechRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        stopTracks();
      }
    } else {
      stopTracks();
      setIsListening(false);
      setMode(null);
      setInterimText('');
    }
  }, [clearTimer, stopTracks]);

  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      clearTimer();
      try {
        speechRef.current?.abort?.();
      } catch {
        // Ignore cleanup errors
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      stopTracks();
    };
  }, [clearTimer, stopTracks]);

  const startMediaRecording = useCallback(async () => {
    if (!hasMediaRecorder) {
      reportError(
        language === 'es'
          ? 'Tu navegador no permite entrada de micrófono aquí.'
          : 'Microphone input is not supported in this browser.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredMime = pickSupportedRecorderMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        clearTimer();
        stopTracks();
        setIsListening(false);
        setMode(null);
        setInterimText('');

        const mime = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        chunksRef.current = [];
        if (blob.size < 180) {
          reportError(
            language === 'es'
              ? 'Grabación muy corta. Habla un momento antes de detener el micrófono.'
              : 'Recording too short. Speak for a moment before stopping the mic.'
          );
          return;
        }

        setIsTranscribing(true);
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Unable to read recorded audio.'));
            reader.readAsDataURL(blob);
          });
          const base64 = dataUrl.split(',')[1] || '';
          const transcript = await transcribeVoiceAudio(base64, mime, language);
          if (transcript.trim()) {
            setVoiceError(null);
            onTranscriptRef.current(transcript.trim());
          } else {
            reportError(
              language === 'es'
                ? 'No se detectó voz clara en la grabación. Intenta acercarte al micrófono.'
                : 'No clear speech was detected. Please try speaking closer to the mic.'
            );
          }
        } catch (err) {
          reportError(err instanceof Error ? err.message : 'Unable to transcribe audio.');
        } finally {
          setIsTranscribing(false);
        }
      };

      setVoiceError(null);
      setMode('recorder');
      setIsListening(true);
      setRecordingSeconds(0);
      clearTimer();
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
      recorder.start(250);
    } catch (err) {
      clearTimer();
      stopTracks();
      setIsListening(false);
      setMode(null);
      const errName = err instanceof Error ? err.name : undefined;
      reportError(formatMicError(language, errName));
    }
  }, [clearTimer, hasMediaRecorder, language, reportError, stopTracks]);

  const startListening = useCallback(() => {
    if (isTranscribing || isListening) return;
    setVoiceError(null);
    setInterimText('');
    manualStopRef.current = false;
    receivedResultRef.current = false;
    onStartListeningRef.current?.();

    const Ctor = !preferRecorderRef.current ? getSpeechCtor() : null;
    if (Ctor) {
      const rec = new Ctor();
      rec.lang = language === 'es' ? 'es-ES' : 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      let fallbackTriggered = false;

      rec.onresult = (event) => {
        receivedResultRef.current = true;
        let interim = '';
        let finalChunk = '';
        const startIdx = event.resultIndex ?? 0;
        for (let i = startIdx; i < event.results.length; i++) {
          const result = event.results[i];
          const txt = result?.[0]?.transcript || '';
          if (!txt) continue;
          if (result.isFinal) {
            finalChunk += (finalChunk ? ' ' : '') + txt.trim();
          } else {
            interim += (interim ? ' ' : '') + txt.trim();
          }
        }
        setInterimText(interim);
        if (finalChunk.trim()) {
          setVoiceError(null);
          onTranscriptRef.current(finalChunk.trim());
        }
      };

      rec.onerror = (ev) => {
        const code = ev?.error || '';
        speechRef.current = null;
        setInterimText('');
        setIsListening(false);
        setMode(null);

        if (code === 'aborted' || manualStopRef.current) return;

        if (code === 'not-allowed') {
          reportError(formatMicError(language, 'not-allowed'));
          return;
        }

        if (
          !fallbackTriggered &&
          hasMediaRecorder &&
          (code === 'network' ||
            code === 'service-not-allowed' ||
            code === 'language-not-supported' ||
            code === 'audio-capture' ||
            !receivedResultRef.current)
        ) {
          fallbackTriggered = true;
          if (code === 'network' || code === 'service-not-allowed') {
            preferRecorderRef.current = true;
          }
          void startMediaRecording();
          return;
        }

        if (code === 'no-speech') {
          reportError(
            language === 'es'
              ? 'No se escuchó voz. Toca el micrófono y habla cerca de tu equipo.'
              : 'No speech detected. Tap the microphone and speak clearly.'
          );
        } else {
          reportError(formatMicError(language, code));
        }
      };

      rec.onend = () => {
        speechRef.current = null;
        setInterimText('');
        if (!fallbackTriggered) {
          setIsListening(false);
          setMode(null);
        }
      };

      speechRef.current = rec;
      setMode('speech');
      setIsListening(true);
      try {
        rec.start();
        return;
      } catch {
        speechRef.current = null;
        setIsListening(false);
        setMode(null);
      }
    }

    void startMediaRecording();
  }, [hasMediaRecorder, isListening, isTranscribing, language, reportError, startMediaRecording]);

  const toggle = useCallback(() => {
    if (isTranscribing) return;
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, isTranscribing, startListening, stopListening]);

  return {
    supported,
    isListening,
    isTranscribing,
    interimText,
    mode,
    recordingSeconds,
    voiceError,
    clearError: () => setVoiceError(null),
    toggle,
    start: startListening,
    stop: stopListening,
  };
}
