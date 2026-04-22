# Requirements Document

## Introduction

This document captures the requirements for the Tavern Scene Enhancements feature of a D&D/tabletop RPG web application rendered with React Three Fiber. The enhancements address three areas: correcting the spatial overlap between the Dungeon Master throne and the 4th player seat, improving the visual presence and animation of the DM character, and populating the round table with atmospheric props that reinforce the fantasy setting. Together these changes improve scene legibility, dramatic atmosphere, and immersion for all players.

## Glossary

- **TavernScene**: The root React Three Fiber `<Canvas>` component that composes all 3D scene elements.
- **SeatLayout**: The module (`seatLayout.ts`) responsible for computing seat angles, seat world positions, and the DM throne position around the round table.
- **DM**: The Dungeon Master character component (`DM.tsx`) — a large, hooded, animated figure seated at the far side of the table on an ornate throne.
- **Character**: A player character component (`Character.tsx`) representing one of up to four seated players around the table.
- **TableProps**: The `TableProps` component inside `Environment.tsx` that renders atmospheric items on the table surface.
- **Seat_Ring_Radius**: The radius of the circle on which player seats are placed (currently `3.0` world units).
- **DM_Arc**: The angular range around the table reserved exclusively for the DM throne, preventing player seats from occupying that region.
- **Betrayal_Event**: A named scene event (`'betrayal'`) that triggers heightened visual effects across the DM and post-processing stack.
- **Fireball_Event**: A named scene event (`'fireball'`) that triggers a projectile animation and camera shake.
- **Idle_Event**: The default scene state (`'idle'`) with no active dramatic event.
- **EventHandler**: The component that manages scene event lifecycle and timers.
- **CameraRig**: The component that positions and animates the player's first-person camera based on seat assignment and mouse input.
- **EffectComposer**: The post-processing pipeline (Bloom, Depth of Field, Chromatic Aberration, Noise, Vignette) applied to the rendered scene.
- **Emissive_Intensity**: A Three.js material property controlling how strongly a surface self-illuminates, independent of scene lighting.
- **Point_Light**: A Three.js omnidirectional light source that illuminates nearby geometry with distance falloff.
- **useFrame**: The React Three Fiber hook that executes a callback every render frame for animation.

---

## Requirements

### Requirement 1: DM and Player Seat Spatial Separation

**User Story:** As a player, I want the Dungeon Master's throne and all player seats to occupy distinct, non-overlapping positions around the table, so that characters are clearly distinguishable and the scene reads correctly at all player counts.

#### Acceptance Criteria

1. THE `SeatLayout` SHALL reserve a contiguous arc of at least 135° centered on the far side of the table (angle = π) exclusively for the DM throne.
2. WHEN `seatAngle` is called with any valid seat index `i` in `[0, total-1]` and any `total` in `[1, 4]`, THE `SeatLayout` SHALL return an angle that does not fall within the DM_Arc.
3. WHEN `total` equals 4, THE `SeatLayout` SHALL distribute all four seat angles within the remaining usable arc using endpoint-inclusive spacing, such that the first and last seats are placed at the arc boundaries.
4. THE `SeatLayout` SHALL position the DM throne at a Z offset of at least `-(Seat_Ring_Radius + 0.5)` world units, pushing it further from the table center than any player seat.
5. FOR ALL values of `total` in `[1, 4]`, the minimum angular separation between any two computed seat angles SHALL be greater than 0°.
6. FOR ALL values of `total` in `[1, 4]`, the minimum angular separation between any computed seat angle and the nearest boundary of the DM_Arc SHALL be greater than 0°.

---

### Requirement 2: DM Visual Presence — Lighting

**User Story:** As a player, I want the Dungeon Master to be clearly visible and dramatically lit from my seat, so that the DM reads as a threatening, imposing presence rather than a dark silhouette lost in shadow.

#### Acceptance Criteria

