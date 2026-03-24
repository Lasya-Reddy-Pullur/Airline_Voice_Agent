/**
 * Voice Engine - Uses Sarvam AI API for speech recognition and synthesis
 * Legacy frontend version (for non-React pages)
 */

class VoiceEngine {
    constructor() {
        this.isListening = false;
        this.isSpeaking = false;
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.stream = null;
        this.audioContext = null;
        this.analyser = null;
        this.silenceDetector = null;
        this.currentAudio = null;

        this.onResultCallback = null;
        this.onErrorCallback = null;
        this.onStartCallback = null;
        this.onEndCallback = null;

        this.API_BASE_URL = window.location.origin;
    }

    cleanTranscript(text) {
        let cleaned = text;

        // PNR patterns - common misrecognitions
        cleaned = cleaned.replace(/a\s*b\s*c\s*1\s*2\s*3/gi, 'ABC123');
        cleaned = cleaned.replace(/abc\s*123/gi, 'ABC123');
        cleaned = cleaned.replace(/a\s*b\s*c\s*one\s*two\s*three/gi, 'ABC123');

        cleaned = cleaned.replace(/x\s*y\s*z\s*7\s*8\s*9/gi, 'XYZ789');
        cleaned = cleaned.replace(/xyz\s*789/gi, 'XYZ789');

        cleaned = cleaned.replace(/d\s*e\s*f\s*4\s*5\s*6/gi, 'DEF456');
        cleaned = cleaned.replace(/def\s*456/gi, 'DEF456');

        // Clean up extra spaces
        cleaned = cleaned.replace(/\s+/g, ' ').trim();

        return cleaned;
    }

