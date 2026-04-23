# Implementation Plan — Turn Flow Fix

## Overview

Fix the `"WebSocket is already in CLOSING or CLOSED state"` error and implement the correct game turn sequence:

1. DM opens the session with a scene-setting narration
2. Each player takes their turn in order (human types/speaks, AI agents are voiced by the DM)
3. DM resolves the round with a combined narration
4. Loop back to step 2

The fix replaces the "new WebSocket per turn" pattern with a **single persistent DM session** that receives injected prompts via `sendContextualUpdate` and `sendUserMessage`.

---

## Tasks

- [x] 1. Refactor `AgentManager` — single persistent DM session
  - Open `src/game/agentManager.ts`
  - Rename `activeConversation` → `dmSession: VoiceConversation | null`
  - Remove `startAgentConversation()`, `startDMConversation()`, `startDMNarration()`, `startPlayerAgentTurn()`
  - Remove `endActiveConversation()` — replace with `endDMSession()`
  - Add `startDMSession(openingPrompt?: string): Promise<VoiceConversation | null>`
    - Opens exactly one `VoiceConversation.startSession()` with `connectionType: 'websocket'`
    - Passes `openingPrompt` as `overrides.agent.firstMessage` if provided
    - On `onConnect`: calls `setMicMuted(true)` immediately
    - On `onMessage`: calls `this.onTranscript(entry)` with `seatIndex: -1`
    - On `onModeChange`: calls `this.onModeChange(-1, mode)`
    - On `onDisconnect`: sets `this.dmSession = null`
    - Stores result in `this.dmSession`
  - Add `sendContext(text: string): void`
    - Guards: `if (!this.dmSession?.isOpen()) return`
    - Calls `this.dmSession.sendContextualUpdate(text)`
  - Add `speak(text: string): void`
    - Guards: `if (!this.dmSession?.isOpen()) return`
    - Calls `this.dmSession.sendUserMessage(text)`
  - Add `isSessionReady(): boolean`
    - Returns `this.dmSession?.isOpen() ?? false`
  - Add `async waitForSessionReady(maxMs = 5000): Promise<boolean>`
    - Polls `isSessionReady()` every 100ms up to `maxMs`
    - Returns `true` if ready, `false` if timed out
  - Update `enableMicForHuman()` → `this.dmSession?.setMicMuted(false)`
  - Update `disableMic()` → `this.dmSession?.setMicMuted(true)`
  - Update `sendContextualUpdate(text)` → delegate to `sendContext(text)` (keep for backward compat)
  - Update `sendUserMessage(text)` → delegate to `speak(text)` (keep for backward compat)
  - Update `terminateAll()` → calls `endDMSession()` then `this.agents.clear()`
  - Add `endDMSession(): Promise<void>`
    - If `dmSession` is null or not open, return immediately
    - Calls `dmSession.endSession()`
    - Polls `dmSession.isOpen()` every 100ms up to 3000ms until closed
    - Sets `this.dmSession = null`
  - Update `isConversationActive()` → `return this.isSessionReady()`
  - Update `getActiveSeatIndex()` → return `-1` if session is ready, else `-99`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 5.1, 5.2, 5.3, 5.4, 5.5, 6.1_

