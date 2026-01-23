/**
 * Response Card Component - Displays AI responses with icon
 */

import { MessageCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface ResponseCardProps {
    text: string;
}

export function ResponseCard({ text }: ResponseCardProps) {
    return (
        <section className="px-0">
            <Card className="border border-border shadow-sm">
                <CardContent className="flex items-start gap-4 p-5">
                    <div className="flex-shrink-0 w-9 h-9 rounded-[10px] bg-gradient-to-br from-purple-400 to-cyan-500 flex items-center justify-center text-white">
                        <MessageCircle className="w-[18px] h-[18px]" />
                    </div>
                    <p className="flex-1 text-[0.95rem] leading-relaxed text-foreground">
                        {text}
                    </p>
                </CardContent>
            </Card>
        </section>
    );
}
