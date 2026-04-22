# Implementation Plan: Game Mode Selection & AI Agents

## Overview

Implement two game modes (Solo Adventure and Shared Table) with ElevenLabs Conversational AI agents for player companions and the Dungeon Master. All changes are additive to the existing codebase.

---

## Tasks

- [x] 1. Extend types and Zustand store
  - Add `GameMode = 'solo' | 'multiplayer'` type to `src/game/types.ts`
  - Add `AgentRegistry = Record<number, string>` type to `src/game/types.ts`
  - Add `ChatEntry` interface to `src/game/types.ts` (id, seatIndex, speakerName, className?, text, timestamp)
  - Extend `SessionConfig` with `gameMode: GameMode`, `agentRegistry: AgentRegistry`, `dmAgentId?: string`
  - Extend `Phase` type in `src/game/store.ts` with `'mode-select'` and `'solo-setup'`
  - Add `chatLog: ChatEntry[]` and `turnState: TurnState` fields to store (default `[]` and `'idle'`)
  - Add `setGameMode(m: GameMode)` action — sets `session.gameMode`, resets `seats` and `agentRegistry`
  - Add `registerAgent(seatIndex, agentId)` action — stores in `session.agentRegistry`
  - Add `registerDmAgent(agentId)` action — stores in `session.dmAgentId`
  - Add `appendChat(entry)` action — appends to `chatLog`
  - Add `setTurnState(s: TurnState)` action
  - Add `setActiveSeatAndSync(seat)` action — sets `activeSeat` and, if `gameMode === 'multiplayer'`, also sets `session.mySeat`
  - Change initial `phase` from `'landing'` to `'mode-select'`
  - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_

- [x] 2. Create agent configuration module
  - Create `src/game/agentConfig.ts`
  - Export `DM_SYSTEM_PROMPT` string
  - Export `DM_FIRST_MESSAGE` string
  - Export `PLAYER_SYSTEM_PROMPTS: Record<CharacterClass, string>` — one per class using the `voice` field as the personality seed
  - Export `PLAYER_FIRST_MESSAGES: Record<CharacterClass, string>` — one per class
  - Export `VOICE_SEARCH_TERMS: Record<CharacterClass | 'dm', string>` — descriptive search terms for ElevenLabs voice library
  - Export `MISSION_KNOWLEDGE_BASE: string` — full markdown document with both missions, NPCs, rewards, and the hidden truth (Aldric Vane connection)
  - Export `assignAgentClasses(humanClass: CharacterClass): CharacterClass[]` — returns 3 distinct classes from CLASSES excluding humanClass, stable order
  - _Requirements: 5.2, 5.3, 6.2, 6.3, 7.1, 7.2, 7.3, 7.4, 7.5, 15.1–15.7_

- [x] 3. Create AgentManager service
  - Install `@11labs/client` package: `npm install @11labs/client`
  - Create `src/game/agentManager.ts` as a singleton class
  - Implement `initSoloSession(seats, humanSeat)` — creates DM agent + 3 player agents via ElevenLabs API, attaches knowledge base to each, registers in store
  - Implement `initMultiplayerSession()` — creates DM agent only, attaches knowledge base, registers in store
  - Implement `startConversations()` — starts headless `Conversation.startSession` for each registered agent, wires `onMessage` to `appendChat`
  - Implement `triggerAgentTurn(seatIndex, context)` — sends a prompt to the agent at that seat to take their turn
  - Implement `sendToAgent(seatIndex, message)` — sends human action text to DM agent for narration
  - Implement `terminateAll()` — ends all active Conversation sessions
  - All API errors caught and surfaced via a callback passed to the manager
  - Export singleton `agentManager`
  - _Requirements: 5.1, 5.5, 5.6, 5.7, 6.1, 6.5, 6.6, 14.1, 14.2, 14.3, 14.4, 14.5_