- [x] 2. Refactor `AgentOverlay` — use persistent session for all turns
  - Open `src/components/scene/AgentOverlay.tsx`
  - **Session start block** (the `useEffect` that boots the DM):
    - Replace `agentManager.startDMConversation(openingPrompt)` with `agentManager.startDMSession(openingPrompt)`
    - Remove the `scheduleTimeout(() => agentManager.enableMicForHuman(), 2000)` call here (mic unmute now happens after DM asks the human)
    - Keep `waitForAgentToSettle()` after session start
    - Keep the fallback to `human-turn` if `conv` is null
  - **`processTurn` — AI agent branch** (`isAgent === true`):
    - Remove `agentManager.startPlayerAgentTurn(seatIndex, context)`
    - Remove `agentManager.endActiveConversation()`
    - Add:
      ```typescript
      const agent = seats[seatIndex];
      const classDef = agent?.className ? CLASS_BY_ID[agent.className] : null;
      const agentContext = chatLogRef.current.slice(-3)
        .map((e) => `${e.speakerName}: ${e.text}`).join('. ');
      const ready = await agentManager.waitForSessionReady();
      if (ready) {
        agentManager.sendContext(
          `The next character to act is ${agent?.charName ?? 'an adventurer'}, ` +
          `a ${classDef?.name ?? 'adventurer'}. ` +
          `Their personality: ${classDef ? PLAYER_SYSTEM_PROMPTS[agent.className!].split('\n')[0] : 'brave and determined'}. ` +
          `Recent events: ${agentContext || 'the party has just arrived at the tavern'}.`
        );
        agentManager.speak(
          `As ${agent?.charName ?? 'the adventurer'} the ${classDef?.name ?? 'adventurer'}, ` +
          `declare your action in 1-2 sentences, in character.`
        );
      }
      await waitForAgentToSettle();
      ```
    - Import `PLAYER_SYSTEM_PROMPTS` from `@/game/agentConfig`
    - Import `CLASS_BY_ID` from `@/game/types`
  - **`processTurn` — human turn branch** (`isHuman === true`):
    - Remove `agentManager.startDMConversation(humanPrompt)`
    - Remove `if (conv) scheduleTimeout(() => agentManager.enableMicForHuman(), 2000)`
    - Add:
      ```typescript
      const humanContext = chatLogRef.current.slice(-3)
        .map((e) => `${e.speakerName}: ${e.text}`).join('. ');
      const ready = await agentManager.waitForSessionReady();
      if (ready) {
        agentManager.speak(
          `It is ${seat?.charName ?? 'the player'}'s turn. ` +
          `Ask them what they want to do. ` +
          `Context: ${humanContext || 'the party is at the tavern table'}. ` +
          `Keep it to one sentence.`
        );
        await waitForAgentToSettle();
        agentManager.enableMicForHuman();
      }
      ```
  - **`handleHumanAction`**:
    - Replace `agentManager.sendUserMessage(actionText)` with:
      ```typescript
      agentManager.disableMic();
      agentManager.speak(actionText);
      ```
    - Keep `waitForAgentToSettle()` after
  - **`resolveRound`**:
    - Remove `await agentManager.startDMConversation(prompt)`
    - Add:
      ```typescript
      const ready = await agentManager.waitForSessionReady();
      if (ready) {
        agentManager.speak(prompt);
      }
      await waitForAgentToSettle();
      ```
  - _Requirements: 1.3, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 6.2, 6.3, 6.4_

- [x] 3. Verify `AgentOverlay` cleanup on unmount
  - In the cleanup `useEffect` (the one that calls `agentManager.terminateAll()`), confirm it calls `agentManager.terminateAll()` which now calls `endDMSession()` internally
  - Confirm `cancelledRef.current = true` is set before any async operations check it
  - Confirm `sessionStarted = false` is reset in the cleanup timeout
  - _Requirements: 1.4, 5.4_

- [x] 4. Manual verification
  - Run `npm run dev` and open the app
  - Go through: Mode Select → Solo Adventure → SoloSetup → table
  - Verify in browser console:
    - `[AgentManager] Starting DM session` appears exactly once
    - NO `"WebSocket is already in CLOSING or CLOSED state"` errors
    - NO `[AgentManager] Starting conversation for seat -1` reconnect loop
  - Verify in the UI:
    - DM speaks opening narration (speech bubble appears above DM position)
    - Chat log shows DM entry
    - Human turn: DM asks player what to do, TurnInput appears
    - Human submits action → DM narrates response → next seat
    - AI agent turns: DM voices each agent's action in character
    - Round resolution: DM narrates combined outcome
    - Round 2 starts correctly
  - Verify cleanup: click "LEAVE TABLE" → no errors in console
  - _Requirements: all_

---

## Notes

- Tasks 1 and 2 are the entire fix — no new files, no new dependencies
- Task 1 must be done before Task 2 (AgentOverlay depends on the new AgentManager API)
- The `sendContextualUpdate` and `sendUserMessage` methods on `AgentManager` are kept as thin wrappers for backward compatibility with any other callers
- The `PLAYER_SYSTEM_PROMPTS` import in `AgentOverlay` is the only new import needed
- The `busy` flag in `AgentManager` can be removed since there's no longer concurrent session creation
- Keep `initSoloSession` and `initMultiplayerSession` unchanged — they only set up the `agents` map metadata, they don't open WebSockets
