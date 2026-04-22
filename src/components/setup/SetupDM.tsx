import Tome from './Tome';
import { useGame } from '@/game/store';

export default function SetupDM() {
  const { session, setAiDM, setPhase } = useGame();

  const Option = ({ title, sub, active, onClick }: { title: string; sub: string; active: boolean; onClick: () => void }) => (
    <button
      onClick={onClick}
      className={`relative w-full text-left p-6 rounded-sm transition-all duration-300
        ${active ? 'scale-[1.02]' : 'hover:scale-[1.01]'}`}
      style={{
        background: active
          ? 'linear-gradient(160deg, hsl(28 30% 22% / 0.35) 0%, hsl(28 30% 16% / 0.25) 100%)'
          : 'transparent',
        boxShadow: active
          ? 'inset 0 0 0 1px hsl(var(--ember) / 0.6), 0 0 24px hsl(var(--ember) / 0.25)'
          : 'inset 0 0 0 1px hsl(var(--ink) / 0.2)',
      }}
    >
      <div className="flex items-baseline justify-between">
        <span className="font-title text-xl text-ink">{title}</span>
        {active && <span className="font-rune text-ember text-sm animate-rune-pulse">◈</span>}
      </div>
      <p className="font-scribe italic text-ink/70 mt-2 leading-relaxed">{sub}</p>
    </button>
  );

  return (
    <Tome
      left={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60">CHAPTER&nbsp;&nbsp;II</p>
          <h1 className="font-title text-3xl md:text-4xl text-ink mt-3 leading-tight">
            Will a Dungeon Master join you,<br /> or shall fate decide?
          </h1>
          <p className="font-scribe italic text-lg text-ink/70 mt-6 leading-relaxed">
            The DM sits at the head of the table. Their voice shapes the world.
            Their silence is also a choice.
          </p>
          <div className="mt-auto pt-10 flex items-center gap-3">
            <button
              onClick={() => setPhase('setup-players')}
              className="font-title text-sm tracking-[0.3em] text-ink/60 hover:text-ink transition-colors"
            >
              ← BACK
            </button>
          </div>
        </div>
      }
      right={
        <div className="flex h-full flex-col gap-4">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60 text-right">CHOOSE ONE</p>
          <div className="flex-1 flex flex-col gap-4 justify-center">
            <Option
              title="A mortal hand at the helm"
              sub="One of your number shall take the DM's chair. Their voice, their world."
              active={!session.aiDM}
              onClick={() => setAiDM(false)}
            />
            <Option
              title="Let fate speak through the flame"
              sub="An ancient voice shall narrate. It remembers every dice roll, and every betrayal."
              active={session.aiDM}
              onClick={() => setAiDM(true)}
            />
          </div>
          <button
            onClick={() => setPhase('setup-code')}
            className="self-end font-title text-sm tracking-[0.3em] text-ink border-b border-ink/40 hover:border-ember hover:text-ember transition-colors pb-1"
          >
            TURN THE PAGE →
          </button>
        </div>
      }
    />
  );
}