- [x] 4. Build ModeSelect screen
  - Create `src/components/setup/ModeSelect.tsx`
  - Use `Tome` component for layout
  - Left page: chapter heading, flavour text describing the choice
  - Right page: two option buttons — "Solo Adventure" and "Shared Table" — styled like existing `SetupDM` option buttons
  - Each option shows a title and a 1-sentence scribe-italic description
  - On "Solo Adventure": call `setGameMode('solo')` then `setPhase('solo-setup')`
  - On "Shared Table": call `setGameMode('multiplayer')` then `setPhase('landing')`
  - Neither button advances until clicked (no default selection)
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

- [x] 5. Build SoloSetup screen
  - Create `src/components/setup/SoloSetup.tsx`
  - Use `Tome` component for layout
  - Left page: seat 0 name input + class picker (reuse patterns from `Seating.tsx`)
  - Right page: three AI companion placeholders showing auto-assigned class names and "AI Companion" label
  - Call `assignAgentClasses(selectedClass)` to determine the 3 agent classes and display them
  - On submit: `claimSeat(0, cls, name)` → auto-claim seats 1–3 with agent classes → call `agentManager.initSoloSession()` → on success `setPhase('entering')` → after 1800ms `setPhase('table')`
  - Show loading state ("Summoning companions...") while agents are being created
  - Show Tome-styled error if agent creation fails, with a retry button
  - "← BACK" button returns to `mode-select`
  - Disable "Enter the Tavern" button if name is empty
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 5.7, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_

- [x] 6. Wire new phases into App.tsx
  - Open `src/App.tsx` (or wherever the phase router lives)
  - Add `case 'mode-select': return <ModeSelect />`
  - Add `case 'solo-setup': return <SoloSetup />`
  - Ensure `landing` still renders for Shared Table flow
  - Ensure `setup-players`, `setup-dm`, `setup-code`, `seating` only appear in multiplayer flow (they already do — just verify the phase transitions are correct)
  - _Requirements: 1.1, 12.2_

- [x] 7. Update CameraRig for multiplayer perspective shifts
  - In `src/components/scene/TavernScene.tsx`, update `CameraRig` to use `setActiveSeatAndSync` instead of `advanceTurn` for turn advancement (or ensure `setActiveSeatAndSync` is called by the turn controller)
  - The existing `useEffect([mySeat, players])` already handles camera reset on `mySeat` change — verify this works for multiplayer POV shifts
  - In Solo Adventure mode, verify `mySeat` stays 0 throughout (no code change needed if `setActiveSeatAndSync` is correct)
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3_

- [x] 8. Build SpeechBubble component
  - Create `src/components/scene/SpeechBubble.tsx`
  - Accept props: `seatIndex`, `speakerName`, `className`, `text`, `visible`
  - Project 3D seat position to screen space using a shared camera ref (expose via React context from TavernScene, or use `@react-three/drei` `Html` component inside the Canvas)
  - Render as absolute-positioned div above the character's screen position
  - Speaker name in `font-title` with class accent colour
  - Dialogue text in `font-scribe italic`
  - Parchment-dark background, ember/candle accent border
  - Fade in (300ms) on `visible=true`, fade out after 8s or when `visible` becomes false
  - Downward pointer triangle toward the character
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

- [x] 9. Build ChatLog component
  - Create `src/components/scene/ChatLog.tsx`
  - Read `chatLog` from Zustand store
  - Fixed bottom-right, `w-80`, max-height `40vh`, scrollable
  - Each entry: accent dot (class colour), speaker name + class in `font-title` small, message in `font-scribe italic`
  - Auto-scroll to bottom on new entry (use `useEffect` + `scrollIntoView`)
  - Collapse/expand toggle button (chevron icon)
  - Parchment/tome aesthetic consistent with existing UI
  - `pointer-events: auto` on the log itself so it's scrollable
  - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

- [x] 10. Build TurnInput component
  - Create `src/components/scene/TurnInput.tsx`
  - Fixed bottom-center, shown only when `turnState === 'human-input'`
  - Text area with placeholder "Describe your action..."
  - Submit button "TAKE ACTION →" in `font-title` style
  - Mic button: on click, record audio via `MediaRecorder`, on stop send to ElevenLabs STT API, populate text area
  - Disable submit if text is empty
  - On submit: `appendChat` with human entry → call `agentManager.sendToAgent(-1, text)` (DM) → `setTurnState('dm-narrating')`
  - Show validation hint if submit attempted with empty input
  - _Requirements: 9.1, 9.2, 9.3, 9.6, 9.7_

