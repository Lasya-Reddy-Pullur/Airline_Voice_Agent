/**
 * Voice Orb Component - Animated gradient orb for voice interaction
 */

import { cn } from '@/lib/utils';

interface VoiceOrbProps {
    status: string;
    isActive: boolean;
    isListening: boolean;
    isSpeaking: boolean;
    onClick: () => void;
}

export function VoiceOrb({
    status,
    isActive,
    isListening,
    isSpeaking,
    onClick
}: VoiceOrbProps) {
    return (
        <section className="flex flex-col items-center py-8">
            <div
                className={cn(
                    "relative w-[220px] h-[220px] flex items-center justify-center cursor-pointer group",
                    isActive && "animate-pulse-glow"
                )}
                onClick={onClick}
                role="button"
                tabIndex={0}
                aria-label="Voice activation orb"
                onKeyDown={(e) => e.key === 'Enter' && onClick()}
            >
                {/* Outer glow layers */}
                <div
                    className={cn(
                        "absolute rounded-full pointer-events-none w-[220px] h-[220px]",
                        "bg-[radial-gradient(circle,rgba(167,139,250,0.15)_0%,rgba(167,139,250,0.08)_40%,transparent_70%)]",
                        "blur-[20px] animate-breathe",
                        isActive && "animate-active-breathe"
                    )}
                />
                <div
                    className={cn(
                        "absolute rounded-full pointer-events-none w-[160px] h-[160px]",
                        "bg-[radial-gradient(circle,rgba(139,92,246,0.3)_0%,rgba(139,92,246,0.15)_50%,transparent_70%)]",
                        "blur-[15px] animate-breathe delay-500",
                        isActive && "animate-active-breathe"
                    )}
                />
                <div
                    className={cn(
                        "absolute rounded-full pointer-events-none w-[120px] h-[120px]",
                        "bg-[radial-gradient(circle,rgba(34,211,238,0.4)_0%,rgba(6,182,212,0.2)_50%,transparent_70%)]",
                        "blur-[10px] animate-breathe delay-1000",
                        isActive && "animate-active-breathe"
                    )}
                />

                {/* Core orb */}
                <div
                    className={cn(
                        "relative w-[100px] h-[100px] rounded-full transition-transform duration-300",
                        "bg-[radial-gradient(circle_at_40%_40%,rgba(255,255,255,0.95)_0%,rgba(34,211,238,0.9)_25%,rgba(6,182,212,0.85)_40%,rgba(139,92,246,0.8)_60%,rgba(168,85,247,0.7)_80%,rgba(167,139,250,0.5)_100%)]",
                        "shadow-[0_0_60px_rgba(6,182,212,0.4),0_0_100px_rgba(139,92,246,0.2),inset_0_0_30px_rgba(255,255,255,0.4)]",
                        "group-hover:scale-105",
                        isActive && "animate-orb-pulse",
                        isSpeaking && "animate-orb-speak",
                        isListening && "shadow-[0_0_80px_rgba(6,182,212,0.6),0_0_120px_rgba(139,92,246,0.35),inset_0_0_40px_rgba(255,255,255,0.5)]"
                    )}
                >
                    {/* Shine effect */}
                    <div
                        className="absolute top-[15%] left-[25%] w-[35%] h-[25%] rounded-full blur-[3px]"
                        style={{
                            background: 'radial-gradient(ellipse, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.4) 50%, transparent 100%)'
                        }}
                    />
                </div>
            </div>

            <p className="mt-6 text-sm font-medium text-muted-foreground transition-colors duration-300">
                {status}
            </p>
        </section>
    );
}
