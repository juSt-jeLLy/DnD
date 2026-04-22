# Design Document — Game Mode Selection & AI Agents

## Overview

This document describes the technical design for adding two game modes (Solo Adventure and Shared Table) to the D&D tavern app, along with ElevenLabs Conversational AI agents for player companions and the Dungeon Master.

**Solo Adventure** — one human player, three AI player companions (ElevenLabs agents), one AI DM. Camera stays fixed at the human's seat. AI agents take turns automatically.

**Shared Table** — all seats are human players (existing room-code flow). One AI DM. Camera shifts to the active player's seat on every turn advance.

All changes are additive. The existing setup flow, scene, and store are extended rather than replaced.

---

## Architecture

```mermaid
graph TD
    App["App.tsx (phase router)"]
    App --> ModeSelect["ModeSelect (new phase: mode-select)"]
    App --> Landing["Landing (existing)"]
    App --> SoloSetup["SoloSetup (new phase: solo-setup)"]
    App --> SetupPlayers["SetupPlayers (existing, multiplayer only)"]
    App --> SetupDM["SetupDM (existing, multiplayer only)"]
    App --> SetupCode["SetupCode (existing, multiplayer only)"]
    App --> Seating["Seating (existing, multiplayer only)"]
    App --> Entering["Entering (existing)"]
    App --> Table["Table phase"]

    Table --> TavernScene["TavernScene (3D canvas)"]
    Table --> AgentOverlay["AgentOverlay (HTML overlay)"]
    AgentOverlay --> SpeechBubbles["SpeechBubbles"]
    AgentOverlay --> ChatLog["ChatLog"]
    AgentOverlay --> TurnInput["TurnInput (human turn)"]

    TavernScene --> CameraRig["CameraRig (reads mySeat)"]

    Store["Zustand Store (extended)"]
    Store --> AgentManager["AgentManager (singleton service)"]
    AgentManager --> ElevenLabsSDK["@11labs/client Conversation"]
```

### Phase flow

```
mode-select
    ├── Solo Adventure → solo-setup → entering → table
    └── Shared Table   → landing → setup-players → setup-dm → setup-code → seating → entering → table
```

The existing `landing` phase runs the candle animation. In Solo Adventure it is skipped (mode-select replaces it as the entry point). In Shared Table the existing flow is preserved exactly.

---

## New & Modified Files

| File | Status | Purpose |
|------|--------|---------|
| `src/game/store.ts` | Modified | Add `gameMode`, `agentRegistry`, new phases, new actions |
| `src/game/types.ts` | Modified | Extend `SessionConfig`, add `GameMode`, `AgentRegistry`, `ChatEntry` types |
| `src/game/agentConfig.ts` | New | System prompts, first messages, voice IDs, mission knowledge base |
| `src/game/agentManager.ts` | New | Singleton service wrapping `@11labs/client` Conversation |
| `src/components/setup/ModeSelect.tsx` | New | Mode selection screen (Tome layout) |
| `src/components/setup/SoloSetup.tsx` | New | Solo character setup (seat 0 only, AI seat placeholders) |
| `src/components/scene/AgentOverlay.tsx` | New | Container for SpeechBubbles + ChatLog + TurnInput |
| `src/components/scene/SpeechBubble.tsx` | New | Per-seat speech bubble HTML overlay |
| `src/components/scene/ChatLog.tsx` | New | Scrollable collapsible chat log |
| `src/components/scene/TurnInput.tsx` | New | Human turn text/mic input |
| `src/App.tsx` | Modified | Add `mode-select` and `solo-setup` to phase router |

---

## Data Models

### Extended `types.ts`

```typescript
export type GameMode = 'solo' | 'multiplayer';

// Maps seat index → ElevenLabs agent ID
export type AgentRegistry = Record<number, string>;

export interface ChatEntry {
  id: string;               // uuid
  seatIndex: number;        // -1 = DM
  speakerName: string;
  className?: CharacterClass;
  text: string;
  timestamp: number;
}

// Extended SessionConfig
export interface SessionConfig {
  players: number;
  aiDM: boolean;
  code: string;
  seats: Seat[];
  mySeat: number;
  gameMode: GameMode;           // NEW
  agentRegistry: AgentRegistry; // NEW — seat → agentId
  dmAgentId?: string;           // NEW
}
```

