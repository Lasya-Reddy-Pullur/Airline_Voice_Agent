/**
 * Voice Engine Hook - React hook for speech recognition and synthesis
 * Uses Sarvam AI API for both STT and TTS (via backend proxy)
 */

import { useState, useCallback, useRef, useEffect } from "react";

const API_BASE_URL = "http://localhost:3000";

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
  onTranscribing?: () => void;
}

export interface SpeakOptions {
  onPlaybackStart?: (audioDurationSec: number) => void;
}

// Extend Window interface
declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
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

/**
 * Derive the correct file extension from a MIME type so Sarvam
 * sees a filename consistent with the actual audio codec.
 */
function extensionForMime(mime: string): string {
  const base = mime.split(";")[0].trim();
  if (base === "audio/mp4") return "mp4";
  if (base === "audio/ogg") return "ogg";
  return "webm";
}

export function useVoiceEngine(callbacks: VoiceEngineCallbacks = {}) {
  const [state, setState] = useState<VoiceEngineState>({
    isListening: false,
    isSpeaking: false,
    isSupported: typeof window !== "undefined" && !!navigator.mediaDevices,
    interimTranscript: "",
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const silenceDetectorRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const isListeningRef = useRef(false);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const callbacksRef = useRef(callbacks);
  const activeMimeRef = useRef("audio/webm");

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  /**
   * Send recorded audio to Sarvam STT via backend proxy.
   * Uses the actual recorder MIME type for the filename extension
   * so Sarvam can decode the file correctly.
   */
  const sendToSTT = useCallback(async (audioBlob: Blob) => {
    try {
      callbacksRef.current.onTranscribing?.();
      const ext = extensionForMime(audioBlob.type || activeMimeRef.current);
      const formData = new FormData();
      formData.append("audio", audioBlob, `recording.${ext}`);
      formData.append("language", "en-IN");

      const response = await fetch(`${API_BASE_URL}/api/sarvam/stt`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`STT request failed: ${response.status}`);
      }

      const data = await response.json();
      const transcript = data.transcript || "";

      if (transcript.trim()) {
        const cleaned = cleanTranscript(transcript.trim());
        callbacksRef.current.onResult?.(cleaned, true);
      }
    } catch (error) {
      console.error("Sarvam STT Error:", error);
      callbacksRef.current.onError?.("stt-error");
    }
  }, []);

  const startSilenceDetection = useCallback(() => {
    if (!analyserRef.current) return;

    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    let silentFrames = 0;
    const SILENCE_THRESHOLD = 15;
    const SILENCE_FRAMES = 12;
    let hasSpoken = false;

    silenceDetectorRef.current = setInterval(() => {
      if (!isListeningRef.current) return;

      analyser.getByteFrequencyData(dataArray);
      const average = dataArray.reduce((a, b) => a + b, 0) / bufferLength;

      if (average > SILENCE_THRESHOLD) {
        silentFrames = 0;
        hasSpoken = true;
        setState((prev) => ({ ...prev, interimTranscript: "Listening..." }));
        callbacksRef.current.onResult?.("Listening...", false);
      } else {
        silentFrames++;
      }

      if (hasSpoken && silentFrames >= SILENCE_FRAMES) {
        silentFrames = 0;
        hasSpoken = false;

        if (
          mediaRecorderRef.current &&
          mediaRecorderRef.current.state === "recording"
        ) {
          mediaRecorderRef.current.stop();
        }
      }
    }, 100);
  }, []);

  const startRecording = useCallback(
    async (stream: MediaStream) => {
      audioChunksRef.current = [];

      let mimeType = "audio/webm";
      if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
        mimeType = "audio/webm;codecs=opus";
      } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
        mimeType = "audio/mp4";
      }
      activeMimeRef.current = mimeType;

      const mediaRecorder = new MediaRecorder(stream, { mimeType });

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        if (audioChunksRef.current.length > 0) {
          const baseMime = mimeType.split(";")[0].trim();
          const audioBlob = new Blob(audioChunksRef.current, {
            type: baseMime,
          });

          if (audioBlob.size > 1000) {
            await sendToSTT(audioBlob);
          }
        }

        if (isListeningRef.current && stream.active) {
          audioChunksRef.current = [];
          try {
            const newRecorder = new MediaRecorder(stream, { mimeType });
            newRecorder.ondataavailable = mediaRecorder.ondataavailable;
            newRecorder.onstop = mediaRecorder.onstop;
            mediaRecorderRef.current = newRecorder;
            newRecorder.start(250);
          } catch {
            console.error("Failed to restart recording");
          }
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(250);
    },
    [sendToSTT],
  );

  const startListening = useCallback(async () => {
    if (isListeningRef.current) return true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000,
        },
      });

      streamRef.current = stream;
      isListeningRef.current = true;

      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        const audioCtx = new AudioContextClass();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioContextRef.current = audioCtx;
        analyserRef.current = analyser;
      }

      await startRecording(stream);
      startSilenceDetection();

      setState((prev) => ({ ...prev, isListening: true }));
      callbacksRef.current.onStart?.();

      return true;
    } catch (error) {
      console.error("Error starting listening:", error);
      callbacksRef.current.onError?.("microphone-error");
      return false;
    }
  }, [startRecording, startSilenceDetection]);

  const stopListening = useCallback(() => {
    isListeningRef.current = false;

    if (silenceDetectorRef.current) {
      clearInterval(silenceDetectorRef.current);
      silenceDetectorRef.current = null;
    }

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }

    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
      analyserRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    audioChunksRef.current = [];

    setState((prev) => ({
      ...prev,
      isListening: false,
      interimTranscript: "",
    }));
    callbacksRef.current.onEnd?.();
  }, []);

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

  /**
   * Fetch TTS audio from Sarvam without playing it.
   * Returns the Audio element and its duration, or null on failure.
   */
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

  /**
   * Play a pre-fetched Audio element. Resolves when playback ends.
   */
  const playAudioElement = useCallback(
    (audio: HTMLAudioElement): Promise<void> => {
      return new Promise(async (resolve) => {
        currentAudioRef.current = audio;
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

  type AudioSegment =
    | { kind: "tts"; audio: HTMLAudioElement; durationSec: number }
    | { kind: "beep"; durationSec: number };

  const BEEP_DURATION_SEC = 0.3;

  /**
   * Pre-fetch all TTS segments in parallel and classify beep segments.
   * Returns an ordered segment list and the total audio duration so the
   * caller can synchronize the typewriter before any audio plays.
   */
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

  /**
   * Speak full text with beep/censor support.
   * Pre-fetches all TTS segments in parallel, computes total duration,
   * fires onPlaybackStart(totalDuration) right before the first segment
   * plays, then plays everything sequentially.
   */
  const speak = useCallback(
    async (
      text: string,
      _gender: "female" | "male" = "female",
      options?: SpeakOptions,
    ): Promise<void> => {
      setState((prev) => ({ ...prev, isSpeaking: true }));

      const { segments, totalDurationSec } = await prefetchSegments(text);

      options?.onPlaybackStart?.(totalDurationSec);

      for (const segment of segments) {
        if (segment.kind === "beep") {
          await playBeep();
        } else if (segment.kind === "tts") {
          await playAudioElement(segment.audio);
        }
      }

      setState((prev) => ({ ...prev, isSpeaking: false }));
    },
    [prefetchSegments, playBeep, playAudioElement],
  );

  const stopSpeaking = useCallback(() => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
    }
    setState((prev) => ({ ...prev, isSpeaking: false }));
  }, []);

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
        const ringAudioCtx = ctx;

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
          ringAudioCtx.close().catch(() => {});
          resolve();
        }, 2000);
      } catch (error) {
        console.error("Error playing ringback:", error);
        resolve();
      }
    });
  }, []);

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
