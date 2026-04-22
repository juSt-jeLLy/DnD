import { useState } from 'react';
import Tome from './Tome';
import { useGame } from '@/game/store';
import { CLASSES, CLASS_BY_ID, type CharacterClass } from '@/game/types';
import { agentManager } from '@/game/agentManager';

export default function Seating() {
  const { session, claimSeat, unclaimSeat, setMySeat, setPhase, registerDmAgent, appendChat } = useGame();
  const [activeSeat, setActiveSeat] = useState<number>(0);
  const [name, setName] = useState('');
  const [cls, setCls] = useState<CharacterClass>('wizard');

  const seat = session.seats[activeSeat];
  const allClaimed = session.seats.every((s) => s.claimed);

  const handleClaim = () => {
    if (!name.trim()) return;
    claimSeat(activeSeat, cls, name.trim());
    // jump to next unclaimed
    const next = session.seats.find((s) => s.index !== activeSeat && !s.claimed);
    if (next) setActiveSeat(next.index);
    setName('');
  };

  const enter = async () => {
    setMySeat(0);

    // Init DM agent for multiplayer if aiDM is enabled
    if (session.aiDM) {
      try {
        const { dmAgentId } = await agentManager.initMultiplayerSession();
        registerDmAgent(dmAgentId);
        agentManager.setCallbacks(
          (entry) => appendChat(entry),
          (err) => console.warn('DM agent error:', err),
        );
      } catch (err) {
        console.warn('Failed to init DM agent:', err);
      }
    }

    setPhase('entering');
    setTimeout(() => setPhase('table'), 1800);
  };

  return (
    <Tome
      left={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60">CHAPTER&nbsp;&nbsp;IV</p>
          <h1 className="font-title text-3xl md:text-4xl text-ink mt-3 leading-tight">Claim your seat</h1>
          <p className="font-scribe italic text-lg text-ink/70 mt-4 leading-relaxed">
            Six chairs await. Touch one, name your soul, choose your craft.
          </p>

          {/* Miniature table with seats */}
          <div className="mt-8 relative mx-auto" style={{ width: 320, height: 220 }}>
            {/* table */}
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[40%/50%]"
              style={{
                width: 200, height: 110,
                background: 'radial-gradient(ellipse at 50% 40%, hsl(28 22% 18%) 0%, hsl(22 24% 10%) 80%)',
                boxShadow: 'inset 0 0 30px hsl(0 0% 0% / 0.6), 0 8px 20px hsl(0 0% 0% / 0.5)',
              }}
            />
            {/* center candle */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
              <div className="relative">
                <div className="candle-flame" style={{ transform: 'scale(0.55)' }} />
              </div>
            </div>

            {/* chairs arranged in arc */}
            {session.seats.map((s, i) => {
              const n = session.seats.length;
              // Arc across the front half
              const angle = (Math.PI * (i / Math.max(n - 1, 1))) * 0.8 + Math.PI * 0.1;
              const x = 160 + Math.cos(Math.PI - angle) * 140;
              const y = 110 + Math.sin(Math.PI - angle) * 75 + 20;
              const claimed = s.claimed;
              const active = i === activeSeat;
              return (
                <button
                  key={i}
                  onClick={() => {
                    setActiveSeat(i);
                    if (s.claimed && s.className) { setCls(s.className); setName(s.charName || ''); }
                    else { setName(''); }
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 group"
                  style={{ left: x, top: y }}
                >
                  <span className="font-tome text-[10px] tracking-[0.2em] text-ink/70 whitespace-nowrap max-w-[90px] truncate">
                    {s.charName || `· seat ${i + 1} ·`}
                  </span>
                  <div
                    className="w-7 h-8 rounded-t-sm transition-all duration-300"
                    style={{
                      background: claimed
                        ? `linear-gradient(180deg, ${CLASS_BY_ID[s.className!].accentHex} 0%, hsl(24 28% 14%) 80%)`
                        : 'linear-gradient(180deg, hsl(28 20% 24%) 0%, hsl(24 24% 12%) 80%)',
                      boxShadow: active
                        ? '0 0 14px hsl(var(--candle) / 0.8), inset 0 0 0 1px hsl(var(--candle))'
                        : claimed
                        ? `0 0 10px ${CLASS_BY_ID[s.className!].accentHex}55`
                        : 'inset 0 0 0 1px hsl(28 20% 30%)',
                    }}
                  />
                </button>
              );
            })}
          </div>

          <div className="mt-6 text-center font-scribe italic text-ink/60 text-sm">
            {session.seats.filter((s) => s.claimed).length} of {session.seats.length} seats claimed
          </div>

          <div className="mt-auto pt-6">
            <button
              onClick={() => setPhase('setup-code')}
              className="font-title text-sm tracking-[0.3em] text-ink/60 hover:text-ink transition-colors"
            >
              ← BACK
            </button>
          </div>
        </div>
      }
      right={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60 text-right">
            SEAT {['I', 'II', 'III', 'IV', 'V', 'VI'][activeSeat]}
          </p>

          {/* Name input */}
          <div className="mt-4">
            <label className="font-tome text-[11px] tracking-[0.3em] text-ink/60 block mb-1">NAME CARVED INTO THE CHAIR</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Kael of the Ember..."
              className="w-full bg-transparent border-b-2 border-ink/30 focus:border-ember outline-none font-scribe italic text-2xl text-ink placeholder-ink/30 py-1 transition-colors"
              maxLength={24}
            />
          </div>

          {/* Class picker */}
          <div className="mt-6">
            <label className="font-tome text-[11px] tracking-[0.3em] text-ink/60 block mb-2">CRAFT</label>
            <div className="grid grid-cols-3 gap-2">
              {CLASSES.map((c) => {
                const active = cls === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setCls(c.id)}
                    className={`px-2 py-2 rounded-sm transition-all text-center ${active ? 'scale-[1.03]' : 'hover:scale-[1.01]'}`}
                    style={{
                      background: active
                        ? 'linear-gradient(160deg, hsl(28 30% 22% / 0.4), hsl(28 30% 14% / 0.3))'
                        : 'transparent',
                      boxShadow: active
                        ? `inset 0 0 0 1px ${c.accentHex}aa, 0 0 14px ${c.accentHex}44`
                        : 'inset 0 0 0 1px hsl(var(--ink) / 0.2)',
                    }}
                  >
                    <span className="font-title text-sm text-ink block">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected class details */}
          <div className="mt-5 p-4 rounded-sm relative" style={{ boxShadow: 'inset 0 0 0 1px hsl(var(--ink) / 0.2)' }}>
            <div className="flex items-center gap-2 mb-2">
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ background: CLASS_BY_ID[cls].accentHex, boxShadow: `0 0 8px ${CLASS_BY_ID[cls].accentHex}` }}
              />
              <span className="font-title text-base text-ink">{CLASS_BY_ID[cls].name}</span>
              <span className="font-scribe italic text-ink/50 text-sm">— {CLASS_BY_ID[cls].weapon}</span>
            </div>
            <p className="font-scribe italic text-ink/70 text-sm leading-relaxed">"{CLASS_BY_ID[cls].voice}"</p>
            <p className="font-tome text-[11px] tracking-[0.15em] text-ember/90 mt-2">{CLASS_BY_ID[cls].ability}</p>
          </div>

          {/* Actions */}
          <div className="mt-auto pt-6 flex items-center justify-between gap-3">
            {seat.claimed ? (
              <button
                onClick={() => unclaimSeat(activeSeat)}
                className="font-title text-xs tracking-[0.3em] text-ink/60 hover:text-blood transition-colors"
              >
                UNCLAIM
              </button>
            ) : <span />}

            <div className="flex items-center gap-4">
              <button
                onClick={handleClaim}
                disabled={!name.trim()}
                className="font-title text-sm tracking-[0.3em] text-ink border-b border-ink/40 hover:border-ember hover:text-ember transition-colors pb-1 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {seat.claimed ? 'RECARVE' : 'CLAIM SEAT'}
              </button>
              <button
                onClick={enter}
                disabled={!allClaimed}
                className="font-title text-sm tracking-[0.3em] text-candle border-b border-candle/60 hover:border-candle pb-1 disabled:opacity-20 disabled:cursor-not-allowed"
                style={{ textShadow: allClaimed ? '0 0 10px hsl(var(--candle) / 0.5)' : 'none' }}
              >
                ENTER THE TAVERN →
              </button>
            </div>
          </div>
        </div>
      }
    />
  );
}
