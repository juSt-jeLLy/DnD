import Tome from './Tome';
import { useGame } from '@/game/store';

const ROMAN = ['II', 'III', 'IV', 'V', 'VI'];

export default function SetupPlayers() {
  const { session, setPlayers, setPhase } = useGame();

  return (
    <Tome
      left={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60">CHAPTER&nbsp;&nbsp;I</p>
          <h1 className="font-title text-3xl md:text-4xl text-ink mt-3 leading-tight">
            How many adventurers <br /> gather tonight?
          </h1>
          <p className="font-scribe italic text-lg text-ink/70 mt-6 leading-relaxed">
            Choose the number of souls who will share this table.
            Each seat shall bear a name, a weapon, and a fate.
          </p>

          <div className="mt-auto pt-10 flex items-center gap-3">
            <span className="font-tome text-xs tracking-[0.3em] text-ink/50">INSCRIBED BY THE HOST</span>
            <div className="flex-1 h-px bg-ink/20" />
          </div>
        </div>
      }
      right={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60 text-right">CARVED IN STONE</p>

          <div className="flex-1 flex items-center justify-center">
            <div className="grid grid-cols-5 gap-3 md:gap-4">
              {ROMAN.map((r, i) => {
                const n = i + 2;
                const active = session.players === n;
                return (
                  <button
                    key={r}
                    onClick={() => setPlayers(n)}
                    className={`group relative aspect-square w-16 md:w-20 rounded-sm transition-all duration-300
                      ${active ? 'scale-110' : 'hover:scale-105'}`}
                    style={{
                      background: active
                        ? 'linear-gradient(160deg, hsl(var(--stone)) 0%, hsl(30 12% 14%) 100%)'
                        : 'linear-gradient(160deg, hsl(34 14% 68%) 0%, hsl(32 10% 48%) 100%)',
                      boxShadow: active
                        ? '0 0 30px hsl(var(--candle) / 0.5), inset 0 0 0 1px hsl(var(--candle) / 0.6)'
                        : 'inset 0 0 0 1px hsl(28 20% 28% / 0.5), 0 4px 10px hsl(0 0% 0% / 0.3)',
                    }}
                  >
                    <span
                      className={`font-title text-2xl md:text-3xl ${active ? 'text-candle animate-rune-pulse' : 'text-ink/70'}`}
                      style={{ textShadow: active ? '0 0 12px hsl(var(--candle) / 0.7)' : 'inset 0 1px 0 hsl(0 0% 100% / 0.2)' }}
                    >
                      {r}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => setPhase('setup-dm')}
            className="mt-8 self-end font-title text-sm tracking-[0.3em] text-ink border-b border-ink/40 hover:border-ember hover:text-ember transition-colors pb-1"
          >
            TURN THE PAGE →
          </button>
        </div>
      }
    />
  );
}
