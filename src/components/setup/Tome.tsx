import { ReactNode } from 'react';

/** Wraps form pages in an opening-tome layout (two parchment pages). */
export default function Tome({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-background vignette flex items-center justify-center p-6">
      {/* ambient candle aura behind the tome */}
      <div className="pointer-events-none absolute inset-0"
           style={{ background: 'radial-gradient(ellipse at 50% 45%, hsl(var(--candle) / 0.18) 0%, transparent 55%)' }} />

      <div className="relative animate-tome-open" style={{ width: 'min(1100px, 96vw)', aspectRatio: '1.55 / 1' }}>
        {/* Spine */}
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-6 z-20 pointer-events-none"
             style={{ background: 'linear-gradient(90deg, transparent 0%, hsl(24 28% 8% / 0.85) 40%, hsl(20 24% 5%) 50%, hsl(24 28% 8% / 0.85) 60%, transparent 100%)' }} />

        {/* Pages */}
        <div className="absolute inset-0 grid grid-cols-2 shadow-tome rounded-[4px] overflow-hidden"
             style={{ background: 'var(--gradient-tome)', boxShadow: 'var(--shadow-tome)' }}>
          <div className="parchment relative p-10 md:p-14 overflow-auto">
            {left}
          </div>
          <div className="parchment relative p-10 md:p-14 overflow-auto">
            {right}
          </div>
        </div>

        {/* Corner brass */}
        {['top-0 left-0', 'top-0 right-0', 'bottom-0 left-0', 'bottom-0 right-0'].map((pos) => (
          <div key={pos}
               className={`absolute ${pos} w-8 h-8 border-2 border-ember/60 m-1 rounded-[2px] pointer-events-none z-10`}
               style={{ background: 'linear-gradient(135deg, hsl(var(--candle) / 0.4), hsl(var(--ember) / 0.3))' }} />
        ))}
      </div>
    </div>
  );
}
