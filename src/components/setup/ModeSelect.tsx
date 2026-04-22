import Tome from './Tome';
import { useGame } from '@/game/store';

export default function ModeSelect() {
  const { setGameMode, setPhase } = useGame();

  const Option = ({
    title,
    sub,
    icon,
    onClick,
  }: {
    title: string;
    sub: string;
    icon: string;
    onClick: () => void;
  }) => (
    <button
      onClick={onClick}
      className="relative w-full text-left p-6 rounded-sm transition-all duration-300 hover:scale-[1.02] group"
      style={{
        background: 'transparent',
        boxShadow: 'inset 0 0 0 1px hsl(var(--ink) / 0.2)',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.boxShadow =
          'inset 0 0 0 1px hsl(var(--ember) / 0.6), 0 0 24px hsl(var(--ember) / 0.25)';
        (e.currentTarget as HTMLButtonElement).style.background =
          'linear-gradient(160deg, hsl(28 30% 22% / 0.35) 0%, hsl(28 30% 16% / 0.25) 100%)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.boxShadow =
          'inset 0 0 0 1px hsl(var(--ink) / 0.2)';
        (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
      }}
    >
      <div className="flex items-baseline gap-3">
        <span className="font-rune text-ember text-xl">{icon}</span>
        <span className="font-title text-xl text-ink">{title}</span>
      </div>
      <p className="font-scribe italic text-ink/70 mt-2 leading-relaxed text-sm">{sub}</p>
    </button>
  );

  return (
    <Tome
      left={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60">CHAPTER&nbsp;&nbsp;I</p>
          <h1 className="font-title text-3xl md:text-4xl text-ink mt-3 leading-tight">
            How will you face<br />your fate tonight?
          </h1>
          <p className="font-scribe italic text-lg text-ink/70 mt-6 leading-relaxed">
            The table awaits. You may walk this road alone, with ancient voices
            as your companions — or share the burden with others who dare to sit beside you.
          </p>
          <p className="font-scribe italic text-base text-ink/50 mt-4 leading-relaxed">
            Both paths lead to Thornwall. Both paths lead to danger.
            The choice is yours alone.
          </p>
          <div className="mt-auto pt-10 flex items-center gap-3">
            <span className="font-tome text-xs tracking-[0.3em] text-ink/50">THE TABLE AWAITS</span>
            <div className="flex-1 h-px bg-ink/20" />
          </div>
        </div>
      }
      right={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60 text-right">CHOOSE YOUR PATH</p>

          <div className="flex-1 flex flex-col gap-4 justify-center">
            <Option
              icon="◈"
              title="Solo Adventure"
              sub="One soul, three ancient companions, and a Dungeon Master who knows all secrets. Face the darkness with voices that have walked these roads before."
              onClick={() => {
                setGameMode('solo');
                setPhase('solo-setup');
              }}
            />
            <Option
              icon="⬡"
              title="Shared Table"
              sub="Many souls, one fate. Gather your companions and share the burden. The Dungeon Master watches over all — but the choices are yours to make together."
              onClick={() => {
                setGameMode('multiplayer');
                setPhase('landing');
              }}
            />
          </div>

          <div className="mt-auto pt-4">
            <p className="font-scribe italic text-ink/40 text-xs text-right">
              Solo Adventure requires an internet connection for AI companions.
            </p>
          </div>
        </div>
      }
    />
  );
}
