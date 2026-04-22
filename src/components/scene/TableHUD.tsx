import { useGame } from '@/game/store';
import { CLASS_BY_ID } from '@/game/types';

export default function TableHUD() {
  const { session, activeSeat, setMySeat, advanceTurn, triggerEvent, sceneEvent, setPhase } = useGame();
  const mySeat = session.mySeat;
  const me = session.seats[mySeat];
  const active = session.seats[activeSeat];
  const isMyTurn = activeSeat === mySeat;

  return (
    <>
      {/* Top bar — session info */}
      <div className="absolute top-0 left-0 right-0 p-5 flex items-start justify-between pointer-events-none z-10">
        <div className="flex items-center gap-4 pointer-events-auto">
          <span className="font-tome text-[10px] tracking-[0.4em] text-parchment/60">THE TABLE</span>
          <span className="font-title text-base text-candle animate-rune-pulse" style={{ textShadow: '0 0 10px hsl(var(--candle) / 0.5)' }}>
            {session.code}
          </span>
        </div>

        <button
          onClick={() => setPhase('landing')}
          className="pointer-events-auto font-tome text-[10px] tracking-[0.4em] text-parchment/50 hover:text-ember transition-colors"
        >
          ✕ LEAVE TABLE
        </button>
      </div>

      {/* Bottom left — whose turn + me info */}
      <div className="absolute bottom-5 left-5 pointer-events-none z-10 space-y-2">
        <div className="font-tome text-[10px] tracking-[0.4em] text-parchment/50">ACTIVE</div>
        <div className="font-title text-lg text-candle" style={{ textShadow: '0 0 10px hsl(var(--candle) / 0.4)' }}>
          {active?.claimed ? active.charName : `Seat ${activeSeat + 1}`}
          <span className="font-scribe italic text-parchment/60 text-sm ml-2">
            {active?.className ? `— the ${CLASS_BY_ID[active.className].name}` : ''}
          </span>
        </div>
        {isMyTurn && (
          <div className="font-rune text-xs text-rune animate-rune-pulse">◈ IT IS YOUR TURN — SPEAK YOUR ACTION</div>
        )}
      </div>

      {/* Bottom right — controls */}
      <div className="absolute bottom-5 right-5 pointer-events-auto z-10 flex flex-col gap-2 items-end">
        <div className="font-tome text-[10px] tracking-[0.4em] text-parchment/50">YOU</div>
        <div className="font-title text-sm text-parchment">
          {me?.claimed ? me.charName : `Seat ${mySeat + 1}`}
          <span className="font-scribe italic text-parchment/60 ml-2">
            {me?.className ? `— ${CLASS_BY_ID[me.className].name}` : ''}
          </span>
        </div>

        {/* Seat switcher */}
        <div className="mt-2 flex gap-1">
          {session.seats.map((s) => (
            <button
              key={s.index}
              onClick={() => setMySeat(s.index)}
              title={s.charName || `Seat ${s.index + 1}`}
              className="w-7 h-7 flex items-center justify-center rounded-sm font-title text-xs transition-all"
              style={{
                background: mySeat === s.index ? 'hsl(var(--candle) / 0.2)' : 'hsl(28 20% 10% / 0.6)',
                color: mySeat === s.index ? 'hsl(var(--candle))' : 'hsl(var(--parchment) / 0.6)',
                boxShadow: mySeat === s.index
                  ? '0 0 10px hsl(var(--candle) / 0.5), inset 0 0 0 1px hsl(var(--candle) / 0.7)'
                  : 'inset 0 0 0 1px hsl(var(--border))',
              }}
            >
              {s.index + 1}
            </button>
          ))}
        </div>

        <div className="mt-2 flex gap-2 flex-wrap justify-end max-w-xs">
          <HudBtn onClick={advanceTurn}>PASS TURN →</HudBtn>
          <HudBtn
            onClick={() => triggerEvent('fireball')}
            accent="ember"
            disabled={sceneEvent !== 'idle'}
          >
            ✦ FIREBALL
          </HudBtn>
          <HudBtn
            onClick={() => triggerEvent('betrayal')}
            accent="blood"
            disabled={sceneEvent !== 'idle'}
          >
            ☠ BETRAY
          </HudBtn>
        </div>

        <p className="font-scribe italic text-parchment/40 text-xs mt-1 text-right max-w-[260px]">
          Move your mouse to look around the table. Switch seats to see each perspective.
        </p>
      </div>
    </>
  );
}

function HudBtn({ children, onClick, accent, disabled }: { children: React.ReactNode; onClick: () => void; accent?: 'ember' | 'blood'; disabled?: boolean }) {
  const color =
    accent === 'ember' ? 'hsl(var(--ember))' :
    accent === 'blood' ? 'hsl(var(--blood))' :
    'hsl(var(--candle))';
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="font-title text-[11px] tracking-[0.3em] px-3 py-1.5 rounded-sm transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:scale-[1.04]"
      style={{
        color,
        background: 'hsl(28 20% 8% / 0.7)',
        boxShadow: `inset 0 0 0 1px ${color}66, 0 0 14px ${color}22`,
      }}
    >
      {children}
    </button>
  );
}
