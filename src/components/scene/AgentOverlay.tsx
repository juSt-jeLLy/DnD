import { useEffect, useRef, useState, useCallback } from 'react';
import { useGame } from '@/game/store';
import { agentManager, setDMTranscriptNotifier, setDMModeChangeNotifier } from '@/game/agentManager';
import { SpeechBubble } from './SpeechBubble';
import { ChatLog } from './ChatLog';
import { TurnInput } from './TurnInput';
import type { ChatEntry } from '@/game/types';
import { CLASS_BY_ID } from '@/game/types';
import { PLAYER_SYSTEM_PROMPTS } from '@/game/agentConfig';

// Module-level flag — survives React remounts in development
let sessionStarted = false;

// ─── DM mode tracking ─────────────────────────────────────────────────────
// Module-level so it's accessible from both the component and the wait function.
let dmMode: 'speaking' | 'listening' = 'listening';
let dmSpeakSentAt = 0;

export function notifyDMTranscript() {
  // kept for AgentManager compatibility — no longer used for timing
}

export function notifyDMModeChange(mode: 'speaking' | 'listening') {
  dmMode = mode;
}

/**
 * Wait until the DM has finished speaking completely.
 * Waits for speaking to start, then waits for listening to settle.
 */
async function waitForDMFinished(timeoutMs = 45000, settleMs = 2000): Promise<void> {
  const waitStart = Date.now();

  // Phase 1: wait for DM to start speaking (up to 10s)
  const startDeadline = waitStart + 10000;
  while (Date.now() < startDeadline) {
    if (dmMode === 'speaking') break;
    await new Promise<void>((r) => setTimeout(r, 100));
  }

  // If DM never started speaking, just return (nothing to wait for)
  if (dmMode !== 'speaking' && Date.now() >= startDeadline) return;

  // Phase 2: wait for DM to finish — mode goes to 'listening' and stays there
  let listeningSince: number | null = null;
  while (Date.now() - waitStart < timeoutMs) {
    if (dmMode === 'speaking') {
      listeningSince = null; // still speaking, reset
    } else if (dmMode === 'listening') {
      if (listeningSince === null) listeningSince = Date.now();
      if (Date.now() - listeningSince >= settleMs) return; // done
    }
    await new Promise<void>((r) => setTimeout(r, 100));
  }
}

const SEAT_SCREEN_POSITIONS: Record<number, { x: number; y: number }> = {
  [-1]: { x: 50, y: 16 },
  0:    { x: 50, y: 80 },
  1:    { x: 20, y: 52 },
  2:    { x: 80, y: 52 },
  3:    { x: 50, y: 40 },
};
function getSeatPos(i: number) { return SEAT_SCREEN_POSITIONS[i] ?? { x: 50, y: 50 }; }

