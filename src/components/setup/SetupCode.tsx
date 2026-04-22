import Tome from './Tome';
import { useGame } from '@/game/store';
import { useEffect, useState } from 'react';

// Glowing runes that "translate" into the code
const RUNE_GLYPHS = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ', 'ᛇ', 'ᛈ', 'ᛉ', 'ᛊ', 'ᛏ', 'ᛒ', 'ᛖ', 'ᛗ', 'ᛚ'];

export default function SetupCode() {
  const { session, regenerateCode, setPhase } = useGame();
  const [translated, setTranslated] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setTranslated(true), 1600);
    return () => clearTimeout(t);
  }, [session.code]);

  const display = translated
    ? session.code.split('')
    : session.code.split('').map((_, i) => RUNE_GLYPHS[(i * 7 + session.code.charCodeAt(0)) % RUNE_GLYPHS.length]);

  return (
    <Tome
      left={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60">CHAPTER&nbsp;&nbsp;III</p>
          <h1 className="font-title text-3xl md:text-4xl text-ink mt-3 leading-tight">The Sigil of Summoning</h1>
          <p className="font-scribe italic text-lg text-ink/70 mt-6 leading-relaxed">
            Speak these letters aloud, or scratch them onto parchment, and send them
            to those you would seat at your table. The runes translate themselves.
          </p>
          <div className="mt-8 text-sm text-ink/60">
            <p><span className="font-tome tracking-[0.2em]">ADVENTURERS:</span> <span className="font-title text-ink">{session.players}</span></p>
            <p className="mt-1"><span className="font-tome tracking-[0.2em]">DM:</span> <span className="font-title text-ink">{session.aiDM ? 'The ancient voice' : 'A mortal hand'}</span></p>
          </div>
          <div className="mt-auto pt-10">
            <button
              onClick={() => setPhase('setup-dm')}
              className="font-title text-sm tracking-[0.3em] text-ink/60 hover:text-ink transition-colors"
            >
              ← BACK
            </button>
          </div>
        </div>
      }
      right={
        <div className="flex h-full flex-col items-center justify-center text-center gap-8">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60">THE SIGIL</p>

          <div className="flex gap-3 md:gap-5">
            {display.map((ch, i) => (
              <div
                key={i}
                className="w-16 h-20 md:w-20 md:h-24 flex items-center justify-center rounded-sm"
                style={{
                  background: 'linear-gradient(160deg, hsl(28 20% 10% / 0.55), hsl(28 20% 6% / 0.8))',
                  boxShadow: 'inset 0 0 0 1px hsl(var(--candle) / 0.4), 0 0 28px hsl(var(--candle) / 0.2)',
                }}
              >
                <span
                  className={`${translated ? 'font-title text-4xl md:text-5xl text-candle' : 'font-rune text-4xl md:text-5xl text-rune'} animate-rune-pulse`}
                  style={{ transition: 'all 0.6s ease' }}
                >
                  {ch}
                </span>
              </div>
            ))}
          </div>

          <p className="font-scribe italic text-ink/60 min-h-[1.5em]">
            {translated ? 'The runes settle. The code is spoken.' : 'The runes still shift...'}
          </p>

          <div className="flex gap-6 items-center">
            <button
              onClick={() => { regenerateCode(); setTranslated(false); }}
              className="font-title text-xs tracking-[0.3em] text-ink/60 hover:text-ember transition-colors"
            >
              ↻ RECAST
            </button>
            <button
              onClick={() => setPhase('seating')}
              className="font-title text-sm tracking-[0.3em] text-ink border-b border-ink/40 hover:border-ember hover:text-ember transition-colors pb-1"
            >
              TAKE YOUR SEATS →
            </button>
          </div>
        </div>
      }
    />
  );
}
