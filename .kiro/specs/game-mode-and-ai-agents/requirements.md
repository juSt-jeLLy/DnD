# Requirements Document

## Introduction

This feature adds a mode selection screen to the D&D tavern web app, presented before the existing setup flow. Players choose between **Solo Adventure** (single player with ElevenLabs AI companions) and **Shared Table** (multiplayer with human players). Both modes retain an AI Dungeon Master powered by ElevenLabs Conversational AI. AI player agents are configured with class-appropriate personalities, voices, and knowledge of the two in-game missions. The camera perspective and turn system behave differently per mode: in Solo Adventure the camera stays fixed at the human's seat while AI agents act automatically; in Shared Table the camera shifts to each player's seat POV on their turn.

---

## Glossary

- **Mode_Selector**: The new screen shown after the Landing animation, before any other setup step, where the player chooses Solo Adventure or Shared Table.
- **Solo_Adventure**: The single-player game mode — one human player and three AI player agents fill the remaining seats, plus an AI DM.
- **Shared_Table**: The multiplayer game mode — all seats are filled by human players joining via room code, plus an AI DM.
- **AI_Player_Agent**: An ElevenLabs Conversational AI agent configured as a D&D character (fighter, wizard, rogue, cleric, ranger, or paladin) that occupies a non-human seat in Solo Adventure mode.
- **AI_DM_Agent**: An ElevenLabs Conversational AI agent configured as a Dungeon Master that narrates the game in both modes.
- **Human_Seat**: The single seat index claimed by the human player in Solo Adventure mode (always seat 0).
- **Agent_Seat**: Any seat in Solo Adventure mode not occupied by the human player (seats 1–3).
- **CameraRig**: The existing React Three Fiber component in `TavernScene.tsx` that positions the camera based on `session.mySeat`.
- **Session**: The Zustand `SessionConfig` object holding `players`, `aiDM`, `code`, `seats`, and `mySeat`.
- **Phase**: The Zustand `phase` field controlling which setup or scene screen is rendered.
- **Tome**: The existing two-page parchment layout component used for all setup screens.
- **ClassDef**: The existing type defining a D&D character class, including `id`, `name`, `voice`, `ability`, `color`, `accentHex`, and `weapon`.
- **CLASSES**: The existing array of six `ClassDef` entries: fighter, wizard, rogue, cleric, ranger, paladin.
- **Speech_Bubble**: An in-scene HTML overlay that displays agent dialogue text above a character's position.
- **Chat_Log**: A scrollable overlay panel that records all agent and DM utterances during a session.
- **Mission_Knowledge_Base**: An ElevenLabs knowledge base document attached to an agent containing the narrative details of both in-game missions.
- **The_Ember_Vault**: In-game mission 1 — retrieve a stolen artifact from a bandit stronghold in the Ashwood Forest.
- **The_Betrayal_at_Thornwall**: In-game mission 2 — uncover a traitor within the city guard before the next moon rises.
- **Turn_Controller**: The logic (extending the existing `advanceTurn` action) that determines whether the next seat belongs to a human or an AI agent and triggers the appropriate response.
- **Agent_Registry**: A runtime map from seat index to ElevenLabs agent ID, populated during Solo Adventure setup.
- **ElevenLabs_SDK**: The ElevenLabs Conversational AI JavaScript/TypeScript client used to initiate and manage agent sessions.

---

## Requirements

### Requirement 1: Mode Selection Screen

**User Story:** As a player, I want to choose between Solo Adventure and Shared Table before entering the tavern, so that I can play alone with AI companions or with other humans.

#### Acceptance Criteria

1. WHEN the Landing animation completes, THE Mode_Selector SHALL display before any other setup screen.
2. THE Mode_Selector SHALL present exactly two options: "Solo Adventure" and "Shared Table".
3. THE Mode_Selector SHALL be styled using the Tome component and parchment aesthetic consistent with the existing setup screens.
4. WHEN the player selects "Solo Adventure", THE Mode_Selector SHALL set the game mode to Solo Adventure and advance the Phase to the Solo Adventure setup flow.
5. WHEN the player selects "Shared Table", THE Mode_Selector SHALL set the game mode to Shared Table and advance the Phase to the existing multiplayer setup flow (setup-players → setup-dm → setup-code → seating).
6. THE Mode_Selector SHALL display a brief flavour description for each option written in the existing scribe/tome voice.
7. WHEN the player has not yet made a selection, THE Mode_Selector SHALL not allow advancing to the next phase.

