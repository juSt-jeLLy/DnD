/**
 * Example-based unit tests for game mode store actions and agent config.
 * Feature: game-mode-and-ai-agents
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { useGame } from '../game/store';
import { assignAgentClasses, AGENT_NAMES } from '../game/agentConfig';
import { CLASSES } from '../game/types';

// Reset store before each test
beforeEach(() => {
  useGame.setState({
    phase: 'mode-select',
    session: {
      players: 4,
      aiDM: true,
      code: 'TEST',
      seats: [
        { index: 0, claimed: false },
        { index: 1, claimed: false },
        { index: 2, claimed: false },
        { index: 3, claimed: false },
      ],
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

// ─── setActiveSeatAndSync ─────────────────────────────────────────────────────
describe('setActiveSeatAndSync', () => {
  it('in solo mode does NOT change mySeat', () => {
    useGame.getState().setGameMode('solo');
    useGame.getState().setActiveSeatAndSync(2);
    expect(useGame.getState().session.mySeat).toBe(0);
    expect(useGame.getState().activeSeat).toBe(2);
  });

  it('in multiplayer mode sets mySeat to the given seat', () => {
    useGame.getState().setGameMode('multiplayer');
    useGame.getState().setActiveSeatAndSync(2);
    expect(useGame.getState().session.mySeat).toBe(2);
    expect(useGame.getState().activeSeat).toBe(2);
  });

  it('in multiplayer mode sets mySeat to 0', () => {
    useGame.getState().setGameMode('multiplayer');
    useGame.getState().setActiveSeatAndSync(0);
    expect(useGame.getState().session.mySeat).toBe(0);
  });
});

// ─── advanceTurn ─────────────────────────────────────────────────────────────
describe('advanceTurn', () => {
  it('wraps at players count', () => {
    useGame.setState({ activeSeat: 3 });
    useGame.getState().advanceTurn();
    expect(useGame.getState().activeSeat).toBe(0);
  });

  it('advances from 0 to 1', () => {
    useGame.setState({ activeSeat: 0 });
    useGame.getState().advanceTurn();
    expect(useGame.getState().activeSeat).toBe(1);
  });

  it('advances from 2 to 3 with 4 players', () => {
    useGame.setState({ activeSeat: 2 });
    useGame.getState().advanceTurn();
    expect(useGame.getState().activeSeat).toBe(3);
  });
});

// ─── assignAgentClasses ───────────────────────────────────────────────────────
describe('assignAgentClasses', () => {
  it('returns exactly 3 classes', () => {
    expect(assignAgentClasses('wizard')).toHaveLength(3);
  });

  it('does not include the human class', () => {
    const result = assignAgentClasses('wizard');
    expect(result).not.toContain('wizard');
  });

  it('returns distinct classes', () => {
    const result = assignAgentClasses('fighter');
    const unique = new Set(result);
    expect(unique.size).toBe(3);
  });

  it('works for every class', () => {
    CLASSES.forEach((c) => {
      const result = assignAgentClasses(c.id);
      expect(result).toHaveLength(3);
      expect(result).not.toContain(c.id);
      expect(new Set(result).size).toBe(3);
    });
  });
});

// ─── appendChat ──────────────────────────────────────────────────────────────
describe('appendChat', () => {
  it('appends entries in order', () => {
    const store = useGame.getState();
    store.appendChat({ id: '1', seatIndex: 0, speakerName: 'A', text: 'Hello', timestamp: 1000 });
    store.appendChat({ id: '2', seatIndex: 1, speakerName: 'B', text: 'World', timestamp: 2000 });
    const log = useGame.getState().chatLog;
    expect(log).toHaveLength(2);
    expect(log[0].id).toBe('1');
    expect(log[1].id).toBe('2');
  });

  it('preserves timestamp order', () => {
    const store = useGame.getState();
    store.appendChat({ id: 'a', seatIndex: 0, speakerName: 'A', text: 'First', timestamp: 100 });
    store.appendChat({ id: 'b', seatIndex: 1, speakerName: 'B', text: 'Second', timestamp: 200 });
    const log = useGame.getState().chatLog;
    expect(log[0].timestamp).toBeLessThan(log[1].timestamp);
  });
});

// ─── registerAgent ────────────────────────────────────────────────────────────
describe('registerAgent', () => {
  it('stores agent ID at the given seat index', () => {
    useGame.getState().registerAgent(1, 'agent_abc');
    expect(useGame.getState().session.agentRegistry[1]).toBe('agent_abc');
  });

  it('stores multiple agents without overwriting others', () => {
    useGame.getState().registerAgent(1, 'agent_1');
    useGame.getState().registerAgent(2, 'agent_2');
    const reg = useGame.getState().session.agentRegistry;
    expect(reg[1]).toBe('agent_1');
    expect(reg[2]).toBe('agent_2');
  });
});

// ─── setGameMode ─────────────────────────────────────────────────────────────
describe('setGameMode', () => {
  it('resets agentRegistry when mode changes', () => {
    useGame.getState().registerAgent(1, 'agent_old');
    useGame.getState().setGameMode('solo');
    expect(useGame.getState().session.agentRegistry).toEqual({});
  });

  it('sets gameMode correctly', () => {
    useGame.getState().setGameMode('solo');
    expect(useGame.getState().session.gameMode).toBe('solo');
    useGame.getState().setGameMode('multiplayer');
    expect(useGame.getState().session.gameMode).toBe('multiplayer');
  });
});

// ─── AGENT_NAMES ─────────────────────────────────────────────────────────────
describe('AGENT_NAMES', () => {
  it('has a name for every class', () => {
    CLASSES.forEach((c) => {
      expect(AGENT_NAMES[c.id]).toBeTruthy();
    });
  });
});
