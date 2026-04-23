/**
 * AgentManager — ElevenLabs Conversational AI for the D&D game.
 *
 * Architecture:
 * - ONE persistent DM session for narration, human prompts, round resolution.
 * - PER-TURN agent sessions for AI player characters — each agent speaks in
 *   their own voice. Session opens, agent declares action, session closes.
 */
import { VoiceConversation, TextConversation } from '@elevenlabs/client';
import type { CharacterClass, ChatEntry } from './types';
import { AGENT_NAMES } from './agentConfig';
import { VOICE_IDS, PLAYER_SYSTEM_PROMPTS } from './agentConfig';

// Callbacks set by AgentOverlay
let onDMTranscriptNotify: (() => void) | null = null;
let onDMModeChangeNotify: ((mode: 'speaking' | 'listening') => void) | null = null;
export function setDMTranscriptNotifier(fn: () => void) { onDMTranscriptNotify = fn; }
export function setDMModeChangeNotifier(fn: (mode: 'speaking' | 'listening') => void) { onDMModeChangeNotify = fn; }

export const PRECREATED_AGENT_IDS: Record<CharacterClass | 'dm', string> = {
  dm:       'agent_6401kpx3wwxzexvtg4snwyt9vpgm',
  fighter:  'agent_3801kpx3xavpfjcrnv4ayqnzzwyy',
  wizard:   'agent_3901kpx3xrs6fkkrsj4033gs4jjb',
  rogue:    'agent_2901kpx3y4hae9mscwt98vxsd7ry',
  cleric:   'agent_7801kpx3ykf6f68r5tm56h8ca9ag',
  ranger:   'agent_9201kpx3z1n7fk6aj6yyv0jg6vjz',
  paladin:  'agent_4401kpx3zamdfwzrhaqgvb6e9r00',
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

class AgentManager {
  private agents: Map<number, AgentInfo> = new Map();
  private dmSession: VoiceConversation | null = null;
  private agentSession: VoiceConversation | null = null; // current per-turn agent session
  private activeAgentSeat: number = -1; // seat index of the currently speaking agent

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

  // ─── Persistent DM session ─────────────────────────────────────────────────

  async startDMSession(): Promise<VoiceConversation | null> {
    const agent = this.agents.get(-1);
    if (!agent) return null;

    console.log('[AgentManager] Starting DM session');

    try {
      const conv = await VoiceConversation.startSession({
        agentId: agent.agentId,
        connectionType: 'websocket',
        overrides: { agent: { language: 'en' } },

        onStatusChange: ({ status }) => {
          console.log(`DM session status: ${status}`);
        },

        onConnect: ({ conversationId }) => {
          console.log(`DM session connected: ${conversationId}`);
        },

        onMessage: ({ message }) => {
          if (!message?.trim()) return;
          this.onTranscript({
            id: crypto.randomUUID(),
            seatIndex: -1,
            speakerName: 'The Dungeon Master',
            className: undefined,
            text: message,
            timestamp: Date.now(),
          });
          // Notify any waiters that the DM finished speaking
          onDMTranscriptNotify?.();
        },

        onModeChange: ({ mode }) => {
          this.onModeChange(-1, mode);
          onDMModeChangeNotify?.(mode);
        },

        onError: (msg, ctx) => {
          console.warn('DM session error:', msg, ctx);
          this.onError(String(msg));
        },

        onDisconnect: () => {
          console.log('DM session disconnected');
          this.dmSession = null;
        },
      });

      this.dmSession = conv;
      return conv;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[AgentManager] Failed to start DM session:', msg);
      this.onError(`DM connection failed: ${msg}`);
      return null;
    }
  }

  async endDMSession(): Promise<void> {
    const session = this.dmSession;
    if (!session || !session.isOpen()) { this.dmSession = null; return; }
    try {
      await session.endSession();
      let waited = 0;
      while (session.isOpen() && waited < 3000) { await sleep(100); waited += 100; }
    } catch { /* ignore */ }
    this.dmSession = null;
  }

  // ─── Per-turn agent TTS ────────────────────────────────────────────────────

  /**
   * Generate an agent's action text via LLM, then speak it via TTS in their voice.
   * Returns the spoken text so it can be added to the chat log.
   */
  async playAgentTurn(
    seatIndex: number,
    context: string,
    onSpeakStart?: () => void,
  ): Promise<string> {
    const agent = this.agents.get(seatIndex);
    if (!agent) return '';

    const apiKey = (import.meta as any).env?.VITE_ELEVENLABS_API_KEY ?? '';
    const voiceId = VOICE_IDS[agent.className ?? 'fighter'] ?? VOICE_IDS.fighter;

    console.log(`[AgentManager] Agent turn for seat ${seatIndex} (${agent.charName})`);

    // Step 1: Get intelligent response via TextConversation
    // Use firstMessage override so the agent speaks immediately on connect
    // without needing sendUserMessage (which arrives too late over WebRTC)
    let actionText = '';
    try {
      actionText = await new Promise<string>((resolve) => {
        const timeout = setTimeout(() => resolve(''), 15000);
        let responded = false;
        let conv: any = null;

        const prompt = `RESPOND IN ENGLISH ONLY. You are ${agent.charName}. ` +
          `Context: ${context} ` +
          `Declare your action for this turn in 1-2 sentences, in character. Be specific.`;

        TextConversation.startSession({
          agentId: agent.agentId,
          overrides: {
            agent: {
              language: 'en',
              firstMessage: prompt,
            },
          },

          onConnect: ({ conversationId }) => {
            console.log(`[AgentManager] Text session for ${agent.charName}: ${conversationId}`);
          },

          onMessage: ({ message, source }) => {
            if (!responded && message?.trim() && source !== 'user') {
              responded = true;
              clearTimeout(timeout);
              // Close session after getting response
              if (conv?.isOpen()) conv.endSession().catch(() => {});
              resolve(message.trim());
            }
          },

          onError: (err) => {
            console.warn(`Text session error for ${agent.charName}:`, err);
            if (!responded) { responded = true; clearTimeout(timeout); resolve(''); }
          },

          onDisconnect: () => {
            if (!responded) { responded = true; clearTimeout(timeout); resolve(''); }
          },
        }).then((c) => {
          conv = c;
          // Safety close after 14s
          setTimeout(() => { if (c.isOpen()) c.endSession().catch(() => {}); }, 14000);
        }).catch((err) => {
          console.warn(`Failed to start text session for ${agent.charName}:`, err);
          if (!responded) { responded = true; clearTimeout(timeout); resolve(''); }
        });
      });
    } catch (err) {
      console.warn(`[AgentManager] Text session failed for seat ${seatIndex}:`, err);
    }

    // Fallback if text session failed
    if (!actionText) {
      const fallbacks: Record<string, string> = {
        fighter: `${agent.charName} grips their weapon. "We move now."`,
        wizard: `${agent.charName} traces a rune. "There is a pattern here we must not ignore."`,
        rogue: `${agent.charName} leans back. "I know a way in. Leave it to me."`,
        cleric: `${agent.charName} clasps their hands. "The light will guide us."`,
        ranger: `${agent.charName} nods. "I'll scout ahead."`,
        paladin: `${agent.charName} rises. "By my oath, justice will be done."`,
      };
      actionText = fallbacks[agent.className ?? ''] ?? `${agent.charName} takes action.`;
    }

    // Step 2: Emit transcript to chat log
    this.onTranscript({
      id: crypto.randomUUID(),
      seatIndex,
      speakerName: agent.charName,
      className: agent.className,
      text: actionText,
      timestamp: Date.now(),
    });

    // Step 3: Speak via TTS in the agent's own voice
    try {
      onSpeakStart?.();
      const ttsRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: actionText,
          model_id: 'eleven_flash_v2_5',
          voice_settings: { stability: 0.5, similarity_boost: 0.8 },
        }),
      });

      if (ttsRes.ok) {
        const audioBlob = await ttsRes.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        this.onModeChange(seatIndex, 'speaking');
        await new Promise<void>((resolve) => {
          audio.onended = () => { URL.revokeObjectURL(audioUrl); this.onModeChange(seatIndex, 'listening'); resolve(); };
          audio.onerror = () => { URL.revokeObjectURL(audioUrl); resolve(); };
          audio.play().catch(() => resolve());
        });
      }
    } catch (err) {
      console.warn(`[AgentManager] TTS failed for seat ${seatIndex}:`, err);
    }

    return actionText;
  }

  // ─── Per-turn agent session (kept for reference, not used) ────────────────

  /**
   * Open a session for an AI player agent so they speak in their own voice.
   * Pass the context so the agent knows what to say.
   */
  async startAgentTurn(
    seatIndex: number,
    context: string,
    actionPrompt: string,
  ): Promise<VoiceConversation | null> {
    const agent = this.agents.get(seatIndex);
    if (!agent) return null;

    // Close any previous agent session first
    await this.endAgentSession();

    console.log(`[AgentManager] Starting agent session for seat ${seatIndex} (${agent.charName})`);
    this.activeAgentSeat = seatIndex;

    try {
      const conv = await VoiceConversation.startSession({
        agentId: agent.agentId,
        connectionType: 'websocket',
        overrides: {
          agent: {
            language: 'en',
            firstMessage: `In English only. You are ${agent.charName}. Context: ${context}. ${actionPrompt}`,
          },
        },

        onStatusChange: ({ status }) => {
          console.log(`Agent ${agent.charName} status: ${status}`);
        },

        onConnect: ({ conversationId }) => {
          console.log(`Agent ${agent.charName} connected: ${conversationId}`);
          // Context is already baked into firstMessage override — no extra send needed
        },

        onMessage: ({ message }) => {
          if (!message?.trim()) return;
          this.onTranscript({
            id: crypto.randomUUID(),
            seatIndex,
            speakerName: agent.charName,
            className: agent.className,
            text: message,
            timestamp: Date.now(),
          });
        },

        onModeChange: ({ mode }) => {
          this.onModeChange(seatIndex, mode);
        },

        onError: (msg, ctx) => {
          console.warn(`Agent ${agent.charName} error:`, msg, ctx);
        },

        onDisconnect: () => {
          console.log(`Agent ${agent.charName} disconnected`);
          if (this.activeAgentSeat === seatIndex) {
            this.agentSession = null;
            this.activeAgentSeat = -1;
          }
        },
      });

      this.agentSession = conv;
      return conv;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[AgentManager] Failed to start agent session for seat ${seatIndex}:`, msg);
      this.activeAgentSeat = -1;
      return null;
    }
  }

  async endAgentSession(): Promise<void> {
    const session = this.agentSession;
    if (!session || !session.isOpen()) { this.agentSession = null; return; }
    try {
      await session.endSession();
      let waited = 0;
      while (session.isOpen() && waited < 3000) { await sleep(100); waited += 100; }
    } catch { /* ignore */ }
    this.agentSession = null;
    this.activeAgentSeat = -1;
  }

  isAgentSessionReady(): boolean {
    return this.agentSession?.isOpen() ?? false;
  }

  async waitForAgentSessionReady(maxMs = 8000): Promise<boolean> {
    const start = Date.now();
    while (!this.isAgentSessionReady() && Date.now() - start < maxMs) {
      await sleep(100);
    }
    return this.isAgentSessionReady();
  }

  // ─── DM session inject ─────────────────────────────────────────────────────

  sendContext(text: string): void {
    if (!this.dmSession?.isOpen()) return;
    this.dmSession.sendContextualUpdate(text);
  }

  speak(text: string): void {
    if (!this.dmSession?.isOpen()) return;
    this.dmSession.sendUserMessage(text);
  }

  // ─── Session readiness ─────────────────────────────────────────────────────

  isSessionReady(): boolean {
    return this.dmSession?.isOpen() ?? false;
  }

  async waitForSessionReady(maxMs = 5000): Promise<boolean> {
    const start = Date.now();
    while (!this.isSessionReady() && Date.now() - start < maxMs) {
      await sleep(100);
    }
    return this.isSessionReady();
  }

  // ─── Mic controls ─────────────────────────────────────────────────────────

  enableMicForHuman() {
    this.dmSession?.setMicMuted(false);
  }

  disableMic() {
    this.dmSession?.setMicMuted(true);
  }

  // ─── Backward-compat wrappers ──────────────────────────────────────────────

  sendContextualUpdate(text: string) { this.sendContext(text); }
  sendUserMessage(text: string) { this.speak(text); }
  isConversationActive(): boolean { return this.isSessionReady(); }

  getActiveSeatIndex(): number {
    if (this.activeAgentSeat >= 0) return this.activeAgentSeat;
    return this.isSessionReady() ? -1 : -99;
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────

  terminateAll() {
    this.endAgentSession().catch(() => {});
    this.endDMSession().catch(() => {});
    this.agents.clear();
  }

  // ─── STT ──────────────────────────────────────────────────────────────────

  async transcribeAudio(blob: Blob): Promise<string> {
    try {
      const apiKey = (import.meta as any).env?.VITE_ELEVENLABS_API_KEY ?? '';
      const formData = new FormData();
      formData.append('file', blob, 'recording.webm');
      formData.append('model_id', 'scribe_v1');
      formData.append('language_code', 'en'); // force English transcription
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
}

export const agentManager = new AgentManager();
