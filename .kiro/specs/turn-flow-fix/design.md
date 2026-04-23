# Design Document — Turn Flow Fix

## Overview

The current implementation opens a new `VoiceConversation.startSession()` WebSocket for every turn (DM intro, each player turn, round resolution). The previous session's WebSocket is still in `CLOSING` state when the next one opens, causing the `"WebSocket is already in CLOSING or CLOSED state"` error flood and a reconnect loop.

The fix is simple and surgical: **one persistent DM session for the whole game**. Instead of opening new sessions per turn, we inject prompts into the single open session using `sendContextualUpdate` + `sendUserMessage`. AI player turns are voiced by the DM in character — no separate player agent WebSockets are opened during gameplay.

---

## Root Cause Analysis

```
[AgentManager] Starting conversation for seat -1 (The Dungeon Master)
Agent -1 status: connecting
Agent -1 status: connected
Agent -1 connected, conversation: conv_2701...
WebSocket is already in CLOSING or CLOSED state  ← sendMessage called on closing socket
WebSocket is already in CLOSING or CLOSED state
...
Agent -1 status: disconnecting
Agent -1 status: disconnected
Agent -1 disconnected
[AgentManager] Starting conversation for seat -1 (The Dungeon Master)  ← reconnect loop
```

**What happens:**
1. `startDMConversation()` is called → opens WebSocket A
2. `waitForAgentToSettle()` returns → `startRound()` is called
3. `processTurn(0)` calls `startDMConversation()` again → calls `endActiveConversation()` on WebSocket A
4. `endActiveConversation()` calls `conv.endSession()` → WebSocket A enters `CLOSING`
5. Before WebSocket A fully closes, `VoiceConversation.startSession()` tries to open WebSocket B
6. The audio worklet or SDK internals try to `sendMessage` on WebSocket A (still `CLOSING`) → error
7. WebSocket B connects → same cycle repeats

**Why the current `endActiveConversation` wait loop doesn't fix it:**
The `while (conv.isOpen() && waited < 2000)` loop polls `isOpen()`, but `isOpen()` may return `false` before the underlying WebSocket transitions from `CLOSING` to `CLOSED`. The SDK may still be flushing messages on the socket.

---

## Architecture

### Before (broken)

```
Round start
  └─ startDMConversation()        → new WebSocket #1 (DM intro)
       └─ waitForAgentToSettle()
            └─ processTurn(0)
                 └─ startDMConversation()  → endSession() on #1 → new WebSocket #2
                      └─ processTurn(1)
                           └─ startPlayerAgentTurn(1) → new WebSocket #3
                                ...
```

### After (fixed)

```
Session start
  └─ startDMSession()             → one WebSocket (DM), kept open forever
       └─ waitForAgentToSettle()  (DM intro finishes)
            └─ startRound()
                 └─ processTurn(0)  → sendContextualUpdate + sendUserMessage (human prompt)
                      └─ human submits action → sendUserMessage
                           └─ processTurn(1)  → sendContextualUpdate (agent 1 action)
                                └─ processTurn(2)  → sendContextualUpdate (agent 2 action)
                                     └─ processTurn(3)  → sendContextualUpdate (agent 3 action)
                                          └─ resolveRound() → sendUserMessage (summary)
                                               └─ startRound() (loop)
```

---

## Changes Required

### 1. `src/game/agentManager.ts`

**Remove:**
- `startDMConversation()` — replaced by `startDMSession()` (called once)
- `startDMNarration()` — no longer needed
- `startPlayerAgentTurn()` — no longer needed
- `startAgentConversation()` — no longer needed (or kept private for future use)
- `endActiveConversation()` — replaced by `endDMSession()`