---

### Requirement 2: Solo Adventure Mode — Session Initialisation

**User Story:** As a solo player, I want the app to automatically configure a 4-seat session with my character at seat 0 and three AI agents at the remaining seats, so that I can start playing without manually filling every seat.

#### Acceptance Criteria

1. WHEN Solo Adventure mode is selected, THE Session SHALL be initialised with exactly 4 players.
2. WHEN Solo Adventure mode is selected, THE Session SHALL set `mySeat` to 0.
3. THE Solo_Adventure setup flow SHALL present the human player with a character name input and class picker for seat 0 only.
4. WHEN the human player claims seat 0, THE Session SHALL mark seat 0 as claimed with the chosen `className` and `charName`.
5. WHEN the human player claims seat 0, THE Session SHALL automatically assign a distinct `CharacterClass` to each Agent_Seat (seats 1–3) drawn from the CLASSES array, excluding the class chosen by the human player.
6. THE Session SHALL set `aiDM` to `true` automatically in Solo Adventure mode; the player SHALL NOT be shown the DM selection screen.
7. WHEN all seats are configured, THE Solo_Adventure setup flow SHALL advance the Phase to `entering` and then to `table` after the existing transition delay.

---

### Requirement 3: Solo Adventure Mode — Camera Behaviour

**User Story:** As a solo player, I want the camera to always stay at my seat's perspective regardless of whose turn it is, so that I experience the game from my own point of view throughout.

#### Acceptance Criteria

1. WHILE the Phase is `table` and the game mode is Solo Adventure, THE CameraRig SHALL keep `session.mySeat` fixed at 0 for the entire session.
2. WHEN the Turn_Controller advances to an Agent_Seat, THE CameraRig SHALL NOT change `session.mySeat`.
3. WHEN the Turn_Controller advances to the Human_Seat, THE CameraRig SHALL NOT change `session.mySeat`.
4. THE CameraRig SHALL continue to apply the existing mouse-look and active-seat push-forward behaviour relative to seat 0.

---

### Requirement 4: Shared Table Mode — Camera Behaviour

**User Story:** As a multiplayer player, I want the camera to shift to the active player's seat perspective when it becomes their turn, so that each player sees the scene from their own chair.

#### Acceptance Criteria

1. WHILE the Phase is `table` and the game mode is Shared Table, THE CameraRig SHALL set `session.mySeat` to the value of `activeSeat` whenever `advanceTurn` is called.
2. WHEN `activeSeat` changes in Shared Table mode, THE CameraRig SHALL smoothly interpolate to the new seat's eye position and look target using the existing lerp logic.
3. THE CameraRig SHALL use the existing `seatCamera(mySeat, players)` function to compute the new eye and target positions.

---

### Requirement 5: AI Player Agent Configuration

**User Story:** As a solo player, I want each AI companion to have a personality, voice, and knowledge consistent with their D&D class, so that the agents feel like authentic characters at the table.

#### Acceptance Criteria

1. WHEN Solo Adventure mode initialises, THE AI_Player_Agent for each Agent_Seat SHALL be created via the ElevenLabs Conversational AI API using the `create_agent` tool.
2. THE AI_Player_Agent system prompt SHALL be derived from the `voice` field of the corresponding `ClassDef` entry in CLASSES, expanded into a full character personality description.
3. THE AI_Player_Agent `first_message` SHALL be a greeting appropriate to the character's class and personality (e.g., a fighter's terse acknowledgement, a wizard's measured observation).
4. THE AI_Player_Agent voice SHALL be selected from the ElevenLabs voice library to match the character archetype described in the `ClassDef.voice` field.
5. WHEN an AI_Player_Agent is created, THE Agent_Registry SHALL store the mapping from Agent_Seat index to ElevenLabs agent ID.
6. WHEN an AI_Player_Agent is created, THE Mission_Knowledge_Base SHALL be attached to the agent via the `add_knowledge_base_to_agent` tool, containing the narrative details of both The_Ember_Vault and The_Betrayal_at_Thornwall.
7. IF the ElevenLabs API returns an error during agent creation, THEN THE Session SHALL display an error message in the Tome style and SHALL NOT advance to the `entering` phase.

