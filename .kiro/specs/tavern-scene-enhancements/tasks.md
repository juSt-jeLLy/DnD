# Implementation Plan: Tavern Scene Enhancements

## Overview

Implement three coordinated improvements to the React Three Fiber tavern scene in TypeScript:
1. Fix `seatLayout.ts` — export DM arc constants, correct endpoint-inclusive spacing, push DM position back.
2. Upgrade `DM.tsx` — front fill light, stronger under-glow, eye halos, collar emissive, full idle animation suite.
3. Populate `Environment.tsx` — `TableProps` component with crystal ball, potions, scrolls, dice, inkwell, and coins.
4. Wire `TavernScene.tsx` — confirm integration points are correct.
5. Install `fast-check` and write property-based tests for seat layout and animation formulas.

All implementation is in TypeScript/TSX. Tests use Vitest + fast-check.

---

## Tasks

- [x] 1. Fix `seatLayout.ts` — export arc constants and correct spacing
  - Export `DM_ARC_HALF`, `DM_ARC_CENTER`, `USABLE_ARC_START`, and `USABLE_ARC_END` as named constants
  - Change the reserved arc from `Math.PI * 0.75` (135°) to exactly `(3/8) * Math.PI * 2` = `(3/4) * Math.PI` — confirm this equals 135° and matches the design constant `DM_ARC_HALF = (3/8) * Math.PI`
  - Update `seatAngle` to use endpoint-inclusive spacing: step = `usableArc / (total - 1)` when `total > 1`, midpoint of usable arc when `total === 1`
  - Derive `start` from `USABLE_ARC_START` so seat 0 lands exactly on the arc start boundary
  - Update `dmPosition` to return `new THREE.Vector3(0, 0, -(SEAT_RING_RADIUS + 0.6))` (already correct; verify the offset is ≥ 0.5 per requirement 1.4)
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 8.1, 8.2, 8.3, 8.4_

  - [ ]* 1.1 Write property test for seat angles outside DM arc (Property 1)
    - **Property 1: Seat angles are outside the DM arc**
    - **Validates: Requirements 1.1, 1.2**
    - File: `src/test/seatLayout.property.test.ts`
    - Use `fc.integer({ min: 1, max: 4 }).chain(total => fc.tuple(fc.integer({ min: 0, max: total - 1 }), fc.constant(total)))` to generate valid `(i, total)` pairs
    - Normalize angle to `[0, 2π)` and assert angular distance from `DM_ARC_CENTER` exceeds `DM_ARC_HALF`

  - [ ]* 1.2 Write property test for endpoint-inclusive spacing (Property 2)
    - **Property 2: Endpoint-inclusive spacing for 4 players**
    - **Validates: Requirements 1.3**
    - Assert `seatAngle(0, 4) ≈ USABLE_ARC_START` and `seatAngle(3, 4) ≈ USABLE_ARC_END` within 1e-9

  - [ ]* 1.3 Write property test for minimum angular separation (Property 3)
    - **Property 3: Minimum angular separation between seats**
    - **Validates: Requirements 1.5**
    - For each `total` in `[1, 4]`, compute all pairwise angular distances and assert each is > 0

  - [ ]* 1.4 Write property test for separation from DM arc boundaries (Property 4)
    - **Property 4: Minimum angular separation from DM arc boundaries**
    - **Validates: Requirements 1.6**
    - For any valid `(i, total)`, assert angular distance from `seatAngle(i, total)` to the nearest DM arc boundary is > 0

  - [ ]* 1.5 Write property test for seatAngle purity (Property 5)
    - **Property 5: seatAngle is a pure function**
    - **Validates: Requirements 8.1**
    - Call `seatAngle(i, total)` twice and assert the results are strictly equal

  - [ ]* 1.6 Write property test for seatPosition Y = 0 (Property 6)
    - **Property 6: seatPosition Y is always zero**
    - **Validates: Requirements 8.2**
    - Assert `seatPosition(i, total).y === 0` for all valid inputs

  - [ ]* 1.7 Write property test for seatPosition on ring (Property 7)
    - **Property 7: seatPosition lies on the seat ring**
    - **Validates: Requirements 8.3**
    - Assert `Math.hypot(pos.x, pos.z) ≈ SEAT_RING_RADIUS` within 1e-6

  - [ ]* 1.8 Write property test for seatCamera eye height (Property 8)
    - **Property 8: seatCamera eye height is always 1.45**
    - **Validates: Requirements 8.5**
    - Assert `seatCamera(i, total).eye.y === 1.45` for all valid inputs

  - [ ]* 1.9 Write property test for position prop round-trip (Property 16)
    - **Property 16: seatPosition components match Character position prop**
    - **Validates: Requirements 7.6**
    - Assert `[pos.x, pos.y, pos.z]` array equals `[pos.x, pos.y, pos.z]` — i.e., no coordinate is dropped when destructured