**Add:**
```typescript
/** Open the single persistent DM session. Call once on table load. */
async startDMSession(openingPrompt: string): Promise<VoiceConversation | null>

/** Inject a silent context update into the DM session. */
sendContext(text: string): void

/** Inject a user-turn message that the DM will respond to aloud. */
speak(text: string): void

/** Returns true if the DM session WebSocket is OPEN. */
isSessionReady(): boolean

/** Wait up to maxMs for the session to be ready. */
async waitForSessionReady(maxMs?: number): Promise<boolean>

/** End the DM session cleanly. */
async endDMSession(): Promise<void>
```

**Key implementation details:**

```typescript
// Single session ref — never replaced mid-game
private dmSession: VoiceConversation | null = null;

sendContext(text: string) {
  if (!this.dmSession?.isOpen()) return;
  this.dmSession.sendContextualUpdate(text);
}

speak(text: string) {
  if (!this.dmSession?.isOpen()) return;
  this.dmSession.sendUserMessage(text);
}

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
```

### 2. `src/components/scene/AgentOverlay.tsx`

**Remove:**
- All calls to `agentManager.startDMConversation()`
- All calls to `agentManager.startDMNarration()`
- All calls to `agentManager.startPlayerAgentTurn()`
- All calls to `agentManager.endActiveConversation()`

**Replace session start:**
```typescript
// Before
const conv = await agentManager.startDMConversation(openingPrompt);

// After
const conv = await agentManager.startDMSession(openingPrompt);
```

**Replace player agent turns:**
```typescript
// Before (opens new WebSocket)
const conv = await agentManager.startPlayerAgentTurn(seatIndex, context);
await waitForAgentToSettle();
await agentManager.endActiveConversation();

// After (injects into existing DM session)
const agent = seats[seatIndex];
const classDef = agent?.className ? CLASS_BY_ID[agent.className] : null;
const ready = await agentManager.waitForSessionReady();
if (ready) {
  agentManager.sendContext(
    `The next character to act is ${agent?.charName}, a ${classDef?.name ?? 'adventurer'}. ` +
    `Their personality: ${classDef ? PLAYER_SYSTEM_PROMPTS[agent.className!].split('\n')[0] : ''}. ` +
    `Recent context: ${context}.`
  );
  agentManager.speak(
    `As ${agent?.charName} the ${classDef?.name ?? 'adventurer'}, declare your action in 1-2 sentences, in character.`
  );
}
await waitForAgentToSettle();
```

**Replace human turn DM prompt:**
```typescript
// Before (opens new WebSocket)
const conv = await agentManager.startDMConversation(humanPrompt);
if (conv) scheduleTimeout(() => agentManager.enableMicForHuman(), 2000);

// After (injects into existing session)
const ready = await agentManager.waitForSessionReady();
if (ready) {
  agentManager.speak(
    `It is ${seat?.charName ?? 'the player'}'s turn. ` +
    `Ask them what they want to do. Context: ${context || 'the party is at the tavern table'}. ` +
    `Keep it to one sentence.`
  );
  // Unmute after DM finishes asking
  await waitForAgentToSettle();
  agentManager.enableMicForHuman();
}
```

**Replace round resolution:**
```typescript
// Before (opens new WebSocket)
await agentManager.startDMConversation(prompt);

// After
const ready = await agentManager.waitForSessionReady();
if (ready) {
  agentManager.speak(prompt);
}
await waitForAgentToSettle();
```

**Replace human action submission:**
```typescript
// Before
agentManager.sendUserMessage(actionText);

// After (same — sendUserMessage is kept on the persistent session)
agentManager.disableMic();
agentManager.speak(actionText);  // or sendUserMessage — same effect
```

---

## Prompt Design

### DM Opening (injected as `firstMessage` override in `startDMSession`)
```
You are starting a new D&D session in a dark tavern in Thornwall.
Describe the scene vividly in 2-3 sentences — the atmosphere, the candlelight, the tension.
Mention two missions are available: The Ember Vault and The Betrayal at Thornwall.
End by asking the party what they want to do.
```

### AI Player Agent Turn (injected via `sendContext` + `sendUserMessage`)
```
[sendContext]
The next character to act is {charName}, a {className}.
Their personality: {first line of PLAYER_SYSTEM_PROMPTS[className]}.
Recent context: {last 3 chat entries}.