### Extended Zustand store shape

```typescript
type Phase =
  | 'mode-select'    // NEW — first screen
  | 'landing'
  | 'setup-players'
  | 'setup-dm'
  | 'setup-code'
  | 'seating'
  | 'solo-setup'     // NEW — solo character config
  | 'entering'
  | 'table';

interface GameState {
  // existing fields unchanged ...
  chatLog: ChatEntry[];          // NEW
  turnState: TurnState;          // NEW

  // new actions
  setGameMode: (m: GameMode) => void;
  registerAgent: (seatIndex: number, agentId: string) => void;
  registerDmAgent: (agentId: string) => void;
  appendChat: (entry: ChatEntry) => void;
  setActiveSeatAndSync: (seat: number) => void;  // advances + syncs mySeat in multiplayer
}

type TurnState = 'idle' | 'human-input' | 'agent-thinking' | 'dm-narrating';
```

---

## Component Designs

### `ModeSelect.tsx`

Uses the existing `Tome` component. Left page: flavour text. Right page: two option buttons.

```
┌─────────────────────┬─────────────────────┐
│  CHAPTER  I         │  CHOOSE YOUR PATH   │
│                     │                     │
│  The table awaits.  │  ┌───────────────┐  │
│  Will you face      │  │ Solo Adventure│  │
│  fate alone, or     │  │ One soul, three│  │
│  share it with      │  │ companions...  │  │
│  others?            │  └───────────────┘  │
│                     │  ┌───────────────┐  │
│                     │  │ Shared Table  │  │
│                     │  │ Many souls,   │  │
│                     │  │ one fate...   │  │
│                     │  └───────────────┘  │
└─────────────────────┴─────────────────────┘
```

On selection: calls `setGameMode(mode)` then `setPhase('solo-setup' | 'landing')`.

### `SoloSetup.tsx`

Simplified version of `Seating.tsx`. Left page: seat 0 name + class picker. Right page: three AI companion placeholders showing auto-assigned class names.

Auto-assignment logic (deterministic, no randomness after human picks):
```typescript
function assignAgentClasses(humanClass: CharacterClass): CharacterClass[] {
  const pool = CLASSES.map(c => c.id).filter(id => id !== humanClass);
  // Take first 3 from pool (stable order from CLASSES array)
  return pool.slice(0, 3);
}
```

On submit: `claimSeat(0, cls, name)` → auto-claim seats 1–3 → `setPhase('entering')`.

### `AgentOverlay.tsx`

Rendered as a sibling of `TavernScene` inside the `table` phase div. Uses `position: absolute, inset: 0, pointer-events: none` so it overlays the canvas without blocking mouse events (except interactive elements).

```tsx
export function AgentOverlay() {
  const gameMode = useGame(s => s.session.gameMode);
  const activeSeat = useGame(s => s.activeSeat);
  const mySeat = useGame(s => s.session.mySeat);
  const turnState = useGame(s => s.turnState);

  return (
    <div className="absolute inset-0 pointer-events-none">
      <SpeechBubbles />
      <ChatLog />
      {turnState === 'human-input' && activeSeat === mySeat && (
        <TurnInput />
      )}
    </div>
  );
}
```

### `SpeechBubble.tsx`

Positioned using CSS `position: absolute` with coordinates derived from projecting the 3D seat position to screen space. Uses a `useEffect` that reads `seatPosition(i, total)` and projects via a shared Three.js camera ref exposed through a React context.

```
┌──────────────────────────┐
│ Kael · Fighter           │  ← font-title, accent color
│ "I'll take the left      │  ← font-scribe italic
│  flank. Cover me."       │
└──────────────────────────┘
         ▼  (pointer toward character)
```

