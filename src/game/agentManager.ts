/**
 * AgentManager — ElevenLabs Conversational AI for the D&D game.
 *
 * Each call to startAgentConversation() opens a fresh WebSocket session.
 * We end the previous session BEFORE starting the new one, with a small
 * delay to let the socket fully close before opening a new one.
 */
import { Conversation } from '@11labs/client';
import type { CharacterClass, ChatEntry } from './types';
import { AGENT_NAMES } from './agentConfig';

export const PRECREATED_AGENT_IDS: Record<CharacterClass | 'dm', string> = {
  dm:       'agent_4601kpvpt03zf32vpm01m4bqqggy',
  fighter:  'agent_4401kpvpv0bsfaraq81pqm4wtqyp',
  wizard:   'agent_1201kpvpvecsfd381njq9n4c6hdv',
  rogue:    'agent_1001kpvpvhdkfw5a4tyvz3d7j7dd',
  cleric:   'agent_0001kpvpvmxzecpvtp4jk4zpqa59',
  ranger:   'agent_9601kpvpw5j5eajakk51035g4xpw',
  paladin:  'agent_1701kpvpw7jdft0r3q6xwbsshz57',
};

type TranscriptCallback = (entry: ChatEntry) => void;
type ModeChangeCallback = (seatIndex: number, mode: 'speaking' | 'listening') => void;
type ErrorCallback = (error: string) => void;

interface AgentInfo {
  agentId: string;
  seatIndex: number;
  charName: string;
  className?: CharacterClass;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Wait until the socket is fully closed (readyState === CLOSED = 3) */
async function waitForSocketClosed(conv: Conversation, maxWaitMs = 3000): Promise<void> {
  const start = Date.now();
  while (conv.isOpen() && Date.now() - start < maxWaitMs) {
    await sleep(100);
  }
  // Extra buffer after isOpen() returns false
  await sleep(200);
}

class AgentManager {
  private agents: Map<number, AgentInfo> = new Map();
  private activeConversation: Conversation | null = null;
  private activeSeatIndex: number = -99;
  private ending = false;
  private starting = false;

  private onTranscript: TranscriptCallback = () => {};
  private onModeChange: ModeChangeCallback = () => {};
  private onError: ErrorCallback = () => {};

  setCallbacks(t: TranscriptCallback, m: ModeChangeCallback, e: ErrorCallback) {
    this.onTranscript = t;
    this.onModeChange = m;
    this.onError = e;
  }

  // ─── Init ──────────────────────────────────────────────────────────────────

  async initSoloSession(
    _humanClass: CharacterClass,
    _humanName: string,
    agentClasses: CharacterClass[],
    agentNames: string[],
  ): Promise<{ dmAgentId: string; playerAgentIds: Record<number, string> }> {
    const dmAgentId = PRECREATED_AGENT_IDS.dm;
    const playerAgentIds: Record<number, string> = {};
    this.agents.set(-1, { agentId: dmAgentId, seatIndex: -1, charName: 'The Dungeon Master' });
    agentClasses.forEach((cls, idx) => {
      const seatIndex = idx + 1;
      this.agents.set(seatIndex, {
        agentId: PRECREATED_AGENT_IDS[cls],
        seatIndex,
        charName: agentNames[idx] ?? AGENT_NAMES[cls],
        className: cls,
      });
      playerAgentIds[seatIndex] = PRECREATED_AGENT_IDS[cls];
    });
    return { dmAgentId, playerAgentIds };
  }

  async initMultiplayerSession(): Promise<{ dmAgentId: string }> {
    const dmAgentId = PRECREATED_AGENT_IDS.dm;
    this.agents.set(-1, { agentId: dmAgentId, seatIndex: -1, charName: 'The Dungeon Master' });
    return { dmAgentId };
  }

  hasSession(seatIndex: number): boolean {
    return this.agents.has(seatIndex);
  }

  // ─── Core: start a conversation ────────────────────────────────────────────

