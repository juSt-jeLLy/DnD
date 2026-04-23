# The Shared Table — A Voice-Driven D&D Experience

> *A multiplayer tabletop RPG where an AI Dungeon Master narrates your adventure in real time, every player speaks in their own voice, and the story evolves based on what you actually say.*

Built for the **ElevenLabs × Kiro Hackathon** using spec-driven development in Kiro and the full ElevenLabs API suite.

---

## What It Is

The Shared Table is a browser-based D&D 5e experience set in the city of **Thornwall**. Players gather around a 3D tavern table, choose their character class, and play through a living narrative driven entirely by voice AI.

The core innovation: **every character at the table has their own distinct voice**. The Dungeon Master speaks in a deep, resonant baritone. The Fighter barks in a gruff warrior's voice. The Wizard speaks in measured, ancient tones. The Rogue whispers with a half-smile. When you speak your action, the DM narrates the outcome — and the story continues, in context, to the next player.

---

## The Main Mode: Shared Table (Multiplayer)

This is the heart of the project. Up to 6 players sit at the same table, each claiming a seat and choosing a character class. One browser session, multiple humans, one AI Dungeon Master orchestrating everything.

### How a Round Works

```
DM opens the session → speaks the scene (Thornwall, two missions available)
    ↓
Player 1's turn → DM asks what they want to do (by name, in context)
    ↓
Player 1 types or speaks their action
    ↓
DM narrates the outcome (2-3 sentences, contextual, building on everything said so far)
    ↓
Camera shifts to Player 2's seat → DM asks Player 2 what they want to do
    ↓
... continues through all players ...
    ↓
DM resolves the round with a combined narrative of all actions
    ↓
Next round begins
```

Every DM response carries the full context of what came before — player names, declared actions, the mission they chose, the NPCs they've encountered. The story is genuinely continuous.

### Character Classes & Voices

Each class has a distinct ElevenLabs voice and personality:

| Class | Voice | Personality |
|-------|-------|-------------|
| Fighter | Harry (Fierce Warrior) | Direct, iron-hard, decisive |
| Wizard | Daniel (British, Formal) | Measured, ancient, analytical |
| Rogue | Callum (Husky Trickster) | Low, quick, always an angle |
| Cleric | Sarah (Mature, Reassuring) | Soft, warm, cadence of prayer |
| Ranger | George (Warm Storyteller) | Spare, observant, weathered |
| Paladin | Bill (Wise, Mature) | Solemn, resonant, oath-bound |
| DM | Brian (Deep, Resonant) | Ancient, all-knowing, ominous |

### The World: Thornwall

Two missions are available, both interconnected:

**The Ember Vault** — Retrieve a stolen magical artifact from the Ashwood Bandits. The bandit lord Kael Duskmantle stole it on commission — but who hired him?

**The Betrayal at Thornwall** — Identify a traitor inside the City Guard before the next moon rises. Captain Mira Solenne can't trust her own officers. Three suspects. One truth.

The DM agent has the full mission briefing loaded as a knowledge base with RAG enabled — it knows every NPC, every secret, every connection between the two missions.

### Multiplayer Setup Flow

1. **Mode Select** → Choose "Shared Table"
2. **Player Count** → 2–6 players (Roman numerals, carved in stone)
3. **DM Setup** → Configure the AI Dungeon Master
4. **Room Code** → 4-letter code for others to join
5. **Seating** → Each player claims a seat, picks a class, enters their character name
6. **The Table** → 3D tavern scene, DM connects, game begins

### Technical Architecture (Multiplayer)

```
Single persistent VoiceConversation (DM) ─── WebSocket, kept open for entire session
    │
    ├── sendUserMessage() ──── DM speaks the question to each player
    ├── onMessage() ─────────── DM transcript → chat log + speech bubble
    └── onModeChange() ──────── speaking/listening → UI state

Per-turn TextConversation (AI agents, solo mode only)
    └── firstMessage override ── agent speaks immediately on connect

ElevenLabs TTS REST API ─── agent voices in solo mode
ElevenLabs STT (Scribe) ─── mic input transcription
```

**Key engineering decisions:**

- **Single DM session** — one WebSocket for the entire game. No reconnects per turn. The DM session stays open and receives `sendUserMessage()` calls to prompt each response.
- **`waitForDMFinished()`** — polls `onModeChange` events (`speaking` → `listening`) rather than transcript timing. The game only advances after the DM's audio has genuinely finished playing.
- **`seatsRef` + `currentSeatRef`** — mutable refs updated on every render, used inside `useCallback` closures to avoid stale closure bugs when seat data changes after mount.
- **`isHuman = true` for all seats in multiplayer** — every seat is a human player. The turn loop advances through all seats, showing TurnInput and waiting for each player's submission before proceeding.

---

## Solo Adventure (Secondary Mode)

One player, three AI companions, one DM. The AI agents (Fighter, Wizard, Rogue, etc.) take their turns automatically — their actions are generated via `TextConversation` with a context-aware `firstMessage`, then spoken via TTS in their class voice. The DM narrates everything.

This mode exists to let a single player experience the full table dynamic, but the multiplayer mode is the primary showcase.

---

## ElevenLabs APIs Used