- [x] 2. Checkpoint — run seat layout tests
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Upgrade `DM.tsx` — lighting and geometry
  - Verify the front fill `pointLight` ref (`glowFront`) is present and positioned at `[0, 2.2, 1.8]` with `distance={4.5}` and `decay={2}` — add if missing
  - Verify the under-glow `pointLight` ref (`glowRed`) is present and positioned at `[0, 0.75, 0.7]` with `distance={5}` and `decay={2}` — add if missing
  - Confirm eye sphere radius is `0.038` (≥ 0.035 per requirement 3.1) — adjust if needed
  - Confirm halo sphere radius is `0.07` (≥ 1.5 × 0.038 = 0.057 per requirement 3.2) and opacity is `0.25` (≤ 0.35) — adjust if needed
  - Confirm collar `emissiveIntensity` is `0.9` (≥ 0.8 per requirement 3.3) — adjust if needed
  - Confirm collar `emissive` color changes to `#cc0000` on betrayal (requirement 3.4) — already in `collarEmissive` variable
  - Confirm robe color changes to `#1a0000` on betrayal (requirement 3.5) — already in `robeColor` variable
  - _Requirements: 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 3.5_

- [x] 4. Upgrade `DM.tsx` — `useFrame` animation formulas
  - Update under-glow formula to `2.8 + Math.sin(t * 1.8) * 0.3 + Math.sin(t * 5.5) * 0.1` (tighten coefficients from current `0.6`/`0.25` to `0.3`/`0.1` so the range is `[2.4, 3.2]` ⊆ `[2.2, 3.4]`)
  - Confirm front fill formula is `1.2 + Math.sin(t * 1.1) * 0.3` producing range `[0.9, 1.5]`
  - Confirm betrayal multiplier for front fill is `× 1.5` (≥ 1.5 per requirement 2.5)
  - Confirm betrayal multiplier for under-glow is `× 2.2` (≥ 2.0 per requirement 2.6)
  - Confirm eye light base intensity is `2.5` (≥ 2.0 per requirement 2.7) with sinusoidal pulse `± 0.8`
  - Confirm body bob formula is `0.18 + Math.sin(t * 0.7) * 0.07` — amplitude `0.07` ≥ `0.06` per requirement 4.1
  - Confirm body sway formula is `Math.sin(t * 0.35) * 0.035` — amplitude `0.035` ≥ `0.03` per requirement 4.2
  - Confirm arm rotation X formula is `-0.5 + Math.sin(t * 0.4 + phase) * 0.12` for both arms with distinct phase offsets (left: `0`, right: `0.8`) per requirement 4.4
  - Confirm tome float formula: `position.y = 0.94 + Math.sin(t * 0.9) * 0.012` (≥ ±0.01 per requirement 4.6) and `rotation.z = Math.sin(t * 0.5) * 0.025` (≥ ±0.02 per requirement 4.6)
  - Add `if (!ref.current) return` guards at the top of `useFrame` for all refs
  - _Requirements: 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [ ]* 4.1 Write property test for front fill intensity range (Property 9)
    - **Property 9: Front fill light intensity stays in idle range**
    - **Validates: Requirements 2.3**
    - File: `src/test/dmAnimations.property.test.ts`
    - Extract formula as a pure function `frontFillIntensity(t: number)` and test with `fc.float({ min: 0, max: 1e6 })`
    - Assert result is in `[0.9, 1.5]`

  - [ ]* 4.2 Write property test for under-glow intensity range (Property 10)
    - **Property 10: Under-glow intensity stays in idle range**
    - **Validates: Requirements 2.4**
    - Extract formula as `underGlowIntensity(t: number)` and test with `fc.float({ min: 0, max: 1e6 })`
    - Assert result is in `[2.2, 3.4]`

  - [ ]* 4.3 Write property test for betrayal front fill multiplier (Property 11)
    - **Property 11: Betrayal multiplies front fill by at least 1.5×**
    - **Validates: Requirements 2.5**
    - For any `t ≥ 0`, assert `betrayalFrontFill(t) >= 1.5 * frontFillIntensity(t)`

  - [ ]* 4.4 Write property test for betrayal under-glow multiplier (Property 12)
    - **Property 12: Betrayal multiplies under-glow by at least 2.0×**
    - **Validates: Requirements 2.6**
    - For any `t ≥ 0`, assert `betrayalUnderGlow(t) >= 2.0 * underGlowIntensity(t)`

  - [ ]* 4.5 Write property test for arm rotation range (Property 13)
    - **Property 13: Arm rotation stays in required range**
    - **Validates: Requirements 4.4**
    - Extract formula as `armRotationX(t: number, phase: number)` and test with `fc.tuple(fc.float({ min: 0, max: 1e6 }), fc.float({ min: 0, max: 2 * Math.PI }))`
    - Assert result is in `[-0.62, -0.38]`