- [x] 11. Build AgentOverlay and wire turn controller
  - Create `src/components/scene/AgentOverlay.tsx`
  - Renders `SpeechBubbles` (one per seat, visibility driven by `chatLog` latest entry per seat), `ChatLog`, and conditionally `TurnInput`
  - Implement turn controller logic inside `AgentOverlay` or a `useTurnController` hook:
    - Watch `activeSeat` changes
    - If `activeSeat` is an agent seat (Solo mode): `setTurnState('agent-thinking')` → call `agentManager.triggerAgentTurn(activeSeat, context)` → on response `appendChat` + `setTurnState('dm-narrating')` → after DM narration `setTurnState('idle')` → `setActiveSeatAndSync(next)`
    - If `activeSeat === mySeat`: `setTurnState('human-input')`
    - If Shared Table and `activeSeat !== mySeat`: show "Waiting for [player name]..." indicator
  - Add `AgentOverlay` as a sibling of `TavernScene` in the `table` phase render
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 9.4, 9.5_

- [x] 12. Update Shared Table multiplayer flow
  - Ensure `SetupDM.tsx` still works — when `aiDM` is true and `gameMode === 'multiplayer'`, `agentManager.initMultiplayerSession()` is called before `setPhase('entering')`
  - Call `agentManager.initMultiplayerSession()` at the end of the `Seating` component's `enter()` function (after all seats are claimed)
  - Verify no AI player agents are created in multiplayer mode
  - Verify `setActiveSeatAndSync` updates `mySeat` in multiplayer
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

- [x] 13. Install @11labs/client and configure environment
  - Run `npm install @11labs/client`
  - Add `VITE_ELEVENLABS_API_KEY` to `.env` (document in README that this is required)
  - Verify the key is accessible as `import.meta.env.VITE_ELEVENLABS_API_KEY` in `agentManager.ts`
  - _Requirements: 14.1_

- [x] 14. Write unit and property-based tests
  - Create `src/test/gameModes.test.ts` with example-based tests:
    - `setActiveSeatAndSync` in solo mode does not change `mySeat`
    - `setActiveSeatAndSync` in multiplayer mode sets `mySeat` to the given seat
    - `assignAgentClasses(humanClass)` returns array of length 3
    - `assignAgentClasses(humanClass)` does not include `humanClass`
    - `assignAgentClasses(humanClass)` returns distinct classes
    - `appendChat` appends entries in order
    - `advanceTurn` wraps at `players`
  - Create `src/test/gameModes.property.test.ts` with property-based tests:
    - Property 1: Solo mode never changes mySeat (fc.integer seat sequences)
    - Property 2: Multiplayer mode always syncs mySeat
    - Property 3: assignAgentClasses excludes human class (fc.constantFrom CLASSES)
    - Property 4: assignAgentClasses produces distinct classes
    - Property 5: chatLog append is monotonically ordered by timestamp
    - Property 6: agentRegistry is injective (no two seats map to same agentId)
    - Property 8: advanceTurn wraps correctly (fc.integer players 1-6, fc.integer activeSeat)
  - _Requirements: all (test coverage)_

- [x] 15. Final integration check
  - Run `npm test` — all tests pass
  - Verify `npm run build` succeeds with no TypeScript errors
  - Manually verify: mode select screen appears on load, Solo Adventure flow reaches the table, Shared Table flow reaches the table, chat log and speech bubbles render, turn input appears on human turn

---

## Notes

- Tasks 1–3 are pure logic (no UI) and should be done first — they unblock all UI tasks
- Task 13 (install @11labs/client) should be done before Task 3
- Tasks 8–11 can be done in parallel after Task 1 is complete
- The ElevenLabs agent creation (Task 3) requires a valid `VITE_ELEVENLABS_API_KEY` in `.env`
- Agent IDs created during development can be reused across sessions if stored — but for now they are created fresh each session
- The `@11labs/client` Conversation API requires a microphone permission grant for audio output; ensure the app requests this gracefully