Fade in: `opacity 0 → 1` over 300ms. Auto-fade after 8s or when next speaker starts.

### `ChatLog.tsx`

Fixed bottom-right, `w-80`, collapsible. Each entry:
```
[accent dot] Kael (Fighter)    ← font-title, small
  "I'll take the left flank."  ← font-scribe italic
```

Auto-scrolls to bottom on new entry. Collapse button toggles `h-0 overflow-hidden`.

### `TurnInput.tsx`

Shown only when `turnState === 'human-input'`. Fixed bottom-center.

```
┌─────────────────────────────────────────┐
│  Your turn, [CharName]...               │
│  ┌─────────────────────────────────┐    │
│  │ Describe your action...         │ 🎤 │
│  └─────────────────────────────────┘    │
│                          [TAKE ACTION →]│
└─────────────────────────────────────────┘
```

Mic button uses `@11labs/client` speech-to-text (or browser `SpeechRecognition` as fallback).

---

## Agent Configuration (`agentConfig.ts`)

### System prompt templates

```typescript
export const DM_SYSTEM_PROMPT = `
You are the Dungeon Master of a D&D 5e campaign set in the city of Thornwall and its surroundings.
You are authoritative, world-building, and impartial. You narrate outcomes, describe environments,
voice NPCs, and adjudicate rules. You know every secret of this world.
Keep responses concise (2-4 sentences) unless the player asks for more detail.
The current available missions are: The Ember Vault and The Betrayal at Thornwall.
Always stay in character. Never break the fourth wall.
`;

export const DM_FIRST_MESSAGE = `
The candles gutter as you take your seats. Outside, Thornwall sleeps uneasily — 
two shadows hang over the city tonight. The Ember Shard has been stolen, 
and a traitor walks among the city guard. Which thread will you pull first?
`;

export const PLAYER_SYSTEM_PROMPTS: Record<CharacterClass, string> = {
  fighter: `You are a D&D fighter at a tavern table. You speak plain and iron-hard, each word a hammer stroke. 
You are direct, pragmatic, and loyal. You favour action over deliberation. 
Keep responses to 1-2 sentences. Stay in character at all times.`,

  wizard: `You are a D&D wizard at a tavern table. You speak in measured, ancient tones, as if reading from a half-forgotten scroll.
You are analytical, cautious, and deeply knowledgeable. You often reference arcane lore.
Keep responses to 1-2 sentences. Stay in character at all times.`,

  rogue: `You are a D&D rogue at a tavern table. You speak low and quick, always a half-smile hidden in your words.
You are cunning, self-interested but reliable, and always watching the exits.
Keep responses to 1-2 sentences. Stay in character at all times.`,

  cleric: `You are a D&D cleric at a tavern table. You speak soft and warm, with the cadence of prayer.
You are compassionate, principled, and guided by your deity. You seek to heal and protect.
Keep responses to 1-2 sentences. Stay in character at all times.`,

  ranger: `You are a D&D ranger at a tavern table. You speak spare and observant, with weather in your vowels.
You are self-sufficient, attuned to nature, and wary of crowds. You notice what others miss.
Keep responses to 1-2 sentences. Stay in character at all times.`,

  paladin: `You are a D&D paladin at a tavern table. You speak solemn and resonant, each word an oath.
You are honourable, unwavering, and bound by a sacred code. You do not compromise on justice.
Keep responses to 1-2 sentences. Stay in character at all times.`,
};

export const PLAYER_FIRST_MESSAGES: Record<CharacterClass, string> = {
  fighter:  "Right. Let's hear what trouble's on offer tonight.",
  wizard:   "I have studied the stars. Something stirs in Thornwall. Let us proceed carefully.",
  rogue:    "Two jobs on the board already? Someone's been busy. I'm listening.",
  cleric:   "May the light guide our choices tonight. I am ready to serve.",
  ranger:   "I tracked something through the Ashwood yesterday. Could be connected.",
  paladin:  "I have sworn to protect this city. Whatever threatens it, we face it together.",
};
```

### Voice ID mapping