[sendUserMessage / speak]
As {charName} the {className}, declare your action in 1-2 sentences, in character.
```

### Human Player Prompt (injected via `speak`)
```
It is {charName}'s turn. Ask them what they want to do.
Context: {last 3 chat entries}.
Keep it to one sentence.
```

### Round Resolution (injected via `speak`)
```
All players declared their actions: {summary}.
Narrate the dramatic outcome in 3-4 sentences.
Then describe what the party sees next and ask what they want to do.
```

---

## Sequence Diagram

```
AgentOverlay          AgentManager           ElevenLabs WS
     |                     |                      |
     |-- startDMSession -->|                      |
     |                     |-- startSession() --->|
     |                     |<-- onConnect --------|
     |                     |<-- onMessage (intro)-|
     |<-- handleTranscript-|                      |
     |                     |                      |
     |-- (DM settles) ---->|                      |
     |-- processTurn(0) -->|                      |
     |   (human turn)      |                      |
     |-- speak(prompt) --->|                      |
     |                     |-- sendUserMessage --->|
     |                     |<-- onMessage (DM asks)|
     |<-- handleTranscript-|                      |
     |-- enableMic ------->|                      |
     |                     |-- setMicMuted(false)->|
     |                     |                      |
     | [human types action]                       |
     |-- speak(action) --->|                      |
     |-- disableMic ------>|                      |
     |                     |-- sendUserMessage --->|
     |                     |<-- onMessage (DM narrates)|
     |<-- handleTranscript-|                      |
     |                     |                      |
     |-- processTurn(1) -->|                      |
     |   (agent turn)      |                      |
     |-- sendContext ----->|                      |
     |-- speak(prompt) --->|                      |
     |                     |-- sendContextualUpdate|
     |                     |-- sendUserMessage --->|
     |                     |<-- onMessage (DM voices agent)|
     |<-- handleTranscript-|                      |
     |                     |                      |
     |-- processTurn(2..N) (same pattern)         |
     |                     |                      |
     |-- resolveRound() -->|                      |
     |-- speak(summary) -->|                      |
     |                     |-- sendUserMessage --->|
     |                     |<-- onMessage (DM resolves)|
     |<-- handleTranscript-|                      |
     |-- startRound() ---->|                      |
```

---

## Data Models

No new types are needed. The existing `ChatEntry`, `TurnState`, and `GameState` types are sufficient.

The `AgentManager` internal state simplifies to:

```typescript
class AgentManager {
  private dmSession: VoiceConversation | null = null;  // single session
  private agents: Map<number, AgentInfo> = new Map();  // seat metadata only
  // ... callbacks
}
```

---

## Error Handling

| Scenario | Handling |
|----------|---------|
| `startDMSession` fails | Skip DM intro, go to human turn |
| `waitForSessionReady` times out | Log error, advance turn |
| `sendContext`/`speak` on closed socket | Guard with `isOpen()` check, skip silently |
| DM session disconnects mid-game | Attempt one reconnect via `startDMSession` with no opening prompt |
| `waitForAgentToSettle` times out | Advance turn after `AGENT_SETTLE_TIMEOUT_MS` |

---

## Testing

No new test files are required for this fix. The existing `src/test/gameModes.test.ts` covers the store actions. The fix is primarily in `agentManager.ts` and `AgentOverlay.tsx` — both are integration-level and best verified by running the app.

Manual verification checklist:
- [ ] No "WebSocket is already in CLOSING or CLOSED state" errors in console
- [ ] DM speaks opening narration on table load
- [ ] Human turn: DM asks player what to do, TurnInput appears, human submits action, DM narrates response
- [ ] AI agent turns: DM voices each agent's action in character
- [ ] Round resolution: DM narrates combined outcome
- [ ] Round 2 starts correctly
- [ ] Leaving the table (unmount) cleanly ends the DM session
- [ ] No reconnect loops in console
