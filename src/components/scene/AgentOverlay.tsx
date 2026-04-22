import { useEffect, useRef, useState, useCallback } from 'react';
import { useGame } from '@/game/store';
import { agentManager } from '@/game/agentManager';
import { SpeechBubble } from './SpeechBubble';
import { ChatLog } from './ChatLog';
import { TurnInput } from './TurnInput';
import type { ChatEntry } from '@/game/types';

// Module-level flag — survives React remounts in development
let sessionStarted = false;

const SEAT_SCREEN_POSITIONS: Record<number, { x: number; y: number }> = {
  [-1]: { x: 50, y: 16 },
  0:    { x: 50, y: 80 },
  1:    { x: 20, y: 52 },
  2:    { x: 80, y: 52 },
  3:    { x: 50, y: 40 },
};
function getSeatPos(i: number) { return SEAT_SCREEN_POSITIONS[i] ?? { x: 50, y: 50 }; }

type GamePhase = 'idle' | 'dm-speaking' | 'agent-turn' | 'human-turn' | 'waiting';

export function AgentOverlay() {
  const { session, chatLog, setTurnState, setActiveSeatAndSync, appendChat } = useGame();
  const { gameMode, mySeat, players, seats } = session;
  const isSolo = gameMode === 'solo';

  const [gamePhase, setGamePhase] = useState<GamePhase>('idle');
  const [activeBubble, setActiveBubble] = useState<ChatEntry | null>(null);
  const [currentSeat, setCurrentSeat] = useState(0);
  const [agentMode, setAgentMode] = useState<'speaking' | 'listening'>('listening');
  const [roundActions, setRoundActionsState] = useState<Record<number, string>>({});
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const initialized = useRef(false);
  const roundActionsRef = useRef<Record<number, string>>({});
  const chatLogRef = useRef(chatLog);
  chatLogRef.current = chatLog;

  // ─── Callbacks ─────────────────────────────────────────────────────────────
  const handleTranscript = useCallback((entry: ChatEntry) => {
    appendChat(entry);
    setActiveBubble(entry);
  }, [appendChat]);

  useEffect(() => {
    agentManager.setCallbacks(
      handleTranscript,
      (seatIndex, mode) => {
        if (seatIndex === agentManager.getActiveSeatIndex()) setAgentMode(mode);
      },
      (err) => {
        setConnectionError(err);
        setTimeout(() => setConnectionError(null), 6000);
      },
    );
  }, [handleTranscript]);

  useEffect(() => {
    if (chatLog.length > 0) setActiveBubble(chatLog[chatLog.length - 1]);
  }, [chatLog]);

  // ─── Session start — fires once when the table phase loads ─────────────────
  useEffect(() => {
    if (initialized.current || sessionStarted) return;
    // Wait a tick to ensure agents are registered from SoloSetup
    const timer = setTimeout(async () => {
      if (initialized.current || sessionStarted) return;
      initialized.current = true;
      sessionStarted = true;      if (!agentManager.hasSession(-1)) {
        // No DM agent — go straight to human turn
        setGamePhase('human-turn');
        setTurnState('human-input');
        setCurrentSeat(mySeat);
        setActiveSeatAndSync(mySeat);
        return;
      }

      setGamePhase('dm-speaking');
      setTurnState('dm-narrating');
      setStatusMsg('The Dungeon Master is connecting...');

      const conv = await agentManager.startDMConversation(
        'You are starting a new D&D session in a dark tavern in Thornwall. ' +
        'Describe the scene vividly in 2-3 sentences — the atmosphere, the candlelight, the tension. ' +
        'Mention two missions are available: The Ember Vault and The Betrayal at Thornwall. ' +
        'End by asking the party what they want to do.',
      );

      setStatusMsg('');

      if (conv) {
        setTurnState('idle');
        // Unmute mic so human can speak to DM during opening
        agentManager.enableMicForHuman();
        // Give DM time to speak the opening, then start round 1
        setTimeout(() => startRound(), 5000);
      } else {
        // DM failed to connect — go straight to human turn
        setGamePhase('human-turn');
        setTurnState('human-input');
        setCurrentSeat(mySeat);
        setActiveSeatAndSync(mySeat);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset module flag when leaving the table
  useEffect(() => {
    return () => {
      sessionStarted = false;
      agentManager.terminateAll();
    };
  }, []);

  // ─── Round management ──────────────────────────────────────────────────────
  const startRound = useCallback(() => {
    roundActionsRef.current = {};
    setRoundActionsState({});
    processTurn(0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const processTurn = useCallback(async (seatIndex: number) => {
    if (seatIndex >= players) {
      resolveRound();
      return;
    }

    setCurrentSeat(seatIndex);
    setActiveSeatAndSync(seatIndex);

    const seat = seats[seatIndex];
    const isAgent = isSolo && seat?.isAgent;
    const isHuman = seatIndex === mySeat;

    if (isAgent) {
      setGamePhase('agent-turn');
      setTurnState('agent-thinking');

      const context = chatLogRef.current.slice(-3)
        .map((e) => `${e.speakerName}: ${e.text}`).join('. ');

      const conv = await agentManager.startPlayerAgentTurn(seatIndex, context);

      if (conv) {
        // Wait for agent to finish speaking then move on
        // We poll isOpen() — when it disconnects naturally or after timeout, advance
        let waited = 0;
        const poll = setInterval(async () => {
          waited += 500;
          const stillOpen = conv.isOpen();
          if (!stillOpen || waited >= 12000) {
            clearInterval(poll);
            await agentManager.endActiveConversation();
            setTurnState('idle');
            setTimeout(() => processTurn(seatIndex + 1), 800);
          }
        }, 500);
      } else {
        setTurnState('idle');
        setTimeout(() => processTurn(seatIndex + 1), 800);
      }
    } else if (isHuman) {
      setGamePhase('human-turn');
      setTurnState('human-input');

      // Start DM session so DM can prompt the human
      const context = chatLogRef.current.slice(-3)
        .map((e) => `${e.speakerName}: ${e.text}`).join('. ');

      agentManager.startDMConversation(
        `It is ${seat?.charName ?? 'the player'}'s turn. ` +
        `Ask them what they want to do. Context: ${context || 'the party is at the tavern table'}. ` +
        `Keep it to one sentence.`,
      ).then((conv) => {
        // Unmute mic so human can speak to the DM
        if (conv) agentManager.enableMicForHuman();
      });
    } else {
      setGamePhase('waiting');
      setTurnState('idle');
    }
  }, [players, seats, isSolo, mySeat, setActiveSeatAndSync, setTurnState]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleHumanAction = useCallback(async (actionText: string) => {
    const seat = seats[mySeat];
    appendChat({
      id: crypto.randomUUID(),
      seatIndex: mySeat,
      speakerName: seat?.charName ?? 'You',
      className: seat?.className,
      text: actionText,
      timestamp: Date.now(),
    });

    roundActionsRef.current[mySeat] = actionText;
    setRoundActionsState({ ...roundActionsRef.current });

    // Send to DM as a user message (DM session should be active)
    agentManager.sendUserMessage(actionText);

    setGamePhase('dm-speaking');
    setTurnState('dm-narrating');

    // Give DM time to respond, then move to next seat
    setTimeout(() => {
      setTurnState('idle');
      processTurn(mySeat + 1);
    }, 5000);
  }, [mySeat, seats, appendChat, setTurnState]); // eslint-disable-line react-hooks/exhaustive-deps

  const resolveRound = useCallback(async () => {
    setGamePhase('dm-speaking');
    setTurnState('dm-narrating');

    const summary = Object.entries(roundActionsRef.current)
      .map(([i, a]) => `${seats[Number(i)]?.charName ?? `Player ${Number(i) + 1}`}: "${a}"`)
      .join('. ');

    const prompt = summary
      ? `All players declared their actions: ${summary}. ` +
        `Narrate the dramatic outcome in 3-4 sentences. Then describe what the party sees next and ask what they want to do.`
      : `Narrate what happens next dramatically, then ask the party what they want to do.`;

    await agentManager.startDMConversation(prompt);

    setTimeout(() => {
      setGamePhase('idle');
      setTurnState('idle');
      startRound();
    }, 7000);
  }, [seats, setTurnState, startRound]);

  const bubblePos = activeBubble ? getSeatPos(activeBubble.seatIndex) : { x: 50, y: 50 };

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 10 }}>
      {/* Speech bubble */}
      {activeBubble && (
        <SpeechBubble
          seatIndex={activeBubble.seatIndex}
          speakerName={activeBubble.speakerName}
          className={activeBubble.className}
          text={activeBubble.text}
          visible={true}
          screenX={bubblePos.x}
          screenY={bubblePos.y}
          onFadeOut={() => setActiveBubble(null)}
        />
      )}

      {/* Status / connecting message */}
      {statusMsg && (
        <div className="absolute pointer-events-none" style={{ left: '50%', top: '8%', transform: 'translate(-50%,0)', zIndex: 20 }}>
          <div className="rounded-sm px-4 py-1.5" style={{ background: 'hsl(24 20% 8% / 0.92)', boxShadow: 'inset 0 0 0 1px hsl(var(--ember)/0.4)' }}>
            <span className="font-tome text-[11px] tracking-[0.25em] text-ember/70 animate-pulse">{statusMsg}</span>
          </div>
        </div>
      )}

      {/* DM speaking */}
      {gamePhase === 'dm-speaking' && !statusMsg && (
        <div className="absolute pointer-events-none" style={{ left: '50%', top: '8%', transform: 'translate(-50%,0)', zIndex: 20 }}>
          <div className="rounded-sm px-4 py-1.5 flex items-center gap-2" style={{ background: 'hsl(24 20% 8% / 0.92)', boxShadow: 'inset 0 0 0 1px hsl(var(--ember)/0.5)' }}>
            <span className="inline-block w-2 h-2 rounded-full" style={{
              background: agentMode === 'speaking' ? 'hsl(var(--ember))' : 'hsl(var(--ink)/0.4)',
              boxShadow: agentMode === 'speaking' ? '0 0 8px hsl(var(--ember))' : 'none',
              transition: 'all 0.3s',
            }} />
            <span className="font-tome text-[11px] tracking-[0.25em] text-ember/80">
              {agentMode === 'speaking' ? '◈ THE DM SPEAKS...' : '◈ THE DM LISTENS...'}
            </span>
          </div>
        </div>
      )}

      {/* Agent turn */}
      {gamePhase === 'agent-turn' && (
        <div className="absolute pointer-events-none" style={{ left: `${getSeatPos(currentSeat).x}%`, top: `${getSeatPos(currentSeat).y}%`, transform: 'translate(-50%,-110%)', zIndex: 20 }}>
          <div className="rounded-sm px-3 py-1.5 flex items-center gap-2" style={{ background: 'hsl(24 20% 8% / 0.88)', boxShadow: 'inset 0 0 0 1px hsl(var(--rune)/0.4)' }}>
            <span className="inline-block w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'hsl(var(--rune))' }} />
            <span className="font-scribe italic text-ink/70 text-sm">
              {seats[currentSeat]?.charName ?? 'Agent'} is speaking...
            </span>
          </div>
        </div>
      )}

      {/* Waiting for other player (multiplayer) */}
      {gamePhase === 'waiting' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none" style={{ zIndex: 20 }}>
          <div className="rounded-sm px-4 py-2" style={{ background: 'hsl(24 20% 8% / 0.88)', boxShadow: 'inset 0 0 0 1px hsl(var(--ink)/0.2)' }}>
            <span className="font-scribe italic text-ink/50 text-sm">
              Waiting for {seats[currentSeat]?.charName ?? `Player ${currentSeat + 1}`}...
            </span>
          </div>
        </div>
      )}

      {/* Connection error */}
      {connectionError && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none" style={{ zIndex: 30 }}>
          <div className="rounded-sm px-4 py-2" style={{ background: 'hsl(0 30% 8% / 0.92)', boxShadow: 'inset 0 0 0 1px hsl(0 60% 40% / 0.4)' }}>
            <span className="font-scribe italic text-red-400/80 text-xs">{connectionError}</span>
          </div>
        </div>
      )}

      {/* Human turn input */}
      {gamePhase === 'human-turn' && currentSeat === mySeat && (
        <TurnInput onSubmit={handleHumanAction} />
      )}

      <ChatLog />
    </div>
  );
}
