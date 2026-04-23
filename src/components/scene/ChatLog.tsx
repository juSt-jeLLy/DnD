import { useEffect, useRef, useState } from 'react';
import { useGame } from '@/game/store';
import { CLASS_BY_ID } from '@/game/types';

export function ChatLog() {
  const chatLog = useGame((s) => s.chatLog);
  const [collapsed, setCollapsed] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new entry
  useEffect(() => {
    if (!collapsed) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatLog, collapsed]);

  return (
    <div
      className="absolute right-3 pointer-events-auto flex flex-col"
      style={{ width: 'min(280px, calc(100vw - 24px))', zIndex: 30, bottom: '12px', maxHeight: 'calc(100vh - 80px)' }}
    >
      {/* Header */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-t-sm transition-colors flex-shrink-0"
        style={{
          background: 'hsl(24 20% 8% / 0.92)',
          boxShadow: 'inset 0 0 0 1px hsl(var(--ember) / 0.3)',
          backdropFilter: 'blur(4px)',
        }}
      >
        <span className="font-tome text-[11px] tracking-[0.3em] text-ember/80">
          THE CHRONICLE
        </span>
        <div className="flex items-center gap-2">
          {chatLog.length > 0 && (
            <span className="font-tome text-[10px] text-ink/50">{chatLog.length}</span>
          )}
          <span className="font-title text-ink/60 text-xs">
            {collapsed ? '▲' : '▼'}
          </span>
        </div>
      </button>

      {/* Log body */}
      {!collapsed && (
        <div
          className="overflow-y-auto rounded-b-sm flex-1 min-h-0"
          style={{
            maxHeight: '35vh',
            background: 'hsl(24 20% 6% / 0.88)',
            boxShadow: 'inset 0 0 0 1px hsl(var(--ember) / 0.2)',
            backdropFilter: 'blur(4px)',
          }}
        >
          {chatLog.length === 0 ? (
            <p className="font-scribe italic text-ink/40 text-xs px-3 py-3 text-center">
              The chronicle awaits...
            </p>
          ) : (
            <div className="flex flex-col gap-0">
              {chatLog.map((entry) => {
                const accent = entry.seatIndex === -1
                  ? '#c85a2a'
                  : entry.className
                  ? CLASS_BY_ID[entry.className]?.accentHex ?? '#c8a868'
                  : '#c8a868';

                return (
                  <div
                    key={entry.id}
                    className="px-3 py-2 border-b"
                    style={{ borderColor: 'hsl(var(--ink) / 0.1)' }}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className="inline-block w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ background: accent, boxShadow: `0 0 4px ${accent}` }}
                      />
                      <span
                        className="font-title text-[11px] tracking-[0.1em]"
                        style={{ color: accent }}
                      >
                        {entry.speakerName}
                        {entry.className && (
                          <span className="text-ink/40 font-scribe normal-case">
                            {' '}· {CLASS_BY_ID[entry.className]?.name}
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="font-scribe italic text-xs text-parchment/80 leading-snug pl-3">
                      {entry.text}
                    </p>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
