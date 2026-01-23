/**
 * Brilyant Voice AI Application
 */

class AirlineVoiceApp {
    constructor() {
        this.voiceEngine = null;
        this.sessionId = null;
        this.isCallActive = false;
        this.isProcessing = false;

        // DOM Elements
        this.app = document.querySelector('.app');
        this.orbWrapper = document.getElementById('orbWrapper');
        this.orbStatus = document.getElementById('orbStatus');
        this.responseText = document.getElementById('responseText');
        this.callBtn = document.getElementById('callBtn');
        this.callText = document.getElementById('callText');
        this.textInput = document.getElementById('textInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.micBtn = document.getElementById('micBtn');

        this.init();
    }

    async init() {
        this.voiceEngine = new VoiceEngine();
        await this.voiceEngine.initVoices();

        this.setupCallbacks();
        this.setupEventListeners();

        console.log('Brilyant AI ready');
    }

    generateSessionId() {
        return 'session_' + Date.now();
    }

    setupCallbacks() {
        this.voiceEngine.onResult((text, isFinal) => {
            if (isFinal && text.trim()) {
                this.processMessage(text.trim());
            } else if (!isFinal) {
                this.textInput.value = text;
                this.orbStatus.textContent = 'Listening...';
            }
        });

        this.voiceEngine.onStart(() => {
            this.app.classList.add('listening');
            this.app.classList.remove('speaking');
            this.orbStatus.textContent = 'Listening...';
            this.micBtn.classList.add('active');
        });

        this.voiceEngine.onEnd(() => {
            this.app.classList.remove('listening');
            this.micBtn.classList.remove('active');

            if (this.isCallActive && !this.isProcessing && !this.voiceEngine.isSpeaking) {
                setTimeout(() => {
                    if (this.isCallActive && !this.isProcessing) {
                        this.voiceEngine.startListening();
                    }
                }, 300);
            }
        });

        this.voiceEngine.onError((error) => {
            if (error === 'no-speech' && this.isCallActive && !this.isProcessing) {
                this.voiceEngine.startListening();
            }
        });
    }

    setupEventListeners() {
        // Call button
        this.callBtn.addEventListener('click', () => this.toggleCall());

        // Orb click
        this.orbWrapper.addEventListener('click', () => {
            if (!this.isCallActive) {
                this.toggleCall();
            }
        });

        // Text input
        this.textInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && this.textInput.value.trim()) {
                e.preventDefault();
                this.sendTextMessage();
            }
        });

        // Send button
        this.sendBtn.addEventListener('click', () => this.sendTextMessage());

        // Mic button
        this.micBtn.addEventListener('mousedown', () => this.startPushToTalk());
        this.micBtn.addEventListener('mouseup', () => this.stopPushToTalk());
        this.micBtn.addEventListener('mouseleave', () => this.stopPushToTalk());
    }

    startPushToTalk() {
        if (!this.isCallActive || this.isProcessing) return;
        this.voiceEngine.stopSpeaking();
        this.voiceEngine.startListening();
    }

    stopPushToTalk() {
        // Silence detector handles this
    }

    toggleCall() {
        if (this.isCallActive) {
            this.endCall();
        } else {
            this.startCall();
        }
    }

    async startCall() {
        this.isCallActive = true;
        this.isProcessing = true;
        this.sessionId = this.generateSessionId();

        this.app.classList.add('active');
        this.callText.textContent = 'End Call';
        this.orbStatus.textContent = 'Connecting...';
        this.textInput.value = '';

        try {
            // Start the ringing sound and the API request in parallel
            const ringPromise = this.voiceEngine.playRingbackTone();

            const fetchPromise = fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId: this.sessionId, isStart: true })
            });

            const [_, response] = await Promise.all([ringPromise, fetchPromise]);
            const data = await response.json();

            // Dynamic typing effect for Agent
            // this.responseText.textContent = data.response; // Removed static assignment
            this.typeWriter(data.response, this.responseText);

            this.orbStatus.textContent = 'Speaking...';
            this.app.classList.add('speaking');

            // Clear user text input immediately when agent starts processing/speaking
            this.textInput.value = '';

            // Agent speaks (Female)
            await this.voiceEngine.speak(data.response, 'female');

            this.app.classList.remove('speaking');
            this.isProcessing = false;

            // Start listening for user
            if (this.isCallActive) {
                this.orbStatus.textContent = 'Listening...';
                this.voiceEngine.startListening();
            }

        } catch (error) {
            console.error('Start error:', error);
            const fallback = "Hello, welcome to Brilyant Airlines. How may I help you?";
            this.typeWriter(fallback, this.responseText);

            await this.voiceEngine.speak(fallback, 'female');
            this.isProcessing = false;

            if (this.isCallActive) {
                this.orbStatus.textContent = 'Listening...';
                this.voiceEngine.startListening();
            }
        }
    }

    // Helper for typewriter effect
    typeWriter(text, element) {
        element.textContent = '';
        let i = 0;
        // Estimate typing speed based on average speaking rate (~150 wpm = ~12 chars/sec = ~80ms/char)
        // We go slightly faster to ensure text doesn't lag behind voice
        const speed = 50;

        const timer = setInterval(() => {
            if (i < text.length) {
                element.textContent += text.charAt(i);
                i++;
            } else {
                clearInterval(timer);
            }
        }, speed);
    }

    async simulateUserTurn() {
        if (!this.isCallActive) return;

        this.orbStatus.textContent = 'User thinking...';

        // Wait a small random delay for realism
        await new Promise(r => setTimeout(r, 1000 + Math.random() * 1000));

        try {
            const response = await fetch('/api/simulate-user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId: this.sessionId })
            });

            const data = await response.json();
            const userText = data.message;

            if (userText && this.isCallActive) {
                // Show what user "said"
                this.textInput.value = userText;
                this.orbStatus.textContent = 'User speaking...';

                // User speaks (Male)
                // We use quickSend logic basically but with voice
                await this.voiceEngine.speak(userText, 'male');

                // Send to agent
                this.textInput.value = '';
                await this.processMessage(userText);
            }

        } catch (error) {
            console.error('User simulation error:', error);
        }
    }

    endCall(statusMsg) {
        this.isCallActive = false;
        this.isProcessing = false;
        this.sessionId = null;

        this.voiceEngine.stopListening();
        this.voiceEngine.stopSpeaking();

        this.app.classList.remove('active', 'speaking', 'listening');
        this.callText.textContent = 'Start Conversation';

        const finalMsg = statusMsg || 'Call ended';
        this.orbStatus.textContent = finalMsg;
        this.responseText.textContent = finalMsg;

        setTimeout(() => {
            if (!this.isCallActive) {
                this.orbStatus.textContent = 'Tap to start';
                this.responseText.textContent = 'Click the orb to start a conversation';
            }
        }, 2000);
    }

    sendTextMessage() {
        const text = this.textInput.value.trim();
        if (!text || !this.isCallActive) return;

        this.textInput.value = '';
        this.processMessage(text);
    }

    quickSend(text) {
        if (!this.isCallActive) return;
        this.processMessage(text);
    }

    async processMessage(text) {
        if (this.isProcessing || !text) return;

        this.isProcessing = true;
        this.voiceEngine.stopListening();
        this.app.classList.remove('listening');

        this.orbStatus.textContent = 'Processing...';

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: this.sessionId,
                    message: text
                })
            });

            const data = await response.json();

            if (data.response) {
                // Dynamic typing for response
                this.typeWriter(data.response, this.responseText);

                // Clear user text so it doesn't linger
                this.textInput.value = '';

                this.orbStatus.textContent = 'Speaking...';
                this.app.classList.add('speaking');

                // Agent Speaks (Female)
                await this.voiceEngine.speak(data.response, 'female');

                this.app.classList.remove('speaking');

                // Release lock before next turn
                this.isProcessing = false;

                if (this.isCallActive && data.state !== 'completed' && data.state !== 'connecting') {
                    this.orbStatus.textContent = 'Listening...';
                    this.voiceEngine.startListening();
                } else if (data.state === 'connecting') {
                    // The new Connecting behavior
                    this.orbStatus.textContent = 'Connecting...';

                    // We can also show it in the text box as a system message if desired, or just status
                    // The user requested "msg displaying like 'connecting'"
                    // this.typeWriter("Connecting...", this.responseText); // Optional, but status is usually enough

                    setTimeout(async () => {
                        await this.voiceEngine.playRingbackTone();
                        this.endCall('Transferred to specialist');
                    }, 1000);

                } else if (data.state === 'completed') {
                    // Completed state
                    this.orbStatus.textContent = 'Conversation Complete';
                    setTimeout(() => this.endCall(), 3000);
                }
            }

        } catch (error) {
            console.error('Chat error:', error);
            this.responseText.textContent = "I'm sorry, I'm having trouble. Please try again.";
            this.isProcessing = false;

            if (this.isCallActive) {
                this.orbStatus.textContent = 'Listening...';
                this.voiceEngine.startListening();
            }
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new AirlineVoiceApp();
});