Voice IDs are resolved at runtime via `search_voices`. The mapping below uses descriptive search terms; the `AgentManager` searches and caches the best match.

```typescript
export const VOICE_SEARCH_TERMS: Record<CharacterClass | 'dm', string> = {
  fighter:  'gruff male warrior deep',
  wizard:   'elderly scholarly measured',
  rogue:    'smooth quick mischievous',
  cleric:   'warm gentle soft female',
  ranger:   'weathered calm outdoors',
  paladin:  'solemn resonant noble male',
  dm:       'deep authoritative narrator dramatic',
};
```

### Mission knowledge base document

```markdown
# Thornwall Mission Briefing

## Mission 1: The Ember Vault

**Objective:** Retrieve the Ember Shard, a stolen magical artifact, from the Ashwood Bandits.

**Background:** The Ember Shard — a fist-sized crystal that radiates warmth and minor fire resistance — 
was stolen from the Merchant Guild of Thornwall three nights ago. The thieves are the Ashwood Bandits, 
led by Kael Duskmantle, who have retreated to their stronghold deep in the Ashwood Forest, 
two hours east of Thornwall.

**Key NPCs:**
- Kael Duskmantle: Bandit lord, scarred, cunning, wields a flaming short sword. 
  He stole the Shard on commission — someone hired him.
- Guildmaster Aldric Vane: Merchant Guild leader who posted the bounty. 
  He is nervous and evasive when asked about the Shard's true purpose.

**Reward:** 500 gold pieces from the Merchant Guild. 
The Ember Shard grants minor fire resistance (advantage on saving throws vs fire) 
to whoever carries it.

**Complications:** The stronghold has 12 bandits, two guard dogs, and a trapped entrance. 
Kael will parley before fighting if approached diplomatically.

---

## Mission 2: The Betrayal at Thornwall

**Objective:** Identify the traitor within the Thornwall City Guard before the next moon rises 
(three in-game days).

**Background:** Someone inside the City Guard is leaking patrol routes and safe-house locations 
to the Crimson Veil thieves' guild. Three merchants have been robbed in areas that were 
supposedly under guard protection. Captain Mira Solenne has asked for outside help — 
she cannot trust her own officers.

**Key NPCs:**
- Captain Mira Solenne: Guard commander, honourable, exhausted. She suspects three officers 
  but has no proof. She will share patrol logs if the party earns her trust.
- Aldric Vane: Also appears in this mission — he has been seen meeting with a Crimson Veil 
  fence in the Guild Quarter. His involvement in both missions is not a coincidence.
- Sergeant Bram Holloway: One of the three suspects. Gruff, defensive, but possibly innocent.
- Officer Lena Croft: Second suspect. Ambitious, recently promoted, has new expensive boots.
- Officer Daven Marsh: Third suspect. Quiet, keeps to himself, has a sick child to pay for.

**Evidence locations:**
- Guard barracks: Patrol logs, personal effects of suspects.
- Dockside Tavern (The Rusted Anchor): Crimson Veil fence meets contacts here at midnight.
- Guild Quarter: Aldric Vane's private ledger contains suspicious payments.

**Reward:** A letter of commendation from the City Council (opens doors with nobility) 
and a safe house in the Guild Quarter (free lodging, storage, and a contact network).

**The Truth:** Aldric Vane hired both Kael Duskmantle AND the traitor guard. 
He is orchestrating chaos to drive down property values so he can buy the Guild Quarter cheaply. 
The traitor is Officer Lena Croft — she needed money for her family's debts.
```

---

## Agent Manager (`agentManager.ts`)

The `AgentManager` is a singleton (not a React component) that manages ElevenLabs Conversational AI sessions. It uses `@11labs/client` in headless mode.

