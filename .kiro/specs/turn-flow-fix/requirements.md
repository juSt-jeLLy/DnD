# Requirements Document

## Introduction

The current turn system has a critical bug: the `AgentManager` starts a new `VoiceConversation` WebSocket session for every turn, but the previous session's WebSocket is still in `CLOSING` state when the new one opens. This causes a flood of `"WebSocket is already in CLOSING or CLOSED state"` errors, the DM reconnects in a loop, and the turn never advances to players.

The desired game flow is:

1. **DM opens the session** — speaks a scene-setting narration and presents the two missions.
2. **Player 1 (human) gets their turn** — the DM asks what they want to do; the human types or speaks their action.
3. **Player 2 (AI agent) gets their turn** — the AI agent declares their action in 1–2 sentences.
4. **Player 3 (AI agent) gets their turn** — same.
5. **Player 4 (AI agent) gets their turn** — same.
6. **DM resolves the round** — narrates the combined outcome of all actions, then loops back to step 2.

The root cause is that `VoiceConversation.startSession()` is called while the previous session's WebSocket has not fully closed. The fix requires a **single persistent DM session** for the whole game, with AI player turns handled via `sendContextualUpdate` / `sendUserMessage` injections into that session rather than opening new WebSocket connections per turn.

---

## Glossary

- **VoiceConversation**: The ElevenLabs `@elevenlabs/client` class that manages a WebSocket-based conversational AI session.
- **AgentManager**: The singleton class in `src/game/agentManager.ts` that owns all `VoiceConversation` instances.
- **DM Session**: The single persistent `VoiceConversation` for the Dungeon Master agent, kept open for the entire game.
- **Player Agent Turn**: An AI player character's turn, handled by injecting a contextual prompt into the DM session (not a separate WebSocket).
- **Human Turn**: The human player's turn, where the DM asks a question and the human responds via text or mic.
- **Round**: One full cycle of all player seats (0 through `players - 1`) followed by DM resolution.
- **Turn Sequencer**: The logic in `AgentOverlay.tsx` (or a `useTurnController` hook) that drives the round loop.
- **sendContextualUpdate**: ElevenLabs SDK method that injects a silent system-level context message into the active conversation without the agent speaking it aloud.
- **sendUserMessage**: ElevenLabs SDK method that injects a message as if the user said it, prompting the agent to respond.
- **AgentOverlay**: The React component (`src/components/scene/AgentOverlay.tsx`) that renders speech bubbles, chat log, turn input, and drives the turn sequencer.
- **waitForAgentToSettle**: The polling loop that waits for the agent to finish speaking (mode transitions from `speaking` → `listening` and stays there for `AGENT_LISTENING_SETTLE_MS`).
- **TurnInput**: The human player's text/mic input component shown during their turn.
- **ChatLog**: The scrollable chronicle overlay showing all dialogue.
- **SpeechBubble**: The floating overlay above a character showing their latest dialogue.

---

## Requirements

### Requirement 1: Single Persistent DM Session

**User Story:** As a player, I want the Dungeon Master's voice to be continuous and uninterrupted throughout the session, so that the game feels like one coherent conversation rather than a series of disconnected calls.

#### Acceptance Criteria

1. WHEN the table phase loads, THE AgentManager SHALL open exactly one `VoiceConversation` session for the DM agent and keep it open for the entire game session.
2. THE AgentManager SHALL NOT call `VoiceConversation.startSession()` more than once per game session for the DM agent.
3. WHEN the DM needs to speak (scene intro, player prompts, round resolution), THE AgentManager SHALL use `sendContextualUpdate` or `sendUserMessage` on the existing DM session rather than opening a new session.
4. WHEN the table phase unmounts, THE AgentManager SHALL call `endSession()` on the DM session exactly once.
5. IF the DM session disconnects unexpectedly, THE AgentManager SHALL attempt one reconnect and surface an error to the UI if the reconnect fails.

---

### Requirement 2: AI Player Turns via DM Session Injection

