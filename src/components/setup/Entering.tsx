import { useEffect, useState } from 'react';

/** Quick "the door opens" wipe before entering the 3D scene. */
export default function Entering() {
  const [open, setOpen] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOpen(true), 120); return () => clearTimeout(t); }, []);

  return (
    <div className="absolute inset-0 bg-background flex items-center justify-center pointer-events-none z-50">
      <div className="absolute inset-0 overflow-hidden">
        {/* Two door halves */}
        <div
          className="absolute top-0 bottom-0 w-1/2 left-0 transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,0.61,0.36,1)]"
          style={{
            transform: open ? 'translateX(-100%)' : 'translateX(0)',
            background: 'linear-gradient(90deg, hsl(22 28% 8%) 0%, hsl(26 30% 14%) 85%, hsl(30 26% 22%) 100%)',
            boxShadow: 'inset -12px 0 40px hsl(0 0% 0% / 0.8)',
          }}
        />
        <div
          className="absolute top-0 bottom-0 w-1/2 right-0 transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,0.61,0.36,1)]"
          style={{
            transform: open ? 'translateX(100%)' : 'translateX(0)',
            background: 'linear-gradient(270deg, hsl(22 28% 8%) 0%, hsl(26 30% 14%) 85%, hsl(30 26% 22%) 100%)',
            boxShadow: 'inset 12px 0 40px hsl(0 0% 0% / 0.8)',
          }}
        />
      </div>
      <p className="relative font-tome tracking-[0.5em] text-ember/80 text-sm animate-rune-pulse">ENTER</p>
    </div>
  );
}