type GamePhase = 'idle' | 'dm-speaking' | 'agent-turn' | 'human-turn' | 'waiting';
const INITIAL_SESSION_BOOT_MS = 500;
const AGENT_POLL_INTERVAL_MS = 200;
const AGENT_SETTLE_TIMEOUT_MS = 30000;
const AGENT_LISTENING_SETTLE_MS = 1400;
const TURN_ADVANCE_DELAY_MS = 1200;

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
  const agentModeRef = useRef<'speaking' | 'listening'>(agentMode);
  const timeoutIdsRef = useRef<number[]>([]);
  const cancelledRef = useRef(false);
  const currentSeatRef = useRef(0); // always up-to-date seat index for callbacks
  const seatsRef = useRef(seats);   // always up-to-date seats for callbacks
  chatLogRef.current = chatLog;
  agentModeRef.current = agentMode;
  seatsRef.current = seats;

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timeoutIdsRef.current = timeoutIdsRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timeoutIdsRef.current.push(id);
    return id;
  }, []);

  const waitForAgentToSettle = useCallback(async (
    timeoutMs = AGENT_SETTLE_TIMEOUT_MS,
    settleMs = AGENT_LISTENING_SETTLE_MS,
    forceSawSpeaking = false,
  ) => {
    const startedAt = Date.now();
    let sawSpeaking = forceSawSpeaking || agentModeRef.current === 'speaking';
    let listeningSince: number | null =
      agentModeRef.current === 'listening' ? Date.now() : null;

    while (!cancelledRef.current && Date.now() - startedAt < timeoutMs) {
      // Check either the agent session (if active) or the DM session
      const isActive = agentManager.isAgentSessionReady() || agentManager.isConversationActive();
      const mode = agentModeRef.current;

      if (!isActive) return;

      if (mode === 'speaking') {
        sawSpeaking = true;
        listeningSince = null;
      } else if (mode === 'listening' && listeningSince === null) {
        listeningSince = Date.now();
      }

      if (
        sawSpeaking &&
        listeningSince !== null &&
        Date.now() - listeningSince >= settleMs
      ) {
        return;
      }

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, AGENT_POLL_INTERVAL_MS);
      });
    }
  }, []);

  // ─── Callbacks ─────────────────────────────────────────────────────────────
  const handleTranscript = useCallback((entry: ChatEntry) => {
    appendChat(entry);
    setActiveBubble(entry);
  }, [appendChat]);

  useEffect(() => {
    // Wire up DM notifiers
    setDMTranscriptNotifier(notifyDMTranscript);
    setDMModeChangeNotifier(notifyDMModeChange);
    agentManager.setCallbacks(
      handleTranscript,
      (seatIndex, mode) => {
        const activeSeat = agentManager.getActiveSeatIndex();
        if (seatIndex === activeSeat || seatIndex === -1) setAgentMode(mode);
      },
      (err) => {
        setConnectionError(err);
        scheduleTimeout(() => setConnectionError(null), 6000);
      },
    );
  }, [handleTranscript, scheduleTimeout]);

  useEffect(() => {
    if (chatLog.length > 0) setActiveBubble(chatLog[chatLog.length - 1]);
  }, [chatLog]);

  // ─── Session start — fires once when the table phase loads ─────────────────
  useEffect(() => {
    if (initialized.current || sessionStarted) return;
    // Use plain setTimeout (not scheduleTimeout) to avoid dep-loop re-runs
    const timer = window.setTimeout(async () => {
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

      const conv = await agentManager.startDMSession();

      setStatusMsg('');

      if (conv) {
        setTurnState('idle');
        // Wait for DM to finish its full opening narration
        dmSpeakSentAt = Date.now();
        await waitForDMFinished();
        if (cancelledRef.current) return;
        startRound();
      } else {
        // DM failed to connect — go straight to human turn
        setGamePhase('human-turn');
        setTurnState('human-input');
        setCurrentSeat(mySeat);
        setActiveSeatAndSync(mySeat);
      }
    }, INITIAL_SESSION_BOOT_MS);

    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset module flag when leaving the table (unmount only, not re-renders)
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      timeoutIdsRef.current.forEach((id) => clearTimeout(id));
      timeoutIdsRef.current = [];
      // Terminate immediately so the WebSocket closes before any remount starts
      agentManager.terminateAll();
      // Delay the flag reset so React dev double-invoke doesn't clear it
      // before the second mount's init check runs
      window.setTimeout(() => {
        sessionStarted = false;
      }, 500);
    };
  }, []);

  // ─── Round management ──────────────────────────────────────────────────────
  const startRound = useCallback(() => {
    roundActionsRef.current = {};
    setRoundActionsState({});
    processTurn(0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep a stable turn-loop callback for this mounted table session.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const processTurn = useCallback(async (seatIndex: number) => {
    if (seatIndex >= players) {
      resolveRound();
      return;
    }

    setCurrentSeat(seatIndex);
    currentSeatRef.current = seatIndex;
    setActiveSeatAndSync(seatIndex);

    const seat = seatsRef.current[seatIndex];
    const isAgent = isSolo && seat?.isAgent;
    // In solo: only the player's own seat is human. In multiplayer: every seat is human.
    const isHuman = isSolo ? seatIndex === mySeat : true;

    if (isAgent) {
      setGamePhase('agent-turn');
      setTurnState('agent-thinking');

      const agent = seatsRef.current[seatIndex];
      const classDef = agent?.className ? CLASS_BY_ID[agent.className] : null;
      const agentContext = chatLogRef.current.slice(-3)
        .map((e) => `${e.speakerName}: ${e.text}`).join('. ');

      const context = `The party is in a tavern in Thornwall. Recent events: ${agentContext || 'the party has just arrived'}. ` +
        `Your personality: ${classDef ? PLAYER_SYSTEM_PROMPTS[agent.className!].split('\n')[0] : 'brave and determined'}.`;

      // Use TTS directly — no WebSocket session needed for agent turns
      await agentManager.playAgentTurn(seatIndex, context);

      if (cancelledRef.current) return;
      setTurnState('idle');
      scheduleTimeout(() => processTurn(seatIndex + 1), TURN_ADVANCE_DELAY_MS);
    } else if (isHuman) {
      setGamePhase('human-turn');
      setTurnState('human-input');

      const humanContext = chatLogRef.current.slice(-4)
        .map((e) => `${e.speakerName}: ${e.text}`).join('. ');
      const ready = await agentManager.waitForSessionReady();
      if (ready) {
        agentManager.speak(
          `In English only: It is ${seat?.charName ?? `Player ${seatIndex + 1}`}'s turn. ` +
          `Context so far: ${humanContext || 'the party is at the tavern table'}. ` +
          `Ask them what they want to do next, in one sentence.`
        );
        dmSpeakSentAt = Date.now();
        await waitForDMFinished();
        agentManager.enableMicForHuman();
      }
    } else {
      // Multiplayer: waiting for another player's turn
      // If seat is unclaimed, skip it automatically
      if (!seat?.claimed) {
        scheduleTimeout(() => processTurn(seatIndex + 1), 500);
      } else {
        setGamePhase('waiting');
        setTurnState('idle');
        // In multiplayer, the TableHUD "PASS TURN" button advances the turn
      }
    }
  }, [
    players,
    seats,
    isSolo,
    mySeat,
    scheduleTimeout,
    setActiveSeatAndSync,
    setTurnState,
    waitForAgentToSettle,
  ]);

  const handleHumanAction = useCallback(async (actionText: string) => {
    // Use ref (not state) so this always has the latest seat even in stale closures
    const activeSeatIndex = currentSeatRef.current;
    const seat = seatsRef.current[activeSeatIndex];
    appendChat({
      id: crypto.randomUUID(),
      seatIndex: activeSeatIndex,
      speakerName: seat?.charName ?? `Player ${activeSeatIndex + 1}`,
      className: seat?.className,
      text: actionText,
      timestamp: Date.now(),
    });

    roundActionsRef.current[activeSeatIndex] = actionText;
    setRoundActionsState({ ...roundActionsRef.current });

    agentManager.disableMic();

    // DM narrates the outcome with full context
    const recentContext = chatLogRef.current.slice(-4)
      .map((e) => `${e.speakerName}: ${e.text}`).join('. ');
    agentManager.speak(
      `In English only: ${seat?.charName ?? `Player ${activeSeatIndex + 1}`} declared: "${actionText}". ` +
      `Context so far: ${recentContext || 'the party is at the tavern table'}. ` +
      `Narrate what happens as a result in 2-3 sentences, then set up what the next player faces.`
    );

    setGamePhase('dm-speaking');
    setTurnState('dm-narrating');

    dmSpeakSentAt = Date.now();
    await waitForDMFinished();
    if (cancelledRef.current) return;

    setTurnState('idle');
    scheduleTimeout(() => processTurn(activeSeatIndex + 1), TURN_ADVANCE_DELAY_MS);
  }, [seats, appendChat, processTurn, scheduleTimeout, setTurnState, waitForAgentToSettle]);

  const resolveRound = useCallback(async () => {
    setGamePhase('dm-speaking');
    setTurnState('dm-narrating');

    const summary = Object.entries(roundActionsRef.current)
      .map(([i, a]) => `${seatsRef.current[Number(i)]?.charName ?? `Player ${Number(i) + 1}`}: "${a}"`)
      .join('. ');

    const prompt = summary
      ? `In English only: All players declared their actions: ${summary}. ` +
        `Narrate the dramatic outcome in 3-4 sentences. Then describe what the party sees next and ask what they want to do.`
      : `In English only: Narrate what happens next dramatically, then ask the party what they want to do.`;

    const ready = await agentManager.waitForSessionReady();
    if (ready) {
      dmSpeakSentAt = Date.now();
      agentManager.speak(prompt);
    }
    await waitForDMFinished();
    await waitForDMFinished();
    if (cancelledRef.current) return;

    setGamePhase('idle');
    setTurnState('idle');
    scheduleTimeout(() => startRound(), TURN_ADVANCE_DELAY_MS);
  }, [scheduleTimeout, seats, setTurnState, startRound, waitForAgentToSettle]);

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
        <div className="absolute pointer-events-none" style={{ left: '50%', top: '8%', transform: 'translate(-50%,0)', zIndex: 20, maxWidth: 'calc(100vw - 32px)' }}>
          <div className="rounded-sm px-4 py-1.5" style={{ background: 'hsl(24 20% 8% / 0.92)', boxShadow: 'inset 0 0 0 1px hsl(var(--ember)/0.4)' }}>
            <span className="font-tome text-[11px] tracking-[0.25em] text-ember/70 animate-pulse">{statusMsg}</span>
          </div>
        </div>
      )}

      {/* DM speaking */}
      {gamePhase === 'dm-speaking' && !statusMsg && (
        <div className="absolute pointer-events-none" style={{ left: '50%', top: '8%', transform: 'translate(-50%,0)', zIndex: 20, maxWidth: 'calc(100vw - 32px)' }}>
          <div className="rounded-sm px-4 py-1.5 flex items-center gap-2" style={{ background: 'hsl(24 20% 8% / 0.92)', boxShadow: 'inset 0 0 0 1px hsl(var(--ember)/0.5)' }}>
            <span className="inline-block w-2 h-2 rounded-full flex-shrink-0" style={{
              background: agentMode === 'speaking' ? 'hsl(var(--ember))' : 'hsl(var(--ink)/0.4)',
              boxShadow: agentMode === 'speaking' ? '0 0 8px hsl(var(--ember))' : 'none',
              transition: 'all 0.3s',
            }} />
            <span className="font-tome text-[11px] tracking-[0.25em] text-ember/80 whitespace-nowrap">
              {agentMode === 'speaking' ? '◈ THE DM SPEAKS...' : '◈ THE DM LISTENS...'}
            </span>
          </div>
        </div>
      )}

      {/* Agent turn */}
      {gamePhase === 'agent-turn' && (
        <div className="absolute pointer-events-none" style={{ left: `${Math.min(Math.max(getSeatPos(currentSeat).x, 10), 90)}%`, top: `${getSeatPos(currentSeat).y}%`, transform: 'translate(-50%,-110%)', zIndex: 20, maxWidth: 'calc(100vw - 32px)' }}>
          <div className="rounded-sm px-3 py-1.5 flex items-center gap-2" style={{ background: 'hsl(24 20% 8% / 0.88)', boxShadow: 'inset 0 0 0 1px hsl(var(--rune)/0.4)' }}>
            <span className="inline-block w-1.5 h-1.5 rounded-full animate-pulse flex-shrink-0" style={{ background: 'hsl(var(--rune))' }} />
            <span className="font-scribe italic text-ink/70 text-sm whitespace-nowrap">
              {seats[currentSeat]?.charName ?? 'Agent'} is speaking...
            </span>
          </div>
        </div>
      )}

      {/* Waiting for other player (multiplayer) */}
      {gamePhase === 'waiting' && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 pointer-events-none" style={{ zIndex: 20, maxWidth: 'calc(100vw - 32px)' }}>
          <div className="rounded-sm px-4 py-2" style={{ background: 'hsl(24 20% 8% / 0.88)', boxShadow: 'inset 0 0 0 1px hsl(var(--ink)/0.2)' }}>
            <span className="font-scribe italic text-ink/50 text-sm whitespace-nowrap">
              Waiting for {seats[currentSeat]?.charName ?? `Player ${currentSeat + 1}`}...
            </span>
          </div>
        </div>
      )}

      {/* Connection error */}
      {connectionError && (
        <div className="absolute pointer-events-none" style={{ top: '64px', left: '50%', transform: 'translateX(-50%)', zIndex: 30, maxWidth: 'calc(100vw - 32px)' }}>
          <div className="rounded-sm px-4 py-2" style={{ background: 'hsl(0 30% 8% / 0.92)', boxShadow: 'inset 0 0 0 1px hsl(0 60% 40% / 0.4)' }}>
            <span className="font-scribe italic text-red-400/80 text-xs">{connectionError}</span>
          </div>
        </div>
      )}

      {/* Human turn input — show for current seat in multiplayer, or own seat in solo */}
      {gamePhase === 'human-turn' && (isSolo ? currentSeat === mySeat : true) && (
        <TurnInput onSubmit={handleHumanAction} />
      )}

      <ChatLog />
    </div>
  );
}