**User Story:** As a solo player, I want AI companion characters to declare their actions through the DM's voice, so that the game flows without opening new WebSocket connections per turn.

#### Acceptance Criteria

1. WHEN `activeSeat` advances to an AI agent seat, THE Turn Sequencer SHALL NOT call `VoiceConversation.startSession()` for the player agent.
2. WHEN `activeSeat` advances to an AI agent seat, THE Turn Sequencer SHALL inject a contextual prompt into the active DM session using `sendContextualUpdate` followed by `sendUserMessage`, instructing the DM to voice the agent's action in character.
3. THE injected prompt SHALL include the agent's name, class, personality description, and the last 3 chat log entries as context.
4. THE injected prompt SHALL instruct the DM to speak the agent's action in 1–2 sentences in the character's voice, then pause.
5. WHEN the DM finishes speaking the agent's action, THE Turn Sequencer SHALL append the spoken text to the chat log with the agent's `seatIndex`, `speakerName`, and `className`.
6. AFTER the agent's action is appended to the chat log, THE Turn Sequencer SHALL advance to the next seat after `TURN_ADVANCE_DELAY_MS`.

---

### Requirement 3: Human Player Turn Flow

**User Story:** As a solo player, I want the DM to ask me what I want to do on my turn, then narrate the outcome after I declare my action, so that my turn feels interactive and responsive.

#### Acceptance Criteria

1. WHEN `activeSeat` equals `session.mySeat`, THE Turn Sequencer SHALL inject a prompt into the DM session asking the DM to address the human player by name and ask what they want to do.
2. AFTER the DM finishes asking, THE Turn Sequencer SHALL unmute the microphone and display the `TurnInput` component.
3. WHEN the human player submits a text action, THE Turn Sequencer SHALL mute the microphone, append the action to the chat log, and send it to the DM via `sendUserMessage`.
4. AFTER the DM narrates the response to the human's action, THE Turn Sequencer SHALL advance to the next seat.
5. THE `TurnInput` component SHALL remain visible until the human submits their action.
6. IF the human player's input is empty, THE `TurnInput` SHALL show a validation hint and SHALL NOT submit.

---

### Requirement 4: Round Structure

**User Story:** As a player, I want each round to follow a clear sequence — DM intro → each player's turn → DM resolution — so that the game has a predictable, satisfying rhythm.

#### Acceptance Criteria

1. WHEN the DM session connects and the DM finishes its opening narration, THE Turn Sequencer SHALL begin Round 1 starting at seat 0.
2. WHEN all seats (0 through `players - 1`) have taken their turn in a round, THE Turn Sequencer SHALL trigger DM round resolution by injecting a summary of all player actions into the DM session.
3. THE round resolution prompt SHALL include each player's name and their declared action for that round.
4. AFTER the DM finishes the round resolution narration, THE Turn Sequencer SHALL start the next round from seat 0.
5. THE Turn Sequencer SHALL track all player actions for the current round in a `roundActions` map keyed by seat index.
6. WHEN a new round starts, THE Turn Sequencer SHALL clear the `roundActions` map.

---

### Requirement 5: WebSocket Lifecycle Safety

**User Story:** As a developer, I want the WebSocket connection to be managed safely so that "WebSocket is already in CLOSING or CLOSED state" errors never occur.

#### Acceptance Criteria

1. THE AgentManager SHALL expose an `isSessionReady()` method that returns `true` only when the DM session's WebSocket is in `OPEN` state.
2. BEFORE injecting any message via `sendContextualUpdate` or `sendUserMessage`, THE Turn Sequencer SHALL check `isSessionReady()` and wait up to 5 seconds for the session to become ready before proceeding.
3. THE AgentManager SHALL NOT call `setMicMuted`, `sendContextualUpdate`, or `sendUserMessage` on a session whose WebSocket is not in `OPEN` state.
4. WHEN `endActiveConversation` is called, THE AgentManager SHALL wait for the WebSocket to fully close (polling `isOpen()` with a 100ms interval, up to 3 seconds) before resolving.
5. THE AgentManager SHALL guard all WebSocket operations with `if (!conv || !conv.isOpen()) return` checks.

