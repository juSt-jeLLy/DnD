import { useState } from 'react';
import Tome from './Tome';
import { useGame } from '@/game/store';
import { CLASSES, CLASS_BY_ID, type CharacterClass } from '@/game/types';
import { assignAgentClasses, AGENT_NAMES } from '@/game/agentConfig';
import { agentManager } from '@/game/agentManager';

export default function SoloSetup() {
  const { session, claimSeat, setPhase, registerAgent, registerDmAgent, appendChat } = useGame();
  const [name, setName] = useState('');
  const [cls, setCls] = useState<CharacterClass>('wizard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const agentClasses = assignAgentClasses(cls);
  const agentNames = agentClasses.map((c) => AGENT_NAMES[c]);

  const handleEnter = async () => {
    if (!name.trim()) return;
    setLoading(true);
    setError(null);

    try {
      // Claim human seat 0
      claimSeat(0, cls, name.trim(), false);

      // Auto-claim agent seats 1-3
      agentClasses.forEach((agentCls, idx) => {
        claimSeat(idx + 1, agentCls, agentNames[idx], true);
      });

      // Init agent sessions
      const { dmAgentId, playerAgentIds } = await agentManager.initSoloSession(
        cls,
        name.trim(),
        agentClasses,
        agentNames,
      );

      // Register agents in store
      registerDmAgent(dmAgentId);
      Object.entries(playerAgentIds).forEach(([seatIdx, agentId]) => {
        registerAgent(Number(seatIdx), agentId);
      });

      // Wire transcript callback
      agentManager.setCallbacks(
        (entry) => appendChat(entry),
        (err) => console.warn('Agent error:', err),
      );

      // Advance to table
      setPhase('entering');
      setTimeout(() => setPhase('table'), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to summon companions. Please try again.');
      setLoading(false);
    }
  };

  return (
    <Tome
      left={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60">SOLO ADVENTURE</p>
          <h1 className="font-title text-3xl md:text-4xl text-ink mt-3 leading-tight">
            Claim your seat,<br />adventurer
          </h1>
          <p className="font-scribe italic text-lg text-ink/70 mt-4 leading-relaxed">
            Choose your name and craft. Three companions will join you at the table,
            their voices shaped by ancient magic.
          </p>

          {/* Name input */}
          <div className="mt-6">
            <label className="font-tome text-[11px] tracking-[0.3em] text-ink/60 block mb-1">
              YOUR NAME
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name your soul..."
              className="w-full bg-transparent border-b-2 border-ink/30 focus:border-ember outline-none font-scribe italic text-2xl text-ink placeholder-ink/30 py-1 transition-colors"
              maxLength={24}
              disabled={loading}
            />
          </div>

          {/* Class picker */}
          <div className="mt-6">
            <label className="font-tome text-[11px] tracking-[0.3em] text-ink/60 block mb-2">
              YOUR CRAFT
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CLASSES.map((c) => {
                const active = cls === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setCls(c.id)}
                    disabled={loading}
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
          <div className="mt-4 p-3 rounded-sm" style={{ boxShadow: 'inset 0 0 0 1px hsl(var(--ink) / 0.2)' }}>
            <div className="flex items-center gap-2 mb-1">
              <span
                className="inline-block w-2 h-2 rounded-full"
                style={{ background: CLASS_BY_ID[cls].accentHex, boxShadow: `0 0 8px ${CLASS_BY_ID[cls].accentHex}` }}
              />
              <span className="font-title text-base text-ink">{CLASS_BY_ID[cls].name}</span>
              <span className="font-scribe italic text-ink/50 text-sm">— {CLASS_BY_ID[cls].weapon}</span>
            </div>
            <p className="font-scribe italic text-ink/70 text-sm leading-relaxed">"{CLASS_BY_ID[cls].voice}"</p>
            <p className="font-tome text-[11px] tracking-[0.15em] text-ember/90 mt-1">{CLASS_BY_ID[cls].ability}</p>
          </div>

          <div className="mt-auto pt-4">
            <button
              onClick={() => setPhase('mode-select')}
              disabled={loading}
              className="font-title text-sm tracking-[0.3em] text-ink/60 hover:text-ink transition-colors disabled:opacity-30"
            >
              ← BACK
            </button>
          </div>
        </div>
      }
      right={
        <div className="flex h-full flex-col">
          <p className="font-tome text-xs tracking-[0.4em] text-ink/60 text-right">YOUR COMPANIONS</p>

          <p className="font-scribe italic text-ink/60 text-sm mt-3 leading-relaxed">
            Three ancient voices will join your table, each shaped by their craft and bound by the same fate.
          </p>

          {/* AI companion seats */}
          <div className="mt-4 flex flex-col gap-3">
            {agentClasses.map((agentCls, idx) => {
              const def = CLASS_BY_ID[agentCls];
              return (
                <div
                  key={idx}
                  className="p-4 rounded-sm"
                  style={{ boxShadow: `inset 0 0 0 1px ${def.accentHex}55` }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="inline-block w-2 h-2 rounded-full"
                      style={{ background: def.accentHex, boxShadow: `0 0 6px ${def.accentHex}` }}
                    />
                    <span className="font-title text-base text-ink">{agentNames[idx]}</span>
                    <span className="font-scribe italic text-ink/50 text-sm">· {def.name}</span>
                    <span
                      className="ml-auto font-tome text-[10px] tracking-[0.2em] px-2 py-0.5 rounded-sm"
                      style={{ background: `${def.accentHex}22`, color: def.accentHex }}
                    >
                      AI
                    </span>
                  </div>
                  <p className="font-scribe italic text-ink/60 text-xs leading-relaxed">
                    "{def.voice}"
                  </p>
                  <p className="font-tome text-[10px] tracking-[0.1em] text-ember/70 mt-1">
                    {def.ability}
                  </p>
                </div>
              );
            })}
          </div>

          {/* DM note */}
          <div className="mt-4 p-3 rounded-sm" style={{ boxShadow: 'inset 0 0 0 1px hsl(var(--ember) / 0.3)' }}>
            <div className="flex items-center gap-2">
              <span className="font-rune text-ember text-sm">◈</span>
              <span className="font-title text-sm text-ink">The Dungeon Master</span>
              <span
                className="ml-auto font-tome text-[10px] tracking-[0.2em] px-2 py-0.5 rounded-sm"
                style={{ background: 'hsl(var(--ember) / 0.15)', color: 'hsl(var(--ember))' }}
              >
                AI
              </span>
            </div>
            <p className="font-scribe italic text-ink/60 text-xs mt-1 leading-relaxed">
              An ancient voice shall narrate. It remembers every dice roll, and every betrayal.
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="mt-3 p-3 rounded-sm" style={{ boxShadow: 'inset 0 0 0 1px hsl(0 60% 40% / 0.5)' }}>
              <p className="font-scribe italic text-red-400 text-sm">{error}</p>
            </div>
          )}

          {/* Enter button */}
          <div className="mt-auto pt-6 flex justify-end">
            <button
              onClick={handleEnter}
              disabled={!name.trim() || loading}
              className="font-title text-sm tracking-[0.3em] text-candle border-b border-candle/60 hover:border-candle pb-1 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
              style={{ textShadow: name.trim() && !loading ? '0 0 10px hsl(var(--candle) / 0.5)' : 'none' }}
            >
              {loading ? 'SUMMONING COMPANIONS...' : 'ENTER THE TAVERN →'}
            </button>
          </div>
        </div>
      }
    />
  );
}
