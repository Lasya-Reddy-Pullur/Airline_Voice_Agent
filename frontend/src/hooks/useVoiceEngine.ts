/**
 * Voice Engine Hook - React hook for speech recognition and synthesis
 * Uses Web Speech API for STT (in-browser) and Sarvam AI API for TTS (via backend proxy)
 */

import { useState, useCallback, useRef, useEffect } from "react";

const API_BASE_URL = "http://localhost:3000";

// ─── Web Speech API type declarations (not in default TS lib) ───────
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognition, ev: Event) => void) | null;
  onresult:
    | ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => void)
    | null;
  onerror:
    | ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => void)
    | null;
  onend: ((this: SpeechRecognition, ev: Event) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message: string;
}

// Extend Window interface for vendor-prefixed APIs
declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
    webkitSpeechRecognition?: new () => SpeechRecognition;
    SpeechRecognition?: new () => SpeechRecognition;
  }
}

interface VoiceEngineState {
  isListening: boolean;
  isSpeaking: boolean;
  isSupported: boolean;
  interimTranscript: string;
}

interface VoiceEngineCallbacks {
  onResult?: (text: string, isFinal: boolean) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
}

export interface SpeakOptions {
  onPlaybackStart?: (audioDurationSec: number) => void;
}

// Clean transcript helper
const cleanTranscript = (text: string): string => {
  let cleaned = text;

  cleaned = cleaned.replace(/a\s*b\s*c\s*1\s*2\s*3/gi, "ABC123");
  cleaned = cleaned.replace(/abc\s*123/gi, "ABC123");
  cleaned = cleaned.replace(/a\s*b\s*c\s*one\s*two\s*three/gi, "ABC123");

  cleaned = cleaned.replace(/x\s*y\s*z\s*7\s*8\s*9/gi, "XYZ789");
  cleaned = cleaned.replace(/xyz\s*789/gi, "XYZ789");

  cleaned = cleaned.replace(/d\s*e\s*f\s*4\s*5\s*6/gi, "DEF456");
  cleaned = cleaned.replace(/def\s*456/gi, "DEF456");

  cleaned = cleaned.replace(/priority\s*checking/gi, "priority check-in");

  cleaned = cleaned.replace(/\s+/g, " ").trim();

  return cleaned;
};