1. THE `DM` component SHALL include a front fill Point_Light positioned between the DM and the player seats, illuminating the DM figure from the player's perspective.
2. THE `DM` component SHALL include a red under-glow Point_Light positioned below and in front of the DM body, producing a horror up-light effect on the robe and face.
3. WHILE the scene event is `Idle_Event`, THE `DM` component SHALL animate the front fill Point_Light intensity by oscillating it within the range `[0.9, 1.5]` using a sinusoidal function over time.
4. WHILE the scene event is `Idle_Event`, THE `DM` component SHALL animate the red under-glow Point_Light intensity by oscillating it within the range `[2.2, 3.4]` using a compound sinusoidal function over time.
5. WHEN the scene event transitions to `Betrayal_Event`, THE `DM` component SHALL multiply the front fill Point_Light intensity by a factor of at least 1.5.
6. WHEN the scene event transitions to `Betrayal_Event`, THE `DM` component SHALL multiply the red under-glow Point_Light intensity by a factor of at least 2.0.
7. THE `DM` component SHALL include two eye Point_Lights, one per eye, each with a base intensity of at least 2.0, pulsing independently via sinusoidal animation.
8. WHEN the scene event transitions to `Betrayal_Event`, THE `DM` component SHALL change the eye Point_Light color and eye mesh material color to pure red (`#ff0000`).

---

### Requirement 3: DM Visual Presence — Geometry and Materials

**User Story:** As a player, I want the DM's eyes, collar, and robe to be visually prominent, so that the character's key features are immediately readable even in low ambient light.

#### Acceptance Criteria

1. THE `DM` component SHALL render each eye as a sphere mesh with a radius of at least 0.035 world units using `meshBasicMaterial` so the eyes are unaffected by scene lighting.
2. THE `DM` component SHALL render a translucent halo sphere around each eye with a radius at least 1.5× the eye sphere radius and an opacity no greater than 0.35, creating a glow bloom source.
3. THE `DM` component SHALL render the blood-red collar mesh with an `emissive` color in the red spectrum and an `emissiveIntensity` of at least 0.8.
4. WHEN the scene event transitions to `Betrayal_Event`, THE `DM` component SHALL increase the collar `emissiveIntensity` to a value visually distinguishable from the idle state.
5. WHEN the scene event transitions to `Betrayal_Event`, THE `DM` component SHALL change the outer robe mesh color to a darker red-tinted value (e.g., `#1a0000`) to distinguish it from the idle robe color.

---

### Requirement 4: DM Visual Presence — Animations

**User Story:** As a player, I want the DM to exhibit continuous, menacing animations, so that the character feels alive and threatening throughout the session.

#### Acceptance Criteria

1. THE `DM` component SHALL animate the body group with a vertical floating bob, oscillating position Y by at least ±0.06 world units at a frequency of approximately 0.7 Hz.
2. THE `DM` component SHALL animate the body group with a slow lateral sway, oscillating rotation Z by at least ±0.03 radians at a frequency of approximately 0.35 Hz.
3. THE `DM` component SHALL animate the outer robe mesh with a ripple effect by oscillating `rotation.y` and `scale.x` each frame.
4. THE `DM` component SHALL animate each arm mesh independently with a slow reaching gesture, oscillating `rotation.x` within the range `[-0.62, -0.38]` radians at a frequency of approximately 0.4 Hz, with a phase offset between the two arms.
5. THE `DM` component SHALL animate each eye mesh opacity with an independent sinusoidal pulse, with a random flicker event (opacity drop to ≤ 0.1) occurring at a probability of no more than 2% per frame.
6. THE `DM` component SHALL animate the open tome group with a subtle float, oscillating position Y by at least ±0.01 world units and rotation Z by at least ±0.02 radians.

---

### Requirement 5: Table Props — Atmospheric Items

**User Story:** As a player, I want to see a variety of D&D-themed props on the table surface, so that the scene feels like an active adventuring session rather than an empty set.

#### Acceptance Criteria

