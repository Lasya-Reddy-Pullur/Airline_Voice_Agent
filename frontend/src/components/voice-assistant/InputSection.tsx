/**
 * Input Section Component - Text input with mic and send buttons
 */

import { Mic, Send } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface InputSectionProps {
    isActive: boolean;
    isListening: boolean;
    value: string;
    onChange: (value: string) => void;
    onSend: () => void;
    onMicDown: () => void;
    onMicUp: () => void;
}

export function InputSection({
    isActive,
    isListening,
    value,
    onChange,
    onSend,
    onMicDown,
    onMicUp,
}: InputSectionProps) {
    if (!isActive) return null;

    const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && value.trim()) {
            e.preventDefault();
            onSend();
        }
    };

    return (
        <section className="block">
            <div className="flex gap-2 p-2 bg-card border border-border rounded-[14px]">
                <Input
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyUp={handleKeyPress}
                    placeholder="Type your message..."
                    className="flex-1 border-none bg-transparent text-[0.95rem] focus-visible:ring-0 focus-visible:ring-offset-0"
                    autoComplete="off"
                />
                <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                        "w-[46px] h-[46px] rounded-[12px] transition-all duration-200",
                        "bg-muted text-muted-foreground hover:bg-purple-400 hover:text-white",
                        isListening && "bg-cyan-500 text-white animate-mic-pulse"
                    )}
                    onMouseDown={onMicDown}
                    onMouseUp={onMicUp}
                    onMouseLeave={onMicUp}
                    title="Hold to speak"
                >
                    <Mic className="w-5 h-5" />
                </Button>
                <Button
                    variant="default"
                    size="icon"
                    className="w-[46px] h-[46px] rounded-[12px] bg-gradient-to-br from-purple-500 to-cyan-500 hover:scale-105 transition-transform"
                    onClick={onSend}
                    title="Send"
                >
                    <Send className="w-5 h-5" />
                </Button>
            </div>
        </section>
    );
}
