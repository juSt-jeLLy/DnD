import { useEffect, useState } from 'react';
import { useGame } from '@/game/store';

/** Dark screen → candle ignites → tome opens → phase advances */
export default function Landing() {
  const setPhase = useGame((s) => s.setPhase);
  const [stage, setStage] = useState<'dark' | 'candle' | 'tome'>('dark');

  useEffect(() => {
    const t1 = setTimeout(() => setStage('candle'), 500);
    const t2 = setTimeout(() => setStage('tome'), 2400);
    const t3 = setTimeout(() => setPhase('setup-players'), 3800);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [setPhase]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-background vignette flex items-center justify-center">
      {/* Candle */}
      <div className="relative flex flex-col items-center" style={{ transform: 'translateY(-2vh)' }}>
        {stage !== 'dark' && (
          <>
            <div className="animate-ignite">
              <div className="candle-flame" />
            </div>
            <div className="mt-1 w-3 h-20 rounded-[2px]"
                 style={{ background: 'linear-gradient(180deg, hsl(38 40% 82%) 0%, hsl(36 30% 62%) 60%, hsl(30 24% 34%) 100%)' }} />
            <div className="w-14 h-2 rounded-full -mt-0.5"
                 style={{ background: 'radial-gradient(ellipse, hsl(30 30% 40%) 0%, hsl(24 24% 18%) 70%, transparent 100%)' }} />
          </>
        )}

        {/* Candle aura */}
        {stage !== 'dark' && (
          <div
            className="pointer-events-none absolute -inset-[400px] animate-slow-fade"
            style={{
              background: 'var(--gradient-candle)',
              opacity: stage === 'tome' ? 0.4 : 0.8,
              transition: 'opacity 1.2s ease',
            }}
          />
        )}

        {stage === 'tome' && (
          <p className="absolute -bottom-24 font-title text-sm tracking-[0.4em] text-parchment/70 animate-fade-up">
            THE&nbsp;&nbsp;TABLE
          </p>
        )}
      </div>
    </div>
  );
}