  async startAgentConversation(
    seatIndex: number,
    firstMessageOverride?: string,
  ): Promise<Conversation | null> {
    const agent = this.agents.get(seatIndex);
    if (!agent) return null;

    // Prevent concurrent starts
    if (this.starting) {
      console.warn('startAgentConversation called while another start is in progress');
      return null;
    }
    this.starting = true;

    // Cleanly end any existing session first, waiting for full close
    await this.endActiveConversation();

    try {
      const conv = await Conversation.startSession({
        agentId: agent.agentId,
        ...(firstMessageOverride
          ? { overrides: { agent: { firstMessage: firstMessageOverride } } }
          : {}),
        onConnect: ({ conversationId }) => {
          console.log(`Agent ${seatIndex} connected, conversation: ${conversationId}`);
        },
        onMessage: ({ message, source }) => {
          if (!message?.trim()) return;
          this.onTranscript({
            id: crypto.randomUUID(),
            seatIndex: agent.seatIndex,
            speakerName: agent.charName,
            className: agent.className,
            text: message,
            timestamp: Date.now(),
          });
        },
        onModeChange: ({ mode }) => {
          this.onModeChange(agent.seatIndex, mode);
        },
        onError: (msg) => {
          console.warn(`Agent ${seatIndex} error:`, msg);
          this.onError(String(msg));
        },
        onDisconnect: () => {
          console.log(`Agent ${seatIndex} disconnected`);
          if (this.activeSeatIndex === seatIndex) {
            this.activeConversation = null;
            this.activeSeatIndex = -99;
          }
        },
      });

      this.activeConversation = conv;
      this.activeSeatIndex = seatIndex;
      this.starting = false;

      // Mute mic by default — only unmute during human's turn
      // This prevents the audio worklet from sending chunks on a fresh socket
      try { conv.setMicMuted(true); } catch { /* ignore */ }

      return conv;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Failed to start conversation for seat ${seatIndex}:`, msg);
      this.onError(`Agent connection failed: ${msg}`);
      this.starting = false;
      return null;
    }
  }

  async startDMConversation(firstMessage?: string): Promise<Conversation | null> {
    return this.startAgentConversation(-1, firstMessage);
  }

  async startPlayerAgentTurn(seatIndex: number, context: string): Promise<Conversation | null> {
    const agent = this.agents.get(seatIndex);
    if (!agent) return null;
    const msg = context
      ? `It is your turn. The situation: ${context}. Declare your action in 1-2 sentences, in character.`
      : `It is your turn. Declare your action in 1-2 sentences, in character.`;
    return this.startAgentConversation(seatIndex, msg);
  }

  // ─── Active conversation controls ─────────────────────────────────────────

  sendContextualUpdate(text: string) {
    if (this.activeConversation?.isOpen()) {
      this.activeConversation.sendContextualUpdate(text);
    }
  }

  sendUserMessage(text: string) {
    if (this.activeConversation?.isOpen()) {
      this.activeConversation.sendUserMessage(text);
    }
  }

  /** Unmute mic for human turn, mute otherwise */
  setMicMuted(muted: boolean) {
    try { this.activeConversation?.setMicMuted(muted); } catch { /* ignore */ }
  }

  /** Enable mic for human to speak */
  enableMicForHuman() { this.setMicMuted(false); }

  /** Disable mic (agent speaking or between turns) */
  disableMic() { this.setMicMuted(true); }

  async endActiveConversation(): Promise<void> {
    if (!this.activeConversation || this.ending) return;
    this.ending = true;
    const conv = this.activeConversation;
    this.activeConversation = null;
    this.activeSeatIndex = -99;
    try {
      if (conv.isOpen()) {
        await conv.endSession();
        // Wait for the WebSocket to fully close before returning
        await waitForSocketClosed(conv);
      }
    } catch {
      // ignore
    } finally {
      this.ending = false;
    }
  }

  getActiveSeatIndex(): number { return this.activeSeatIndex; }
  isConversationActive(): boolean { return this.activeConversation?.isOpen() ?? false; }

  // ─── STT ──────────────────────────────────────────────────────────────────

  async transcribeAudio(blob: Blob): Promise<string> {
    try {
      const apiKey = (import.meta as any).env?.VITE_ELEVENLABS_API_KEY ?? '';
      const formData = new FormData();
      formData.append('file', blob, 'recording.webm');
      formData.append('model_id', 'scribe_v1');
      const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
        method: 'POST',
        headers: { 'xi-api-key': apiKey },
        body: formData,
      });
      if (!res.ok) throw new Error(`STT error ${res.status}`);
      const data = await res.json();
      return data.text ?? '';
    } catch (err) {
      console.warn('STT failed:', err);
      return '';
    }
  }

  terminateAll() {
    this.endActiveConversation().catch(() => {});
    this.agents.clear();
  }
}

export const agentManager = new AgentManager();