---

### Requirement 6: AI DM Agent Configuration

**User Story:** As a player in either mode, I want the Dungeon Master to be an AI agent with a deep, authoritative voice and knowledge of both missions, so that the narrative feels immersive and consistent.

#### Acceptance Criteria

1. WHEN a session with `aiDM` set to `true` initialises, THE AI_DM_Agent SHALL be created via the ElevenLabs Conversational AI API using the `create_agent` tool.
2. THE AI_DM_Agent system prompt SHALL describe a classic D&D Dungeon Master: authoritative, world-building, impartial narrator who knows all secrets of the world.
3. THE AI_DM_Agent `first_message` SHALL be a scene-setting narration that welcomes the players to the tavern and hints at the two available missions.
4. THE AI_DM_Agent voice SHALL be a deep, resonant voice selected from the ElevenLabs voice library.
5. WHEN the AI_DM_Agent is created, THE Mission_Knowledge_Base SHALL be attached to the agent via the `add_knowledge_base_to_agent` tool, containing the full narrative details of both The_Ember_Vault and The_Betrayal_at_Thornwall.
6. IF the ElevenLabs API returns an error during DM agent creation, THEN THE Session SHALL display an error message in the Tome style and SHALL NOT advance to the `entering` phase.

---

### Requirement 7: Mission Knowledge Base Content

**User Story:** As a player, I want the AI agents to know the details of both in-game missions, so that they can reference them naturally during play.

#### Acceptance Criteria

1. THE Mission_Knowledge_Base SHALL contain the full description of The_Ember_Vault: a stolen artifact — the Ember Shard — has been taken by the Ashwood Bandits to their stronghold deep in the Ashwood Forest; the party must infiltrate the stronghold, defeat the bandit lord Kael Duskmantle, and return the Shard to the Merchant Guild of Thornwall.
2. THE Mission_Knowledge_Base SHALL contain the full description of The_Betrayal_at_Thornwall: a traitor within the Thornwall City Guard is leaking patrol routes to the Crimson Veil thieves' guild; the party has until the next moon rises (three in-game days) to identify the traitor by gathering evidence from guard barracks, the dockside tavern, and the Guild Quarter.
3. THE Mission_Knowledge_Base SHALL include the key NPCs for each mission: Kael Duskmantle (bandit lord, The_Ember_Vault), Captain Mira Solenne (guard commander, The_Betrayal_at_Thornwall), and Aldric Vane (suspected traitor, The_Betrayal_at_Thornwall).
4. THE Mission_Knowledge_Base SHALL include the reward for each mission: 500 gold pieces and the Ember Shard's minor fire-resistance property (The_Ember_Vault); a letter of commendation from the City Council and a safe house in the Guild Quarter (The_Betrayal_at_Thornwall).
5. THE Mission_Knowledge_Base document SHALL be formatted as plain text or markdown so that the ElevenLabs `add_knowledge_base_to_agent` tool can ingest it.

---

### Requirement 8: Agent Turn Execution in Solo Adventure

**User Story:** As a solo player, I want AI agents to automatically take their turns without requiring any input from me, so that the game flows naturally.

#### Acceptance Criteria

1. WHEN `activeSeat` advances to an Agent_Seat, THE Turn_Controller SHALL automatically initiate the AI_Player_Agent's turn response via the ElevenLabs SDK.
2. WHEN an AI_Player_Agent produces a turn response, THE Speech_Bubble for that agent's seat SHALL display the response text above the character's position in the scene.
3. WHEN an AI_Player_Agent produces a turn response, THE Chat_Log SHALL append the agent's name, class, and response text as a new entry.
4. WHEN the AI_Player_Agent's turn response is complete, THE Turn_Controller SHALL advance `activeSeat` to the next seat.
5. WHILE an AI_Player_Agent is generating its response, THE Turn_Controller SHALL display a visual indicator (e.g., animated ellipsis in the Speech_Bubble) to show the agent is thinking.
6. IF the ElevenLabs SDK returns an error during an agent turn, THEN THE Turn_Controller SHALL log the error to the Chat_Log and SHALL advance `activeSeat` to the next seat after a 2-second delay.

---

### Requirement 9: Human Player Turn Input

