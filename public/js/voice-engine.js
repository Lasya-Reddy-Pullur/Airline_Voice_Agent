/**
 * Voice Engine - Optimized for natural conversation
 */

class VoiceEngine {
    constructor() {
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.isListening = false;
        this.isSpeaking = false;
        this.selectedVoice = null;

        this.onResultCallback = null;
        this.onErrorCallback = null;
        this.onStartCallback = null;
        this.onEndCallback = null;

        this.initRecognition();
    }

    initRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            console.warn('Speech recognition not supported');
            return;
        }

        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;  // Keep listening
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-IN';
        this.recognition.maxAlternatives = 1;

        let finalTranscript = '';
        let silenceTimer = null;

        this.recognition.onresult = (event) => {
            let interim = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                if (result.isFinal) {
                    finalTranscript += result[0].transcript + ' ';
                } else {
                    interim += result[0].transcript;
                }
            }

            // Show interim results
            if (this.onResultCallback && interim) {
                this.onResultCallback(interim, false, 0);
            }

            // On final result, wait for pause then send
            if (finalTranscript) {
                clearTimeout(silenceTimer);
                silenceTimer = setTimeout(() => {
                    if (finalTranscript.trim()) {
                        const cleaned = this.cleanTranscript(finalTranscript.trim());
                        if (this.onResultCallback) {
                            this.onResultCallback(cleaned, true, 0.9);
                        }
                        finalTranscript = '';
                    }
                }, 1000); // Wait 1 second of silence
            }
        };

        this.recognition.onerror = (event) => {
            if (event.error !== 'aborted' && event.error !== 'no-speech') {
                console.error('Speech error:', event.error);
            }
            if (this.onErrorCallback) {
                this.onErrorCallback(event.error);
            }
        };

        this.recognition.onstart = () => {
            this.isListening = true;
            if (this.onStartCallback) this.onStartCallback();
        };

        this.recognition.onend = () => {
            this.isListening = false;
            if (this.onEndCallback) this.onEndCallback();
        };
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

    async initVoices() {
        return new Promise((resolve) => {
            const loadVoices = () => {
                const voices = this.synthesis.getVoices();

                // Find best quality voices
                this.availableVoices = voices.filter(v => v.lang.startsWith('en'));

                // Restore original voice preference for Agent (likely Female)
                // We use 'selectedVoice' as the variable name to be 100% consistent with original code
                this.selectedVoice =
                    voices.find(v => v.name.includes('Google') && v.lang.includes('en')) ||
                    voices.find(v => v.name.includes('Samantha')) ||
                    voices.find(v => v.name.includes('Microsoft') && v.name.includes('Zira')) ||
                    voices.find(v => v.lang === 'en-IN') ||
                    voices.find(v => v.lang.startsWith('en')) ||
                    voices[0];

                // Try to find a specific male voice (User)
                // We prioritize high-quality Mac voices if available
                this.maleVoice =
                    voices.find(v => v.name === 'Evan') || // US Enhanced
                    voices.find(v => v.name === 'Nathan') || // US Enhanced
                    voices.find(v => v.name === 'Rishi') || // Indian English (Natural)
                    voices.find(v => v.name.includes('Google') && v.name.includes('Male')) ||
                    voices.find(v => v.name.includes('Daniel')) || // UK Enhanced
                    voices.find(v => v.name.includes('Male')) ||
                    this.availableVoices.find(v => v.name !== this.selectedVoice?.name) ||
                    this.availableVoices[1] ||
                    this.selectedVoice;

                console.log('Agent Voice (Original):', this.selectedVoice?.name);
                console.log('User Voice (Male):', this.maleVoice?.name);
                resolve();
            };

            if (this.synthesis.getVoices().length) {
                loadVoices();
            } else {
                this.synthesis.onvoiceschanged = loadVoices;
                setTimeout(loadVoices, 500);
            }
        });
    }

    startListening() {
        if (this.recognition && !this.isListening && !this.isSpeaking) {
            try {
                this.recognition.start();
                return true;
            } catch (e) {
                return false;
            }
        }
        return false;
    }

    stopListening() {
        if (this.recognition) {
            try {
                this.recognition.stop();
            } catch (e) { }
        }
        this.isListening = false;
    }

    async speak(text, gender = 'female') {
        this.synthesis.cancel();
        this.isSpeaking = true;

        return new Promise((resolve) => {
            const utterance = new SpeechSynthesisUtterance(text);

            if (gender === 'male' && this.maleVoice) {
                utterance.voice = this.maleVoice;
                // Adjust for more natural male voice
                if (this.maleVoice.name === 'Rishi' || this.maleVoice.name.includes('Google')) {
                    utterance.pitch = 1.0; // Natural pitch for these high quality voices
                    utterance.rate = 1.0;
                } else {
                    utterance.pitch = 0.95; // Slightly deeper for others
                    utterance.rate = 1.05; // Slightly faster for fluency
                }
            } else if (this.selectedVoice) {
                // Use the exact original voice logic for Assistant
                utterance.voice = this.selectedVoice;
                utterance.pitch = 1.0;
            }

            // Default rate/volume if not set above
            if (!utterance.rate) utterance.rate = 1.0;
            utterance.volume = 1.0;

            utterance.onend = () => {
                this.isSpeaking = false;
                resolve();
            };

            utterance.onerror = () => {
                this.isSpeaking = false;
                resolve();
            };

            this.synthesis.speak(utterance);
        });
    }

    stopSpeaking() {
        this.synthesis.cancel();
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

                // Standard US Ringback tone frequencies (440Hz + 480Hz)
                oscillator1.type = 'sine';
                oscillator1.frequency.setValueAtTime(440, ctx.currentTime);

                oscillator2.type = 'sine';
                oscillator2.frequency.setValueAtTime(480, ctx.currentTime);

                // Connect oscillators to gain node
                oscillator1.connect(gainNode);
                oscillator2.connect(gainNode);

                // Connect gain to output
                gainNode.connect(ctx.destination);

                // Volume envelope for a single ring (2 seconds)
                gainNode.gain.setValueAtTime(0, ctx.currentTime);
                gainNode.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 0.1); // Fade in
                gainNode.gain.setValueAtTime(0.1, ctx.currentTime + 1.8);
                gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 2.0); // Fade out

                // Start oscillators
                oscillator1.start();
                oscillator2.start();

                // Stop after 2 seconds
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
        return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    }
}

window.VoiceEngine = VoiceEngine;
