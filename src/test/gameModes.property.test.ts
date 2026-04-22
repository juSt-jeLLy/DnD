/**
 * Property-based tests for game mode store and agent config.
 * Feature: game-mode-and-ai-agents
 */
import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import { useGame } from '../game/store';
import { assignAgentClasses } from '../game/agentConfig';
import { CLASSES } from '../game/types';
import type { CharacterClass } from '../game/types';

const classArb = fc.constantFrom(...CLASSES.map((c) => c.id) as CharacterClass[]);
const seatArb = fc.integer({ min: 0, max: 3 });
const playersArb = fc.integer({ min: 1, max: 6 });

beforeEach(() => {
  useGame.setState({
    phase: 'mode-select',
    session: {
      players: 4,
      aiDM: true,
      code: 'TEST',
      seats: Array.from({ length: 4 }, (_, i) => ({ index: i, claimed: false })),
      mySeat: 0,
      gameMode: 'multiplayer',
      agentRegistry: {},
      dmAgentId: undefined,
    },
    activeSeat: 0,
    chatLog: [],
    turnState: 'idle',
  });
});

// ─── Property 1: Solo mode never changes mySeat ───────────────────────────────
// Feature: game-mode-and-ai-agents, Property 1
describe('Property 1: solo mode never changes mySeat', () => {
  it('setActiveSeatAndSync in solo mode always keeps mySeat at 0', () => {
    fc.assert(
      fc.property(seatArb, (seat) => {
        useGame.getState().setGameMode('solo');
        useGame.setState({ session: { ...useGame.getState().session, mySeat: 0 } });
        useGame.getState().setActiveSeatAndSync(seat);
        return useGame.getState().session.mySeat === 0;
      }),
      { numRuns: 50 }
    );
  });
});

// ─── Property 2: Multiplayer mode always syncs mySeat ────────────────────────
// Feature: game-mode-and-ai-agents, Property 2
describe('Property 2: multiplayer mode always syncs mySeat', () => {
  it('setActiveSeatAndSync in multiplayer sets mySeat to the given seat', () => {
    fc.assert(
      fc.property(seatArb, (seat) => {
        useGame.getState().setGameMode('multiplayer');
        useGame.getState().setActiveSeatAndSync(seat);
        return useGame.getState().session.mySeat === seat;
      }),
      { numRuns: 50 }
    );
  });
});

// ─── Property 3: assignAgentClasses excludes human class ─────────────────────
// Feature: game-mode-and-ai-agents, Property 3
describe('Property 3: assignAgentClasses excludes human class', () => {
  it('result never contains the human class', () => {
    fc.assert(
      fc.property(classArb, (humanClass) => {
        const result = assignAgentClasses(humanClass);
        return !result.includes(humanClass);
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 4: assignAgentClasses produces distinct classes ────────────────
// Feature: game-mode-and-ai-agents, Property 4
describe('Property 4: assignAgentClasses produces distinct classes', () => {
  it('result has no duplicate classes', () => {
    fc.assert(
      fc.property(classArb, (humanClass) => {
        const result = assignAgentClasses(humanClass);
        return new Set(result).size === result.length;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 5: chatLog append is monotonically ordered ─────────────────────
// Feature: game-mode-and-ai-agents, Property 5
describe('Property 5: chatLog append is monotonically ordered by timestamp', () => {
  it('entries are always in append order', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 1000000 }), { minLength: 2, maxLength: 10 }),
        (timestamps) => {
          // Reset chat log
          useGame.setState({ chatLog: [] });
          const sorted = [...timestamps].sort((a, b) => a - b);
          sorted.forEach((ts, i) => {
            useGame.getState().appendChat({
              id: String(i),
              seatIndex: 0,
              speakerName: 'Test',
              text: 'msg',
              timestamp: ts,
            });
          });
          const log = useGame.getState().chatLog;
          for (let i = 1; i < log.length; i++) {
            if (log[i].timestamp < log[i - 1].timestamp) return false;
          }
          return true;
        }
      ),
      { numRuns: 50 }
    );
  });
});

// ─── Property 6: agentRegistry is injective ──────────────────────────────────
// Feature: game-mode-and-ai-agents, Property 6
describe('Property 6: agentRegistry maps distinct seats to distinct agent IDs', () => {
  it('no two seats map to the same agentId when registered with distinct IDs', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 5 }), { minLength: 2, maxLength: 4 }),
        (seats) => {
          useGame.setState({
            session: { ...useGame.getState().session, agentRegistry: {} },
          });
          seats.forEach((seat, i) => {
            useGame.getState().registerAgent(seat, `agent_${i}`);
          });
          const reg = useGame.getState().session.agentRegistry;
          const values = Object.values(reg);
          return new Set(values).size === values.length;
        }
      ),
      { numRuns: 50 }
    );
  });
});

// ─── Property 8: advanceTurn wraps correctly ─────────────────────────────────
// Feature: game-mode-and-ai-agents, Property 8
describe('Property 8: advanceTurn wraps correctly', () => {
  it('(activeSeat + 1) % players after advanceTurn', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),
        fc.integer({ min: 0, max: 5 }),
        (players, startSeat) => {
          const clampedSeat = startSeat % players;
          useGame.setState({
            activeSeat: clampedSeat,
            session: {
              ...useGame.getState().session,
              players,
              seats: Array.from({ length: players }, (_, i) => ({ index: i, claimed: false })),
            },
          });
          useGame.getState().advanceTurn();
          const expected = (clampedSeat + 1) % players;
          return useGame.getState().activeSeat === expected;
        }
      ),
      { numRuns: 100 }
    );
  });
});