| API | Usage |
|-----|-------|
| **Conversational AI (VoiceConversation)** | Persistent DM session — narration, player prompts, round resolution |
| **Conversational AI (TextConversation)** | AI agent turn generation in solo mode |
| **Text-to-Speech** | Agent voices in solo mode (per-class voice IDs) |
| **Speech-to-Text (Scribe)** | Mic input transcription for human players |
| **Agent Knowledge Base** | Thornwall mission briefing with RAG for DM context |

---

## How Kiro Was Used

This project was built entirely through Kiro's spec-driven development workflow.

### Specs Written

Three full specs in `.kiro/specs/`:

**`game-mode-and-ai-agents/`** — Defined the full game architecture: Zustand store shape, seat/session types, ElevenLabs agent integration, turn state machine, and the `AgentManager` class. Requirements covered multiplayer turn flow, AI agent voice assignment, mic management, and error handling.

**`turn-flow-fix/`** — A dedicated bugfix spec for the `"WebSocket is already in CLOSING or CLOSED state"` error. The spec defined the root cause (new WebSocket per turn), the fix (single persistent DM session), and the exact API changes needed. Kiro implemented all four tasks from this spec.

**`tavern-scene-enhancements/`** — Visual and UX improvements: 3D scene polish, speech bubbles, chat log, camera drag controls, UI overflow fixes.

### Kiro Features Used

**Spec-driven development** — Every major feature started as a requirements doc, then a design doc, then a task list. Kiro's agent executed tasks sequentially, checking TypeScript after each one. The turn-flow-fix spec is a good example: the requirements doc identified the exact bug condition, the design doc specified the fix architecture, and the tasks doc broke it into four implementable steps.

**Agent task execution** — Kiro ran all tasks for the turn-flow-fix spec autonomously. It read the existing code, understood the WebSocket lifecycle issue, rewrote `AgentManager` to use a single persistent session, updated `AgentOverlay` to inject prompts instead of opening new connections, and verified with `tsc --noEmit`.

**MCP (ElevenLabs Power)** — Used the ElevenLabs Kiro Power to create all 7 agents via the ElevenLabs API directly from Kiro's chat, configure their voices, system prompts, and attach the mission knowledge base. No manual dashboard work needed.

**Vibe coding for iteration** — After the spec tasks were complete, rapid iteration happened through conversation: "agents are falling back to static responses", "DM gets cut off after 5 seconds", "all 3 humans have the same name". Each issue was diagnosed and fixed in the chat without writing new specs.

**Hooks** — Post-task hooks ran `tsc --noEmit` after each spec task to catch type errors immediately.

---

## Tech Stack

- **React 18** + **TypeScript** + **Vite**
- **Three.js** + **@react-three/fiber** + **@react-three/postprocessing** — 3D tavern scene
- **Zustand** — game state management
- **@elevenlabs/client** — Conversational AI SDK
- **Tailwind CSS** — styling
- **Vitest** — property-based tests

---

## Setup

### Prerequisites

- Node.js 18+
- An ElevenLabs API key ([get one here](https://elevenlabs.io/app/settings/api-keys))

### Installation

```bash
git clone https://github.com/juSt-jeLLy/DnD.git
cd DnD
npm install
```

### Environment

Copy `.env.example` to `.env` and add your ElevenLabs API key:

```bash
cp .env.example .env
```

```env
VITE_ELEVENLABS_API_KEY=sk_your_key_here
```

### Run

```bash
npm run dev
```

Open `http://localhost:5173`.

### Tests

```bash
npm run test -- --run
```

---

## Project Structure

```
src/
├── components/
│   ├── scene/
│   │   ├── AgentOverlay.tsx    # Turn sequencer, DM wait logic, TurnInput
│   │   ├── TavernScene.tsx     # 3D scene, camera drag rig
│   │   ├── ChatLog.tsx         # Chronicle overlay
│   │   ├── SpeechBubble.tsx    # Per-character speech bubbles
│   │   ├── TurnInput.tsx       # Text/mic input for human players
│   │   └── TableHUD.tsx        # Session info, seat switcher, action buttons
│   └── setup/
│       ├── ModeSelect.tsx      # Solo vs Multiplayer
│       ├── SetupPlayers.tsx    # Player count selection
│       ├── SetupDM.tsx         # DM configuration
│       ├── SetupCode.tsx       # Room code entry
│       └── Seating.tsx         # Seat claiming + character selection
├── game/
│   ├── agentManager.ts         # ElevenLabs session management
│   ├── agentConfig.ts          # Voice IDs, system prompts, mission knowledge base
│   ├── store.ts                # Zustand game state
│   └── types.ts                # TypeScript types
└── test/
    ├── gameModes.property.test.ts
    ├── seatLayout.property.test.ts
    └── dmAnimations.property.test.ts
.kiro/
├── specs/
│   ├── game-mode-and-ai-agents/
│   ├── turn-flow-fix/
│   └── tavern-scene-enhancements/
```

---

## License

MIT — see [LICENSE](LICENSE)

---

*Built with [Kiro](https://kiro.dev) and [ElevenLabs](https://elevenlabs.io) for the ElevenLabs × Kiro Hackathon 2025.*
*#ElevenHacks #CodeWithKiro*
