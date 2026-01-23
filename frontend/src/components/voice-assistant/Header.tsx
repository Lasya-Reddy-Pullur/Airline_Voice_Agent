/**
 * Header Component - App branding with logo
 */

export function Header() {
    return (
        <header className="py-5 px-6 flex justify-center bg-background border-b border-border">
            <div className="flex items-center gap-3">
                {/* Logo SVG */}
                <svg className="w-[42px] h-[42px]" viewBox="0 0 48 48" fill="none">
                    <circle cx="24" cy="24" r="20" fill="url(#logoGradient)" />
                    <path d="M16 24L24 18L32 24L24 30L16 24Z" fill="white" opacity="0.9" />
                    <defs>
                        <linearGradient id="logoGradient" x1="4" y1="4" x2="44" y2="44">
                            <stop offset="0%" stopColor="#a855f7" />
                            <stop offset="100%" stopColor="#06b6d4" />
                        </linearGradient>
                    </defs>
                </svg>

                <div className="flex flex-col">
                    <span className="text-xl font-bold text-foreground tracking-tight">
                        Brilyant Airlines
                    </span>
                    <span className="text-[0.7rem] font-medium text-muted-foreground uppercase tracking-widest">
                        Voice Assistant
                    </span>
                </div>
            </div>
        </header>
    );
}