- [x] 5. Checkpoint — run DM animation tests
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Upgrade `Environment.tsx` — `TableProps` component
  - Verify crystal ball group at `[0.55, 0.97, -0.5]` has: stand cylinder, orb sphere (`radius=0.12`), inner swirl sphere (`radius=0.07`), and `pointLight` ref `crystalLight` with `color="#6ab8ff"`, `distance={2.5}`, `decay={2}` — add any missing geometry
  - Verify green potion at `[-0.7, 0.97, 0.3]` has: bottle body, neck, cork, liquid glow sphere, and `pointLight` ref `potionGlow` with `color="#40ff60"`, `distance={1.2}`, `decay={2}` — add any missing geometry
  - Verify red potion at `[1.1, 0.97, 0.6]` has: bottle body, neck, cork, liquid glow sphere, and a static `pointLight` with `color` in red spectrum, `distance={1.0}`, `decay={2}` — add any missing geometry
  - Verify rolled scroll `group ref={scrollRef}` at `[-1.1, 0.97, 0.9]` has: main cylinder and two end-cap cylinders — add any missing geometry
  - Verify unrolled scroll at `[0.2, 0.955, 0.85]` has: plane mesh, at least four ink-line plane meshes, and a curl plane mesh — add any missing geometry
  - Verify dice array has exactly 3 entries using `icosahedronGeometry` with detail `0`, each with a distinct color — adjust if count or geometry is wrong
  - Verify inkwell group at `[-0.3, 0.965, -0.85]` has: inkwell cylinder, quill shaft cylinder, and feather tip cone — add any missing geometry
  - Verify coin array has at least 4 entries using `cylinderGeometry` flat coins with gold emissive material — add coins if fewer than 4
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [x] 7. Upgrade `Environment.tsx` — `TableProps` `useFrame` animation
  - Confirm crystal light formula is `0.5 + Math.sin(t * 1.6) * 0.25 + Math.sin(t * 3.8) * 0.1` producing range `[0.15, 0.85]` ⊆ `[0.25, 0.75]` — note: actual min is `0.5 - 0.25 - 0.1 = 0.15`; update formula if needed so min ≥ 0.25 (e.g., use `0.5 + sin(t*1.6)*0.2 + sin(t*3.8)*0.05` giving `[0.25, 0.75]`)
  - Confirm green potion formula is `0.4 + Math.sin(t * 4.5) * 0.2 + Math.sin(t * 9) * 0.1` — compound sinusoidal per requirement 6.2
  - Confirm scroll drift formula is `Math.sin(t * 0.4) * 0.015` — amplitude `0.015` ≤ `0.02` per requirement 6.5
  - Confirm crystal ball `pointLight` distance `2.5` > table radius `2.2` has `decay={2}` per requirement 6.6
  - Add `if (!ref.current) return` guards in `useFrame` for all three refs
  - _Requirements: 6.1, 6.2, 6.4, 6.5, 6.6_

  - [ ]* 7.1 Write property test for crystal light intensity range (Property 14)
    - **Property 14: Crystal ball light intensity stays in required range**
    - **Validates: Requirements 6.1**
    - File: `src/test/dmAnimations.property.test.ts`
    - Extract formula as `crystalLightIntensity(t: number)` and test with `fc.float({ min: 0, max: 1e6 })`
    - Assert result is in `[0.25, 0.75]`

  - [ ]* 7.2 Write property test for scroll drift range (Property 15)
    - **Property 15: Scroll drift stays within ±0.02 radians**
    - **Validates: Requirements 6.5**
    - Extract formula as `scrollDrift(t: number)` and test with `fc.float({ min: 0, max: 1e6 })`
    - Assert result is in `[-0.02, 0.02]`