```typescript
import { Conversation } from '@11labs/client';

interface AgentSession {
  conversation: Conversation;
  agentId: string;
  seatIndex: number; // -1 = DM
}

class AgentManager {
  private sessions: Map<number, AgentSession> = new Map();
  private onTranscript: (seatIndex: number, text: string) => void;

  async createPlayerAgent(
    seatIndex: number,
    cls: CharacterClass,
    charName: string,
    agentId: string
  ): Promise<void>

  async createDmAgent(agentId: string): Promise<void>

  async triggerAgentTurn(seatIndex: number, context: string): Promise<void>

  async sendToAgent(seatIndex: number, message: string): Promise<void>

  terminateAll(): void
}

export const agentManager = new AgentManager();
```

**Headless mode:** `Conversation.startSession({ agentId, clientTools: {}, onMessage })` — no DOM widget is rendered. The `onMessage` callback fires with `{ message, source }` where `source === 'ai'` gives the agent's text, which is routed to `appendChat` in the Zustand store.

**Agent creation flow (Solo Adventure):**

```mermaid
sequenceDiagram
    participant SoloSetup
    participant AgentManager
    participant ElevenLabsAPI
    participant Store

    SoloSetup->>AgentManager: initSoloSession(seats, humanSeat)
    AgentManager->>ElevenLabsAPI: create_agent(DM config)
    ElevenLabsAPI-->>AgentManager: dmAgentId
    AgentManager->>ElevenLabsAPI: add_knowledge_base(dmAgentId, missions)
    loop for each agent seat
        AgentManager->>ElevenLabsAPI: create_agent(player config)
        ElevenLabsAPI-->>AgentManager: playerAgentId
        AgentManager->>ElevenLabsAPI: add_knowledge_base(playerAgentId, missions)
        AgentManager->>Store: registerAgent(seatIndex, playerAgentId)
    end
    AgentManager->>Store: registerDmAgent(dmAgentId)
    AgentManager->>Store: setPhase('entering')
```

---

## Turn Controller State Machine

```
                    ┌─────────────────────────────────────────┐
                    │              TURN STATES                 │
                    └─────────────────────────────────────────┘

    advanceTurn()
         │
         ▼
    ┌─────────┐    activeSeat === mySeat    ┌──────────────┐
    │  idle   │ ─────────────────────────► │ human-input  │
    └─────────┘                            └──────────────┘
         │                                       │
         │  activeSeat is agent seat             │ player submits action
         ▼                                       ▼
    ┌───────────────┐                    ┌──────────────────┐
    │ agent-thinking│                    │  dm-narrating    │
    └───────────────┘                    └──────────────────┘
         │                                       │
         │ agent response complete               │ DM narration complete
         ▼                                       ▼
    ┌──────────────────┐                  advanceTurn()
    │  dm-narrating    │
    └──────────────────┘
         │
         │ DM narration complete
         ▼
    advanceTurn()
```

In **Shared Table** mode, `human-input` is the only state that matters — there are no agent seats, so the turn controller simply waits for the active human to submit, sends to DM, waits for narration, then calls `advanceTurn()` (which also updates `mySeat`).

---

## Camera Behaviour

### Solo Adventure
`CameraRig` reads `session.mySeat` which is always 0. `setActiveSeatAndSync` does NOT update `mySeat` when `gameMode === 'solo'`.

### Shared Table
`setActiveSeatAndSync(seat)` sets both `activeSeat` and `session.mySeat` to `seat`. `CameraRig` reacts to `mySeat` change via its existing `useEffect([mySeat, players])` which resets `targetEye` and `targetLook` — producing a smooth lerp to the new seat's perspective.

```typescript
// In store.ts
setActiveSeatAndSync: (seat) =>
  set((s) => ({
    activeSeat: seat,
    session: s.session.gameMode === 'multiplayer'
      ? { ...s.session, mySeat: seat }
      : s.session,
  })),
```

---

## ElevenLabs SDK Integration

### Package
```bash
npm install @11labs/client
```

### Headless conversation start
```typescript
import { Conversation } from '@11labs/client';

const conversation = await Conversation.startSession({
  agentId: agentId,
  onMessage: ({ message, source }) => {
    if (source === 'ai') {
      store.getState().appendChat({
        id: crypto.randomUUID(),
        seatIndex,
        speakerName: charName,
        className: cls,
        text: message,
        timestamp: Date.now(),
      });
    }
  },
  onError: (error) => {
    console.warn(`Agent ${seatIndex} error:`, error);
  },
});
```