    async sendToSTT(audioBlob) {
        try {
            const formData = new FormData();
            formData.append('audio', audioBlob, 'recording.wav');
            formData.append('language', 'en-IN');

            const response = await fetch(`${this.API_BASE_URL}/api/sarvam/stt`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`STT request failed: ${response.status}`);
            }

            const data = await response.json();
            const transcript = data.transcript || '';

            if (transcript.trim() && this.onResultCallback) {
                const cleaned = this.cleanTranscript(transcript.trim());
                this.onResultCallback(cleaned, true, 0.9);
            }
        } catch (error) {
            console.error('Sarvam STT Error:', error);
            if (this.onErrorCallback) {
                this.onErrorCallback('stt-error');
            }
        }
    }

    startSilenceDetection() {
        if (!this.analyser) return;

        const analyser = this.analyser;
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        let silentFrames = 0;
        const SILENCE_THRESHOLD = 15;
        const SILENCE_FRAMES = 12; // ~1.2s at 100ms intervals
        let hasSpoken = false;

        this.silenceDetector = setInterval(() => {
            if (!this.isListening) return;

            analyser.getByteFrequencyData(dataArray);
            const average = dataArray.reduce((a, b) => a + b, 0) / bufferLength;

            if (average > SILENCE_THRESHOLD) {
                silentFrames = 0;
                hasSpoken = true;
            } else {
                silentFrames++;
            }

            if (hasSpoken && silentFrames >= SILENCE_FRAMES) {
                silentFrames = 0;
                hasSpoken = false;

                if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
                    this.mediaRecorder.stop();
                }
            }
        }, 100);
    }

    async startRecording(stream) {
        this.audioChunks = [];

        let mimeType = 'audio/webm';
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
            mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
            mimeType = 'audio/mp4';
        }

        const mediaRecorder = new MediaRecorder(stream, { mimeType });

        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.audioChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = async () => {
            if (this.audioChunks.length > 0) {
                const audioBlob = new Blob(this.audioChunks, { type: mimeType });
                if (audioBlob.size > 1000) {
                    await this.sendToSTT(audioBlob);
                }
            }

            // Restart if still listening
            if (this.isListening && stream.active) {
                this.audioChunks = [];
                try {
                    const newRecorder = new MediaRecorder(stream, { mimeType });
                    newRecorder.ondataavailable = mediaRecorder.ondataavailable;
                    newRecorder.onstop = mediaRecorder.onstop;
                    this.mediaRecorder = newRecorder;
                    newRecorder.start(250);
                } catch (e) {
                    console.error('Failed to restart recording:', e);
                }
            }
        };

        this.mediaRecorder = mediaRecorder;
        mediaRecorder.start(250);
    }

    async startListening() {
        if (this.isListening || this.isSpeaking) return false;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 16000
                }
            });

            this.stream = stream;
            this.isListening = true;

            // Set up audio analysis for silence detection
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) {
                const audioCtx = new AudioContextClass();
                const source = audioCtx.createMediaStreamSource(stream);
                const analyser = audioCtx.createAnalyser();
                analyser.fftSize = 256;
                source.connect(analyser);
                this.audioContext = audioCtx;
                this.analyser = analyser;
            }

            await this.startRecording(stream);
            this.startSilenceDetection();

            if (this.onStartCallback) this.onStartCallback();
            console.log('Sarvam AI speech recognition started');
            return true;
        } catch (e) {
            console.error('Error starting listening:', e);
            if (this.onErrorCallback) this.onErrorCallback('microphone-error');
            return false;
        }
    }

    stopListening() {
        this.isListening = false;

        if (this.silenceDetector) {
            clearInterval(this.silenceDetector);
            this.silenceDetector = null;
        }

        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            try { this.mediaRecorder.stop(); } catch (e) { }
        }

        if (this.audioContext) {
            this.audioContext.close().catch(() => { });
            this.audioContext = null;
            this.analyser = null;
        }

        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }

        this.audioChunks = [];
        if (this.onEndCallback) this.onEndCallback();
    }

    async speak(text, gender = 'female') {
        this.isSpeaking = true;

        try {
            const response = await fetch(`${this.API_BASE_URL}/api/sarvam/tts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: text.trim(),
                    speaker: 'ritu',
                    language: 'en-IN'
                })
            });

            if (!response.ok) {
                throw new Error(`TTS request failed: ${response.status}`);
            }

            const data = await response.json();

            if (data.audios && data.audios.length > 0) {
                const audioBase64 = data.audios[0];
                const audioSrc = `data:audio/wav;base64,${audioBase64}`;
                const audio = new Audio(audioSrc);
                this.currentAudio = audio;

                await new Promise((resolve) => {
                    audio.onended = () => {
                        this.currentAudio = null;
                        this.isSpeaking = false;
                        resolve();
                    };
                    audio.onerror = () => {
                        this.currentAudio = null;
                        this.isSpeaking = false;
                        resolve();
                    };
                    audio.play();
                });
            } else {
                this.isSpeaking = false;
            }
        } catch (error) {
            console.error('Sarvam TTS Error:', error);
            this.isSpeaking = false;
        }
    }

    stopSpeaking() {
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.currentTime = 0;
            this.currentAudio = null;
        }
        this.isSpeaking = false;
    }

    onResult(cb) { this.onResultCallback = cb; }
    onError(cb) { this.onErrorCallback = cb; }
    onStart(cb) { this.onStartCallback = cb; }
    onEnd(cb) { this.onEndCallback = cb; }

    async playRingbackTone() {
        return new Promise((resolve) => {
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext) {
                    resolve();
                    return;
                }

                const ctx = new AudioContext();
                const oscillator1 = ctx.createOscillator();
                const oscillator2 = ctx.createOscillator();
                const gainNode = ctx.createGain();

                oscillator1.type = 'sine';
                oscillator1.frequency.setValueAtTime(440, ctx.currentTime);
                oscillator2.type = 'sine';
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
                    ctx.close();
                    resolve();
                }, 2000);
            } catch (e) {
                console.error('Error playing ringback:', e);
                resolve();
            }
        });
    }

    isSupported() {
        return !!navigator.mediaDevices;
    }
}

window.VoiceEngine = VoiceEngine;