1. THE `TableProps` component SHALL render a crystal ball consisting of a stand mesh, an outer orb sphere mesh, and an inner swirl sphere mesh, positioned on the table surface.
2. THE `TableProps` component SHALL render at least two potion bottles of distinct colors (one green, one red), each consisting of a bottle body, neck, cork, and inner liquid glow mesh.
3. THE `TableProps` component SHALL render a rolled scroll with two end-cap meshes, positioned on the table surface.
4. THE `TableProps` component SHALL render an unrolled scroll as a plane mesh with at least four ink-line meshes and a curl mesh at one edge.
5. THE `TableProps` component SHALL render exactly three d20 dice using `icosahedronGeometry` with detail level 0, each with a distinct color and a random rotation.
6. THE `TableProps` component SHALL render an inkwell with a quill shaft cylinder mesh and a feather tip cone mesh.
7. THE `TableProps` component SHALL render a coin pile of at least four coin meshes using `cylinderGeometry`, each with a gold emissive material and a slight rotational offset.

---

### Requirement 6: Table Props — Lighting and Animation

**User Story:** As a player, I want the table props to emit subtle, animated light, so that they contribute to the scene's atmospheric lighting without overwhelming the primary light sources.

#### Acceptance Criteria

1. THE `TableProps` component SHALL attach a Point_Light to the crystal ball with color in the blue spectrum, a distance of no more than 3.0 world units, and an animated intensity oscillating within the range `[0.25, 0.75]`.
2. THE `TableProps` component SHALL attach a Point_Light to the green potion bottle with color `#40ff60`, a distance of no more than 1.5 world units, and an animated intensity that flickers using a compound sinusoidal function.
3. THE `TableProps` component SHALL attach a Point_Light to the red potion bottle with color in the red spectrum and a distance of no more than 1.5 world units.
4. THE `TableProps` component SHALL animate the crystal ball Point_Light intensity each frame using `useFrame`, ensuring the intensity value changes continuously.
5. THE `TableProps` component SHALL animate the rolled scroll group with a subtle drift, oscillating `rotation.z` by no more than ±0.02 radians.
6. IF a prop's Point_Light distance exceeds the table radius (2.2 world units), THEN THE `TableProps` component SHALL set the light's `decay` to at least 2 to prevent it from illuminating distant scene elements.

---

### Requirement 7: Scene Composition and Integration

**User Story:** As a developer, I want all enhanced components to be correctly composed within TavernScene, so that the scene renders without visual conflicts or missing elements.

#### Acceptance Criteria

1. THE `TavernScene` component SHALL render the `TableProps` component as a sibling of `Table`, `Map`, and `Candelabra` within the `EventHandler` subtree.
2. THE `TavernScene` component SHALL pass the current `event` string from the game store to the `DM` component on every render.
3. WHEN the scene event is `Betrayal_Event`, THE `EffectComposer` SHALL increase the `Vignette` darkness to at least 0.9.
4. WHEN the scene event is `Betrayal_Event` or `Fireball_Event`, THE `EffectComposer` SHALL increase the `ChromaticAberration` offset to at least `(0.003, 0.003)`.
5. THE `TavernScene` component SHALL render the `DM` component outside the player seat map loop, ensuring it is instantiated exactly once per scene.
6. WHEN `seatPosition` is called with a seat index and player count, THE `TavernScene` component SHALL pass the resulting `THREE.Vector3` components as the `position` prop of the corresponding `Character` component.

---

### Requirement 8: Seat Layout — Round-Trip Consistency

**User Story:** As a developer, I want the seat layout functions to produce stable, deterministic outputs, so that camera positions and character placements are consistent across re-renders.

#### Acceptance Criteria

1. FOR ALL valid inputs `(i, total)` where `i` is in `[0, total-1]` and `total` is in `[1, 4]`, calling `seatAngle(i, total)` twice with the same arguments SHALL return the same value (pure function, no side effects).
2. FOR ALL valid inputs `(i, total)`, calling `seatPosition(i, total)` SHALL return a `THREE.Vector3` whose Y component is exactly 0.
3. FOR ALL valid inputs `(i, total)`, the distance from `seatPosition(i, total)` to the world origin SHALL equal `Seat_Ring_Radius` (within floating-point tolerance of 1e-6).
4. THE `dmPosition` function SHALL return a `THREE.Vector3` whose X component is exactly 0 and whose Y component is exactly 0.
5. FOR ALL valid inputs `(i, total)`, the `seatCamera` function SHALL return an `eye` position whose Y component equals 1.45 world units.