No `<ElevenLabsConvai>` widget component is used. The `Conversation` class handles WebSocket connection, audio streaming, and transcript callbacks internally.

### Speech-to-text (human mic input)
```typescript
// Uses ElevenLabs STT via fetch (not the Conversation SDK)
async function transcribeAudio(blob: Blob): Promise<string> {
  const formData = new FormData();
  formData.append('file', blob, 'recording.webm');
  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: { 'xi-api-key': import.meta.env.VITE_ELEVENLABS_API_KEY },
    body: formData,
  });
  const data = await res.json();
  return data.text ?? '';
}
```

---

## Correctness Properties

The following properties are suitable for property-based testing with fast-check.

### Property 1: Solo mode never changes mySeat
*For any sequence of `setActiveSeatAndSync(i)` calls where `gameMode === 'solo'`, `session.mySeat` SHALL remain 0.*

### Property 2: Multiplayer mode always syncs mySeat
*For any `setActiveSeatAndSync(i)` call where `gameMode === 'multiplayer'` and `i` is in `[0, players-1]`, `session.mySeat` SHALL equal `i` after the call.*

### Property 3: Agent class assignment excludes human class
*For any `humanClass` in CLASSES, `assignAgentClasses(humanClass)` SHALL return an array of length 3 containing no element equal to `humanClass`.*

### Property 4: Agent class assignment produces distinct classes
*For any `humanClass`, `assignAgentClasses(humanClass)` SHALL return an array with no duplicate elements.*

### Property 5: Chat log append is monotonically ordered
*For any sequence of `appendChat` calls, the `chatLog` array SHALL be ordered by `timestamp` ascending (entries are appended, never reordered).*

### Property 6: Agent registry is injective
*For any sequence of `registerAgent(seatIndex, agentId)` calls, no two distinct seat indices SHALL map to the same `agentId`.*

### Property 7: Turn state machine valid transitions
*The `turnState` SHALL only transition along the edges defined in the state machine diagram. Invalid transitions (e.g., `idle → dm-narrating`) SHALL be rejected.*

### Property 8: advanceTurn wraps correctly
*For any `activeSeat` in `[0, players-1]`, calling `advanceTurn()` SHALL set `activeSeat` to `(activeSeat + 1) % players`.*

---

## Error Handling

| Scenario | Behaviour |
|----------|-----------|
| ElevenLabs agent creation fails | Show Tome-styled error, stay on `solo-setup`, allow retry |
| Agent turn API error | Log to ChatLog as `[Agent name] remained silent.`, advance turn after 2s |
| DM narration API error | Log to ChatLog as `[The DM pauses, lost in thought.]`, advance turn after 2s |
| STT transcription fails | Show inline error in TurnInput, keep `human-input` state, allow retry |
| Network disconnect mid-session | Show toast notification, attempt reconnect once, then degrade gracefully |

---

## Testing Strategy

### Unit tests (example-based) — `src/test/gameModes.test.ts`
- `setActiveSeatAndSync` in solo mode does not change `mySeat`
- `setActiveSeatAndSync` in multiplayer mode sets `mySeat`
- `assignAgentClasses(humanClass)` returns 3 distinct classes excluding human class
- `appendChat` appends in order
- `advanceTurn` wraps at `players`

### Property-based tests — `src/test/gameModes.property.test.ts`
- Properties 1–8 above, using fast-check
- `fc.constantFrom(...CLASSES.map(c => c.id))` for class arbitraries
- `fc.integer({ min: 0, max: 3 })` for seat indices

### Integration / smoke tests (manual)
- Mode select screen renders both options
- Solo setup auto-assigns 3 agent classes
- Agent overlay renders speech bubbles and chat log
- TurnInput appears only on human turn
- Camera shifts in multiplayer, stays fixed in solo
