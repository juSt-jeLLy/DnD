import { create } from 'zustand';
import type { CharacterClass, SessionConfig, Seat, GameMode, ChatEntry, TurnState } from './types';

function genCode() {
  const letters = 'AEHIMNORSTUVY'; // rune-friendly letters
  return Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
}

function makeSeats(n: number): Seat[] {
  return Array.from({ length: n }, (_, i) => ({ index: i, claimed: false }));
}

export type Phase =
  | 'mode-select'
  | 'landing'
  | 'setup-players'
  | 'setup-dm'
  | 'setup-code'
  | 'seating'
  | 'solo-setup'
  | 'entering'
  | 'table';

interface GameState {
  phase: Phase;
  session: SessionConfig;
  activeSeat: number;
  eventPulse: number;
  sceneEvent: 'idle' | 'fireball' | 'betrayal' | 'crit';
  chatLog: ChatEntry[];
  turnState: TurnState;

  setPhase: (p: Phase) => void;
  setPlayers: (n: number) => void;
  setAiDM: (v: boolean) => void;
  regenerateCode: () => void;
  claimSeat: (i: number, cls: CharacterClass, name: string, isAgent?: boolean) => void;
  unclaimSeat: (i: number) => void;
  setMySeat: (i: number) => void;
  advanceTurn: () => void;
  triggerEvent: (e: GameState['sceneEvent']) => void;

  // New actions
  setGameMode: (m: GameMode) => void;
  registerAgent: (seatIndex: number, agentId: string) => void;
  registerDmAgent: (agentId: string) => void;
  appendChat: (entry: ChatEntry) => void;
  setTurnState: (s: TurnState) => void;
  setActiveSeatAndSync: (seat: number) => void;
}

export const useGame = create<GameState>((set, get) => ({
  phase: 'mode-select',
  session: {
    players: 4,
    aiDM: true,
    code: genCode(),
    seats: makeSeats(4),
    mySeat: 0,
    gameMode: 'multiplayer',
    agentRegistry: {},
    dmAgentId: undefined,
  },
  activeSeat: 0,
  eventPulse: 0,
  sceneEvent: 'idle',
  chatLog: [],
  turnState: 'idle',

  setPhase: (p) => set({ phase: p }),
  setPlayers: (n) =>
    set((s) => ({ session: { ...s.session, players: n, seats: makeSeats(n), mySeat: Math.min(s.session.mySeat, n - 1) } })),
  setAiDM: (v) => set((s) => ({ session: { ...s.session, aiDM: v } })),
  regenerateCode: () => set((s) => ({ session: { ...s.session, code: genCode() } })),
  claimSeat: (i, cls, name, isAgent = false) =>
    set((s) => {
      const seats = s.session.seats.map((seat) =>
        seat.index === i ? { ...seat, claimed: true, className: cls, charName: name, isAgent } : seat,
      );
      return { session: { ...s.session, seats } };
    }),
  unclaimSeat: (i) =>
    set((s) => {
      const seats = s.session.seats.map((seat) =>
        seat.index === i ? { index: i, claimed: false } : seat,
      );
      return { session: { ...s.session, seats } };
    }),
  setMySeat: (i) => set((s) => ({ session: { ...s.session, mySeat: i } })),
  advanceTurn: () =>
    set((s) => ({ activeSeat: (s.activeSeat + 1) % s.session.players })),
  triggerEvent: (e) => set((s) => ({ sceneEvent: e, eventPulse: s.eventPulse + 1 })),

  setGameMode: (m) =>
    set((s) => ({
      session: {
        ...s.session,
        gameMode: m,
        seats: makeSeats(s.session.players),
        agentRegistry: {},
        dmAgentId: undefined,
      },
      chatLog: [],
      turnState: 'idle',
    })),

  registerAgent: (seatIndex, agentId) =>
    set((s) => ({
      session: {
        ...s.session,
        agentRegistry: { ...s.session.agentRegistry, [seatIndex]: agentId },
      },
    })),

  registerDmAgent: (agentId) =>
    set((s) => ({ session: { ...s.session, dmAgentId: agentId } })),

  appendChat: (entry) =>
    set((s) => ({ chatLog: [...s.chatLog, entry] })),

  setTurnState: (ts) => set({ turnState: ts }),

  setActiveSeatAndSync: (seat) =>
    set((s) => ({
      activeSeat: seat,
      session:
        s.session.gameMode === 'multiplayer'
          ? { ...s.session, mySeat: seat }
          : s.session,
    })),
}));
