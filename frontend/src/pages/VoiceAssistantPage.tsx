/**
 * Voice Assistant Page - Main page component integrating all voice assistant features
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { Header, VoiceOrb, ResponseCard, InputSection, CallControl } from '@/components/voice-assistant';
import { useVoiceEngine } from '@/hooks/useVoiceEngine';
import { sendChatMessage } from '@/services/api';

type AppState = 'idle' | 'active' | 'listening' | 'speaking' | 'processing';

// Define the return type of useVoiceEngine
type VoiceEngineReturn = ReturnType<typeof useVoiceEngine>;

export function VoiceAssistantPage() {
    const [appState, setAppState] = useState<AppState>('idle');
    const [responseText, setResponseText] = useState('Click the orb to start a conversation');
    const [orbStatus, setOrbStatus] = useState('Tap to start');
    const [inputValue, setInputValue] = useState('');
    const [sessionId, setSessionId] = useState<string | null>(null);

    const isCallActiveRef = useRef(false);
    const isProcessingRef = useRef(false);
    const typewriterRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const processMessageRef = useRef<((text: string) => Promise<void>) | null>(null);

    // Voice engine instance ref
    const voiceEngineRef = useRef<VoiceEngineReturn | null>(null);

    const onVoiceResult = useCallback((text: string, isFinal: boolean) => {
        if (isFinal && text.trim() && isCallActiveRef.current) {
            processMessageRef.current?.(text.trim());
        } else if (!isFinal) {
            setInputValue(text);
            setOrbStatus('Listening...');
        }
    }, []);

    const onVoiceStart = useCallback(() => {
        setAppState('listening');
        setOrbStatus('Listening...');
    }, []);

    const onVoiceEnd = useCallback(() => {
        setAppState(prev => prev === 'listening' ? 'active' : prev);

        // Auto-restart listening if call is active
        if (isCallActiveRef.current && !isProcessingRef.current && !voiceEngineRef.current?.isSpeaking) {
            setTimeout(() => {
                if (isCallActiveRef.current && !isProcessingRef.current) {
                    voiceEngineRef.current?.startListening();
                }
            }, 300);
        }
    }, []);

    const onVoiceError = useCallback((error: string) => {
        if (error === 'no-speech' && isCallActiveRef.current && !isProcessingRef.current) {
            voiceEngineRef.current?.startListening();
        }
    }, []);

    const voiceEngine = useVoiceEngine({
        onResult: onVoiceResult,
        onStart: onVoiceStart,
        onEnd: onVoiceEnd,
        onError: onVoiceError,
    });

    // Keep voice engine ref updated
    useEffect(() => {
        voiceEngineRef.current = voiceEngine;
    }, [voiceEngine]);

    // Cleanup typewriter on unmount
    useEffect(() => {
        return () => {
            if (typewriterRef.current) {
                clearInterval(typewriterRef.current);
            }
        };
    }, []);

    const generateSessionId = () => {
        return 'session_' + Date.now();
    };

    const typeWriter = (text: string, callback?: () => void) => {
        if (typewriterRef.current) {
            clearInterval(typewriterRef.current);
        }

        setResponseText('');
        let i = 0;
        const speed = 50;

        typewriterRef.current = setInterval(() => {
            if (i < text.length) {
                setResponseText(prev => prev + text.charAt(i));
                i++;
            } else {
                if (typewriterRef.current) {
                    clearInterval(typewriterRef.current);
                }
                callback?.();
            }
        }, speed);
    };

    const endCall = useCallback((statusMsg?: string) => {
        isCallActiveRef.current = false;
        isProcessingRef.current = false;
        setSessionId(null);

        voiceEngineRef.current?.stopListening();
        voiceEngineRef.current?.stopSpeaking();

        setAppState('idle');

        const finalMsg = statusMsg || 'Call ended';
        setOrbStatus(finalMsg);
        setResponseText(finalMsg);

        setTimeout(() => {
            if (!isCallActiveRef.current) {
                setOrbStatus('Tap to start');
                setResponseText('Click the orb to start a conversation');
            }
        }, 2000);
    }, []);

    const processMessage = useCallback(async (text: string) => {
        if (isProcessingRef.current || !text || !sessionId) return;

        isProcessingRef.current = true;
        voiceEngineRef.current?.stopListening();
        setAppState('processing');
        setOrbStatus('Processing...');

        try {
            const data = await sendChatMessage(sessionId, text);

            if (data.response) {
                typeWriter(data.response);
                setInputValue('');
                setOrbStatus('Speaking...');
                setAppState('speaking');

                await voiceEngineRef.current?.speak(data.response, 'female');

                setAppState('active');
                isProcessingRef.current = false;

                if (isCallActiveRef.current && data.state !== 'completed' && data.state !== 'connecting') {
                    setOrbStatus('Listening...');
                    voiceEngineRef.current?.startListening();
                } else if (data.state === 'connecting') {
                    setOrbStatus('Connecting...');
                    setTimeout(async () => {
                        await voiceEngineRef.current?.playRingbackTone();
                        endCall('Transferred to specialist');
                    }, 1000);
                } else if (data.state === 'completed') {
                    setOrbStatus('Conversation Complete');
                    setTimeout(() => endCall(), 3000);
                }
            }
        } catch (error) {
            console.error('Chat error:', error);
            setResponseText("I'm sorry, I'm having trouble. Please try again.");
            isProcessingRef.current = false;

            if (isCallActiveRef.current) {
                setOrbStatus('Listening...');
                voiceEngineRef.current?.startListening();
            }
        }
    }, [sessionId, endCall]);

    // Keep processMessage ref updated
    useEffect(() => {
        processMessageRef.current = processMessage;
    }, [processMessage]);

    const startCall = useCallback(async () => {
        isCallActiveRef.current = true;
        isProcessingRef.current = true;
        const newSessionId = generateSessionId();
        setSessionId(newSessionId);

        setAppState('active');
        setOrbStatus('Connecting...');
        setInputValue('');

        try {
            // Play ringback and fetch in parallel
            const [, data] = await Promise.all([
                voiceEngineRef.current?.playRingbackTone(),
                sendChatMessage(newSessionId, undefined, true)
            ]);

            typeWriter(data.response);
            setOrbStatus('Speaking...');
            setAppState('speaking');
            setInputValue('');

            await voiceEngineRef.current?.speak(data.response, 'female');

            setAppState('active');
            isProcessingRef.current = false;

            if (isCallActiveRef.current) {
                setOrbStatus('Listening...');
                voiceEngineRef.current?.startListening();
            }
        } catch (error) {
            console.error('Start error:', error);
            const fallback = "Hello, welcome to Brilyant Airlines. How may I help you?";
            typeWriter(fallback);

            await voiceEngineRef.current?.speak(fallback, 'female');
            isProcessingRef.current = false;

            if (isCallActiveRef.current) {
                setOrbStatus('Listening...');
                voiceEngineRef.current?.startListening();
            }
        }
    }, []);

    const toggleCall = useCallback(() => {
        if (isCallActiveRef.current) {
            endCall();
        } else {
            startCall();
        }
    }, [endCall, startCall]);

    const handleSendText = useCallback(() => {
        const text = inputValue.trim();
        if (!text || !isCallActiveRef.current) return;

        setInputValue('');
        processMessage(text);
    }, [inputValue, processMessage]);

    const handleMicDown = useCallback(() => {
        if (!isCallActiveRef.current || isProcessingRef.current) return;
        voiceEngineRef.current?.stopSpeaking();
        voiceEngineRef.current?.startListening();
    }, []);

    const handleMicUp = useCallback(() => {
        // Silence detector handles this
    }, []);

    const handleOrbClick = useCallback(() => {
        if (!isCallActiveRef.current) {
            toggleCall();
        }
    }, [toggleCall]);

    const isActive = appState !== 'idle';
    const isListening = appState === 'listening' || voiceEngine.isListening;
    const isSpeaking = appState === 'speaking' || voiceEngine.isSpeaking;

    return (
        <div className="min-h-screen flex flex-col max-w-[480px] mx-auto bg-background relative">
            <Header />

            <main className="flex-1 flex flex-col p-6 gap-8">
                <VoiceOrb
                    status={orbStatus}
                    isActive={isActive}
                    isListening={isListening}
                    isSpeaking={isSpeaking}
                    onClick={handleOrbClick}
                />

                <ResponseCard text={responseText} />

                <InputSection
                    isActive={isActive}
                    isListening={isListening}
                    value={inputValue}
                    onChange={setInputValue}
                    onSend={handleSendText}
                    onMicDown={handleMicDown}
                    onMicUp={handleMicUp}
                />

                <CallControl
                    isActive={isActive}
                    onClick={toggleCall}
                />
            </main>
        </div>
    );
}