**User Story:** As a solo player, I want to type or speak my action when it is my turn, so that I can participate in the game alongside the AI agents.

#### Acceptance Criteria

1. WHEN `activeSeat` equals `session.mySeat` in Solo Adventure mode, THE Turn_Controller SHALL display a text input field in the scene overlay for the human player to enter their action.
2. WHEN the human player submits a text action, THE Chat_Log SHALL append the human player's name, class, and action text as a new entry.
3. WHEN the human player submits a text action, THE Turn_Controller SHALL send the action text to the AI_DM_Agent for narration.
4. WHEN the AI_DM_Agent produces a narration response, THE Speech_Bubble above the DM position SHALL display the narration text.
5. WHEN the AI_DM_Agent narration is complete, THE Turn_Controller SHALL advance `activeSeat` to the next seat.
6. WHERE voice input is available in the browser, THE Turn_Controller SHALL provide a microphone button that captures speech and converts it to text using the ElevenLabs speech-to-text API before submitting as the player's action.
7. IF the human player's text input is empty, THEN THE Turn_Controller SHALL NOT submit the action and SHALL display a validation hint.

---

### Requirement 10: Agent Dialogue Overlay — Speech Bubbles

**User Story:** As a player, I want to see agent dialogue appear as speech bubbles above the characters in the 3D scene, so that conversations feel spatially grounded.

#### Acceptance Criteria

1. THE Speech_Bubble SHALL be rendered as an HTML overlay positioned above the corresponding character's 3D seat position using React Three Fiber's `Html` component or equivalent screen-space projection.
2. THE Speech_Bubble SHALL display the speaking character's name and class in the existing `font-title` style.
3. THE Speech_Bubble SHALL display the dialogue text in the existing `font-scribe italic` style.
4. THE Speech_Bubble SHALL fade in when dialogue begins and fade out after the dialogue ends or after a maximum display duration of 8 seconds.
5. WHEN multiple agents speak in sequence, THE Speech_Bubble for the previous speaker SHALL fade out before the next speaker's bubble appears.
6. THE Speech_Bubble SHALL be styled consistently with the existing parchment/tome aesthetic (dark background, ember/candle accent border).

---

### Requirement 11: Agent Dialogue Overlay — Chat Log

**User Story:** As a player, I want a scrollable chat log of all dialogue during the session, so that I can review what was said earlier.

#### Acceptance Criteria

1. THE Chat_Log SHALL be rendered as a fixed-position HTML overlay in a corner of the scene (bottom-left or bottom-right), not obscuring the 3D view.
2. THE Chat_Log SHALL display entries in chronological order, each showing the speaker's name, class colour accent, and message text.
3. THE Chat_Log SHALL be scrollable when the number of entries exceeds the visible area.
4. THE Chat_Log SHALL auto-scroll to the latest entry when a new message is appended.
5. THE Chat_Log SHALL be collapsible so the player can hide it to see the full scene.
6. THE Chat_Log SHALL be styled consistently with the existing parchment/tome aesthetic.

---

### Requirement 12: Shared Table Mode — No AI Player Agents

**User Story:** As a multiplayer host, I want the Shared Table mode to use only human players for character seats, so that the existing room-code join flow is preserved without AI interference.

#### Acceptance Criteria

1. WHEN Shared Table mode is selected, THE Session SHALL NOT create any AI_Player_Agent for any seat.
2. WHEN Shared Table mode is selected, THE Session SHALL use the existing setup flow: setup-players → setup-dm → setup-code → seating.
3. WHEN Shared Table mode is selected and `aiDM` is set to `true`, THE AI_DM_Agent SHALL be created as specified in Requirement 6.
4. WHEN Shared Table mode is selected and `aiDM` is set to `false`, THE Session SHALL NOT create any AI_DM_Agent.
5. THE Turn_Controller in Shared Table mode SHALL NOT automatically advance `activeSeat`; it SHALL wait for the active human player to submit their action before advancing.

---

### Requirement 13: Zustand Store Extensions

**User Story:** As a developer, I want the Zustand store to track game mode, agent registry, and turn state, so that all components can react to mode-specific behaviour.

#### Acceptance Criteria

