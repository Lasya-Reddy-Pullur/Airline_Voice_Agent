/**
 * Call Control Component - Start/End call button
 */

import { Phone, PhoneOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CallControlProps {
    isActive: boolean;
    onClick: () => void;
}

export function CallControl({ isActive, onClick }: CallControlProps) {
    return (
        <section className="pt-2">
            <Button
                onClick={onClick}
                className={cn(
                    "w-full flex items-center justify-center gap-3 py-6 px-6 rounded-[14px] text-base font-semibold transition-all duration-300",
                    isActive
                        ? "bg-gradient-to-br from-red-500 to-red-600 shadow-[0_4px_15px_rgba(220,38,38,0.4)] hover:shadow-[0_6px_20px_rgba(220,38,38,0.5)]"
                        : "bg-gradient-to-br from-purple-500 to-purple-400 shadow-[0_4px_15px_rgba(168,85,247,0.3)] hover:shadow-[0_6px_20px_rgba(168,85,247,0.4)] hover:-translate-y-0.5"
                )}
            >
                <div className="flex">
                    {isActive ? (
                        <PhoneOff className="w-[22px] h-[22px]" />
                    ) : (
                        <Phone className="w-[22px] h-[22px]" />
                    )}
                </div>
                <span>{isActive ? 'End Call' : 'Start Conversation'}</span>
            </Button>
        </section>
    );
}