export function useVoiceEngine(callbacks: VoiceEngineCallbacks = {}) {
  const SpeechRecognitionClass =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : undefined;

  const [state, setState] = useState<VoiceEngineState>({
    isListening: false,
    isSpeaking: false,
    isSupported:
      typeof window !== "undefined" && !!SpeechRecognitionClass,
    interimTranscript: "",
  });

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isListeningRef = useRef(false);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const callbacksRef = useRef(callbacks);
  const restartingRef = useRef(false);

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  // ─── Web Speech API: Start Listening ──────────────────────────────

  const startListening = useCallback(async () => {
    if (isListeningRef.current) return true;
    if (!SpeechRecognitionClass) {
      callbacksRef.current.onError?.("speech-recognition-unsupported");
      return false;
    }

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-IN";
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        isListeningRef.current = true;
        restartingRef.current = false;
        setState((prev) => ({ ...prev, isListening: true }));
        callbacksRef.current.onStart?.();
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let finalTranscript = "";
        let interimTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;

          if (result.isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        if (interimTranscript) {
          const cleaned = cleanTranscript(interimTranscript);
          setState((prev) => ({ ...prev, interimTranscript: cleaned }));
          callbacksRef.current.onResult?.(cleaned, false);
        }

        if (finalTranscript) {
          const cleaned = cleanTranscript(finalTranscript);
          setState((prev) => ({ ...prev, interimTranscript: "" }));
          callbacksRef.current.onResult?.(cleaned, true);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.warn("SpeechRecognition error:", event.error);

        if (event.error === "no-speech") {
          // No speech detected — auto-restart if still listening
          callbacksRef.current.onError?.("no-speech");
        } else if (event.error === "aborted") {
          // Intentionally aborted — do nothing
        } else {
          callbacksRef.current.onError?.(event.error);
        }
      };

      recognition.onend = () => {
        // Auto-restart if we're still supposed to be listening
        // (Chrome cuts recognition after ~60 seconds of continuous mode)
        if (isListeningRef.current && !restartingRef.current) {
          restartingRef.current = true;
          try {
            recognition.start();
          } catch {
            // If start fails, stop cleanly
            isListeningRef.current = false;
            setState((prev) => ({
              ...prev,
              isListening: false,
              interimTranscript: "",
            }));
            callbacksRef.current.onEnd?.();
          }
        } else if (!isListeningRef.current) {
          setState((prev) => ({
            ...prev,
            isListening: false,
            interimTranscript: "",
          }));
          callbacksRef.current.onEnd?.();
        }
      };

      recognitionRef.current = recognition;
      recognition.start();

      return true;
    } catch (error) {
      console.error("Error starting speech recognition:", error);
      callbacksRef.current.onError?.("recognition-error");
      return false;
    }
  }, [SpeechRecognitionClass]);

  // ─── Web Speech API: Stop Listening ───────────────────────────────

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    restartingRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }

    setState((prev) => ({
      ...prev,
      isListening: false,
      interimTranscript: "",
    }));
    callbacksRef.current.onEnd?.();
  }, []);

  // ─── Beep Sound ───────────────────────────────────────────────────

  const playBeep = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      try {
        const AudioContextClass =
          window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
          resolve();
          return;
        }

        const ctx = new AudioContextClass();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(1000, ctx.currentTime);

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        gainNode.gain.setValueAtTime(0, ctx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.02);
        gainNode.gain.setValueAtTime(0.3, ctx.currentTime + 0.28);
        gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);

        oscillator.start();

        setTimeout(() => {
          oscillator.stop();
          ctx.close().catch(() => {});
          resolve();
        }, 300);
      } catch (error) {
        console.error("Error playing beep:", error);
        resolve();
      }
    });
  }, []);

  // ─── TTS: Fetch Audio ─────────────────────────────────────────────

  const fetchTTSAudio = useCallback(
    async (
      text: string,
    ): Promise<{ audio: HTMLAudioElement; durationSec: number } | null> => {
      if (!text.trim()) return null;

      try {
        const response = await fetch(`${API_BASE_URL}/api/sarvam/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: text.trim(),
            speaker: "ritu",
            language: "en-IN",
          }),
        });

        if (!response.ok) {
          throw new Error(`TTS request failed: ${response.status}`);
        }

        const data = await response.json();
        if (!data.audios || data.audios.length === 0) return null;

        const audio = new Audio(`data:audio/wav;base64,${data.audios[0]}`);

        const durationSec = await new Promise<number>((resolve) => {
          const tryResolve = () => {
            const d = audio.duration;
            resolve(Number.isFinite(d) ? d : 0);
          };
          if (audio.readyState >= 1 && Number.isFinite(audio.duration)) {
            tryResolve();
            return;
          }
          audio.addEventListener("loadedmetadata", tryResolve, { once: true });
          audio.addEventListener("error", () => resolve(0), { once: true });
        });

        return { audio, durationSec };
      } catch (error) {
        console.error("Sarvam TTS fetch error:", error);
        return null;
      }
    },
    [],
  );

  // ─── TTS: Play Audio Element ──────────────────────────────────────

  /**
   * Play a pre-fetched Audio element. Resolves when playback ends.
   * Fires onActualPlay when audio actually starts producing sound.
   */
  const playAudioElement = useCallback(
    (audio: HTMLAudioElement, onActualPlay?: () => void): Promise<void> => {
      return new Promise(async (resolve) => {
        currentAudioRef.current = audio;

        // Fire callback when audio actually starts playing audibly
        if (onActualPlay) {
          audio.addEventListener(
            "playing",
            () => {
              onActualPlay();
            },
            { once: true },
          );
        }

        audio.onended = () => {
          currentAudioRef.current = null;
          resolve();
        };
        audio.onerror = () => {
          currentAudioRef.current = null;
          resolve();
        };
        try {
          await audio.play();
        } catch {
          currentAudioRef.current = null;
          resolve();
        }
      });
    },
    [],
  );

  // ─── TTS: Segment Prefetching ─────────────────────────────────────

  type AudioSegment =
    | { kind: "tts"; audio: HTMLAudioElement; durationSec: number }
    | { kind: "beep"; durationSec: number };

  const BEEP_DURATION_SEC = 0.3;

  const prefetchSegments = useCallback(
    async (
      text: string,
    ): Promise<{ segments: AudioSegment[]; totalDurationSec: number }> => {
      const censorPattern =
        /\b(brilyant|outsrive|[A-Z]{3}\d{3}|[A-Z]{2}\d{4}|[A-Z]\d{5}|\d{3}[A-Z]{3})\b/gi;
      const rawSegments = text.split(censorPattern);

      const fetchPromises: Promise<{
        audio: HTMLAudioElement;
        durationSec: number;
      } | null>[] = [];
      const plan: {
        kind: "tts" | "beep" | "empty";
        fetchIdx?: number;
      }[] = [];

      for (let i = 0; i < rawSegments.length; i++) {
        const seg = rawSegments[i];
        censorPattern.lastIndex = 0;

        if (!seg || !seg.trim()) {
          plan.push({ kind: "empty" });
        } else if (censorPattern.test(seg)) {
          plan.push({ kind: "beep" });
        } else {
          plan.push({ kind: "tts", fetchIdx: fetchPromises.length });
          fetchPromises.push(fetchTTSAudio(seg));
        }
        censorPattern.lastIndex = 0;
      }

      const fetchResults = await Promise.all(fetchPromises);

      const segments: AudioSegment[] = [];
      let totalDurationSec = 0;

      for (const entry of plan) {
        if (entry.kind === "beep") {
          segments.push({ kind: "beep", durationSec: BEEP_DURATION_SEC });
          totalDurationSec += BEEP_DURATION_SEC;
        } else if (entry.kind === "tts" && entry.fetchIdx !== undefined) {
          const result = fetchResults[entry.fetchIdx];
          if (result) {
            segments.push({
              kind: "tts",
              audio: result.audio,
              durationSec: result.durationSec,
            });
            totalDurationSec += result.durationSec;
          }
        }
      }

      return { segments, totalDurationSec };
    },
    [fetchTTSAudio],
  );

  // ─── TTS: Speak ───────────────────────────────────────────────────

  /**
   * Speak full text with beep/censor support.
   * Pre-fetches all TTS segments in parallel, computes total duration,
   * fires onPlaybackStart when the FIRST audio segment actually starts
   * playing audibly (via the 'playing' event), then plays everything
   * sequentially. This ensures text animation begins in sync with audio.
   */
  const speak = useCallback(
    async (
      text: string,
      _gender: "female" | "male" = "female",
      options?: SpeakOptions,
    ): Promise<void> => {
      setState((prev) => ({ ...prev, isSpeaking: true }));

      const { segments, totalDurationSec } = await prefetchSegments(text);

      let playbackStartFired = false;

      for (const segment of segments) {
        if (segment.kind === "beep") {
          // If beep is the very first segment, fire onPlaybackStart now
          if (!playbackStartFired && options?.onPlaybackStart) {
            playbackStartFired = true;
            options.onPlaybackStart(totalDurationSec);
          }
          await playBeep();
        } else if (segment.kind === "tts") {
          if (!playbackStartFired && options?.onPlaybackStart) {
            // Fire onPlaybackStart when this first TTS segment actually plays
            await playAudioElement(segment.audio, () => {
              playbackStartFired = true;
              options.onPlaybackStart!(totalDurationSec);
            });
          } else {
            await playAudioElement(segment.audio);
          }
        }
      }

      setState((prev) => ({ ...prev, isSpeaking: false }));
    },
    [prefetchSegments, playBeep, playAudioElement],
  );

  // ─── TTS: Stop Speaking ───────────────────────────────────────────

  const stopSpeaking = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }
    setState((prev) => ({ ...prev, isSpeaking: false }));
  }, []);

  // ─── Ringback Tone ────────────────────────────────────────────────

  const playRingbackTone = useCallback(async (): Promise<void> => {
    return new Promise((resolve) => {
      try {
        const AudioContextClass =
          window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
          resolve();
          return;
        }

        const ctx = new AudioContextClass();

        const oscillator1 = ctx.createOscillator();
        const oscillator2 = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator1.type = "sine";
        oscillator1.frequency.setValueAtTime(440, ctx.currentTime);
        oscillator2.type = "sine";
        oscillator2.frequency.setValueAtTime(480, ctx.currentTime);

        oscillator1.connect(gainNode);
        oscillator2.connect(gainNode);
        gainNode.connect(ctx.destination);

        gainNode.gain.setValueAtTime(0, ctx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.1, ctx.currentTime + 1.8);
        gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 2.0);

        oscillator1.start();
        oscillator2.start();

        setTimeout(() => {
          oscillator1.stop();
          oscillator2.stop();
          ctx.close().catch(() => {});
          resolve();
        }, 2000);
      } catch (error) {
        console.error("Error playing ringback:", error);
        resolve();
      }
    });
  }, []);

  // ─── Cleanup ──────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    ...state,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    playRingbackTone,
  };
}