1. THE Session SHALL be extended with a `gameMode` field of type `'solo' | 'multiplayer'` with a default value of `'multiplayer'`.
2. THE Session SHALL be extended with an `agentRegistry` field mapping seat index to ElevenLabs agent ID string, defaulting to an empty object.
3. THE Phase type SHALL be extended with a `'mode-select'` value inserted before `'landing'` in the flow, and a `'solo-setup'` value for the Solo Adventure character setup screen.
4. THE store SHALL expose a `setGameMode` action that sets `session.gameMode` and resets `session.seats` and `session.agentRegistry` to their defaults.
5. THE store SHALL expose a `registerAgent` action that stores an agent ID in `session.agentRegistry` at a given seat index.
6. THE store SHALL expose a `setActiveSeatAndSync` action that sets `activeSeat` and, when `session.gameMode` is `'multiplayer'`, also sets `session.mySeat` to the new `activeSeat` value.

---

### Requirement 14: ElevenLabs Agent Communication — Silent Background Mode

**User Story:** As a player, I want agent audio and communication to run silently in the background without the default ElevenLabs widget appearing, so that the custom speech bubble and chat log UI is the only visible interface.

#### Acceptance Criteria

1. THE ElevenLabs_SDK SHALL be initialised without rendering the default ElevenLabs conversation widget.
2. WHEN an agent session is started, THE ElevenLabs_SDK SHALL operate in a headless mode, with all audio output routed through the browser's audio context.
3. WHEN an agent produces a text transcript, THE ElevenLabs_SDK SHALL emit the transcript text to the Speech_Bubble and Chat_Log components via a React context or Zustand store event.
4. THE ElevenLabs_SDK agent sessions SHALL be started before the Phase advances to `entering`, so agents are ready when the scene loads.
5. WHEN the Phase transitions away from `table`, THE ElevenLabs_SDK SHALL terminate all active agent sessions and clear the Agent_Registry.

---

### Requirement 15: Voice Selection for AI Agents

**User Story:** As a player, I want each AI agent to have a voice that matches their character archetype, so that the audio experience reinforces the character's personality.

#### Acceptance Criteria

1. THE AI_Player_Agent for the fighter class SHALL use a voice that is plain, direct, and gruff, consistent with the ClassDef voice description "Speaks plain and iron-hard, each word a hammer stroke."
2. THE AI_Player_Agent for the wizard class SHALL use a voice that is measured and scholarly, consistent with "Measured, ancient, as if reading from a half-forgotten scroll."
3. THE AI_Player_Agent for the rogue class SHALL use a voice that is low and quick with a hint of mischief, consistent with "Low, quick, always a half-smile hidden in it."
4. THE AI_Player_Agent for the cleric class SHALL use a voice that is soft and warm with a prayerful cadence, consistent with "Soft, warm, the cadence of prayer."
5. THE AI_Player_Agent for the ranger class SHALL use a voice that is spare and weathered, consistent with "Spare, observant, weather in the vowels."
6. THE AI_Player_Agent for the paladin class SHALL use a voice that is solemn and resonant, consistent with "Solemn, resonant, each word an oath."
7. THE AI_DM_Agent SHALL use a deep, authoritative voice distinct from all player agent voices.
8. WHEN a voice matching the archetype description is not available in the ElevenLabs voice library, THE Agent_Registry SHALL fall back to the closest available voice and SHALL log a warning to the browser console.

---

### Requirement 16: Solo Adventure — Character Setup Screen

**User Story:** As a solo player, I want a simplified character setup screen where I only configure my own character, so that I can get into the game quickly.

#### Acceptance Criteria

1. THE Solo_Adventure setup screen SHALL display only the seat 0 name input and class picker, using the existing Tome layout.
2. THE Solo_Adventure setup screen SHALL display the three AI agent seats as pre-filled placeholders showing their auto-assigned class names and a label such as "AI Companion".
3. WHEN the human player submits their character name and class, THE Session SHALL claim seat 0 and auto-assign classes to seats 1–3 as specified in Requirement 2, Criterion 5.
4. THE Solo_Adventure setup screen SHALL display the `ClassDef.voice` description and `ClassDef.ability` for the selected class, consistent with the existing Seating component.
5. WHEN the human player has not entered a character name, THE Solo_Adventure setup screen SHALL disable the "Enter the Tavern" button.
6. THE Solo_Adventure setup screen SHALL display a "← BACK" button that returns the Phase to `mode-select`.