---

### Requirement 6: Mic Management

**User Story:** As a player, I want the microphone to be muted except during my own turn, so that background noise does not interfere with the AI agents' turns.

#### Acceptance Criteria

1. WHEN the DM session first connects, THE AgentManager SHALL mute the microphone immediately.
2. WHEN `activeSeat` advances to an AI agent seat, THE microphone SHALL remain muted.
3. WHEN `activeSeat` advances to the human player's seat and the DM has finished asking their question, THE AgentManager SHALL unmute the microphone.
4. WHEN the human player submits their action, THE AgentManager SHALL mute the microphone immediately.
5. WHEN the DM session ends, THE microphone SHALL be muted.

---

### Requirement 7: Turn State and UI Feedback

**User Story:** As a player, I want clear visual feedback about whose turn it is and what the DM is doing, so that I always know what is happening in the game.

#### Acceptance Criteria

1. WHILE the DM is speaking (agent mode = `speaking`), THE AgentOverlay SHALL display a "◈ THE DM SPEAKS..." indicator with an animated ember dot.
2. WHILE an AI agent's turn is being processed, THE AgentOverlay SHALL display a "[CharName] is speaking..." indicator above that character's screen position.
3. WHILE the human player's turn is active, THE `TurnInput` component SHALL be visible and focused.
4. WHEN a new chat entry is appended, THE `SpeechBubble` SHALL display the entry above the speaker's screen position and fade out after 8 seconds.
5. WHEN a new chat entry is appended, THE `ChatLog` SHALL append the entry and auto-scroll to the bottom.
6. WHILE the DM session is connecting on initial load, THE AgentOverlay SHALL display a "The Dungeon Master is connecting..." status message.

---

### Requirement 8: Error Handling and Fallback

**User Story:** As a player, I want the game to continue gracefully if the AI connection fails, so that a network hiccup does not permanently break the session.

#### Acceptance Criteria

1. IF the DM session fails to connect on initial load, THE Turn Sequencer SHALL skip the DM intro and go directly to the human player's turn.
2. IF `sendContextualUpdate` or `sendUserMessage` fails, THE Turn Sequencer SHALL log the error to the chat log and advance to the next seat after 2 seconds.
3. IF the DM session disconnects mid-game, THE AgentManager SHALL attempt one reconnect. IF the reconnect succeeds, THE Turn Sequencer SHALL resume from the current seat. IF the reconnect fails, THE Turn Sequencer SHALL continue without DM narration.
4. ALL errors surfaced to the UI SHALL be displayed in the connection error overlay for 6 seconds then dismissed automatically.
5. THE Turn Sequencer SHALL never get permanently stuck — every turn SHALL either complete normally or time out after `AGENT_SETTLE_TIMEOUT_MS` and advance.

---

### Requirement 9: No Regression on Existing Features

**User Story:** As a developer, I want the turn flow fix to not break any existing functionality, so that the scene, setup flow, and multiplayer mode continue to work.

#### Acceptance Criteria

1. THE `TavernScene` 3D rendering, camera rig, and scene events (fireball, betrayal) SHALL continue to work unchanged.
2. THE `ModeSelect`, `SoloSetup`, `Landing`, `SetupPlayers`, `SetupDM`, `SetupCode`, and `Seating` setup screens SHALL continue to work unchanged.
3. THE `ChatLog`, `SpeechBubble`, and `TurnInput` components SHALL continue to render correctly.
4. THE Zustand store actions (`appendChat`, `setTurnState`, `setActiveSeatAndSync`, `triggerEvent`) SHALL continue to work as specified in the existing `game-mode-and-ai-agents` spec.
5. THE `TableHUD` "PASS TURN", "FIREBALL", and "BETRAY" buttons SHALL continue to work.
6. IN multiplayer mode (no AI agents), THE Turn Sequencer SHALL fall back to the existing manual turn advancement behaviour.