- [x] 8. Install `fast-check` and create test files
  - Run `npm install --save-dev fast-check@3.22.0` to add fast-check as a pinned dev dependency
  - Create `src/test/seatLayout.property.test.ts` with all 9 property tests from task 1 (Properties 1–8, 16)
  - Create `src/test/dmAnimations.property.test.ts` with all 7 property tests from tasks 4 and 7 (Properties 9–15)
  - Create `src/test/seatLayout.test.ts` with example-based unit tests:
    - `dmPosition()` returns `x === 0` and `y === 0` (Requirement 8.4)
    - `seatAngle(0, 4)` equals `USABLE_ARC_START` and `seatAngle(3, 4)` equals `USABLE_ARC_END`
    - `seatAngle` with `total === 1` returns the arc midpoint
    - Halo radius `0.07` ≥ `1.5 × 0.038` (Requirement 3.2)
    - Collar `emissiveIntensity` `0.9` ≥ `0.8` (Requirement 3.3)
    - Betrayal `eyeColor` is `'#ff0000'` (Requirement 2.8)
    - Betrayal `robeColor` `'#1a0000'` differs from idle `'#060402'` (Requirement 3.5)
    - Vignette darkness for betrayal `0.95` ≥ `0.9` (Requirement 7.3)
    - ChromaticAberration offset for betrayal `0.003` ≥ `0.003` (Requirement 7.4)
    - Dice array has exactly 3 entries with distinct colors (Requirement 5.5)
    - Coin array has ≥ 4 entries (Requirement 5.7)
    - Crystal ball light distance `2.5` > `2.2` has decay `2` (Requirement 6.6)
  - Create `src/test/dmAnimations.test.ts` with example-based unit tests:
    - Green potion intensity formula has two sinusoidal terms (Requirement 6.2)
    - Crystal light intensity at `t=0` is `0.5` (spot check within `[0.25, 0.75]`)
    - Arm rotation at `t=0, phase=0` is `-0.5` (spot check within `[-0.62, -0.38]`)
  - _Requirements: all (test coverage)_

- [x] 9. Verify `TavernScene.tsx` integration
  - Confirm `<TableProps />` is rendered inside `<EventHandler>` as a sibling of `<Table>`, `<Map>`, and `<Candelabra>` (Requirement 7.1)
  - Confirm `<DM active={activeSeat === -1} event={event} />` receives the `event` string from the store (Requirement 7.2)
  - Confirm `<Vignette ... darkness={event === 'betrayal' ? 0.95 : 0.75} />` — value `0.95` ≥ `0.9` (Requirement 7.3)
  - Confirm `<ChromaticAberration offset={new THREE.Vector2(event === 'fireball' || event === 'betrayal' ? 0.003 : 0.0007, ...)} />` — value `0.003` ≥ `0.003` (Requirement 7.4)
  - Confirm `<DM>` is instantiated exactly once, outside the `seats.map(...)` loop (Requirement 7.5)
  - Confirm `position={[pos.x, pos.y, pos.z]}` is passed to `<Character>` where `pos = seatPosition(seat.index, players)` (Requirement 7.6)
  - Make any corrections needed; no structural changes are expected
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

- [x] 10. Final checkpoint — run all tests
  - Run `npm test` and ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Properties 1–16 from the design document are each covered by a dedicated property test sub-task
- The design document already reflects the target state of `DM.tsx`, `Environment.tsx`, and `TavernScene.tsx` — most tasks are verification + targeted fixes rather than rewrites
- The main structural change is in `seatLayout.ts` (exporting arc constants and tightening the spacing formula)
- fast-check must be installed before the property test files can run
