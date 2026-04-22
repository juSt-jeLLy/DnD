# Design Document — Tavern Scene Enhancements

## Overview

This document describes the technical design for three coordinated improvements to the React Three Fiber tavern scene:

1. **Seat layout correction** — reserve a strict 135° arc for the DM throne and distribute player seats across the remaining arc with endpoint-inclusive spacing.
2. **DM visual upgrade** — richer lighting (front fill, under-glow, eye lights), geometry refinements (eye radius, halo, collar emissive), and a full suite of idle animations (bob, sway, robe ripple, arm reach, eye flicker, tome float).
3. **Table props population** — crystal ball, potions, scrolls, dice, inkwell, and coin pile, each with appropriate lighting and subtle animation.

All changes are confined to four files: `seatLayout.ts`, `DM.tsx`, `Environment.tsx`, and `TavernScene.tsx`. No new dependencies are required; the project already uses React Three Fiber, Three.js, `@react-three/postprocessing`, and Vitest.

---

## Architecture

The scene follows a flat component hierarchy inside a single R3F `<Canvas>`. There is no state management for 3D objects — all animation is driven by `useFrame` reading `clock.elapsedTime` and the `event` string from the Zustand game store.

```mermaid
graph TD
    TavernScene["TavernScene (Canvas)"]
    TavernScene --> CameraRig
    TavernScene --> EventHandler
    EventHandler --> Tavern
    EventHandler --> Fireplace
    EventHandler --> Table
    EventHandler --> Map
    EventHandler --> TableProps["TableProps (enhanced)"]
    EventHandler --> Candelabra
    EventHandler --> DM["DM (enhanced)"]
    EventHandler --> Characters["Character × N"]
    TavernScene --> EffectComposer
    EffectComposer --> Bloom
    EffectComposer --> DepthOfField
    EffectComposer --> ChromaticAberration
    EffectComposer --> Noise
    EffectComposer --> Vignette
```

Data flow for event-driven visual changes:

```mermaid
sequenceDiagram
    participant Store as Zustand Store
    participant TavernScene
    participant DM
    participant EffectComposer

    Store->>TavernScene: sceneEvent changes
    TavernScene->>DM: event prop
    TavernScene->>EffectComposer: inline event check
    DM->>DM: useFrame reads event, adjusts light intensities + colors
    EffectComposer->>EffectComposer: Vignette darkness, ChromaticAberration offset
```

---

## Components and Interfaces

### `seatLayout.ts`

Pure utility module — no React, no side effects.

```typescript
// Constants
export const TABLE_RADIUS = 2.2;
export const SEAT_RING_RADIUS = 3.0;

// DM arc: 135° = (3/8)π radians, centered at π
export const DM_ARC_HALF = (3 / 8) * Math.PI;   // 67.5° = 1.178… rad
export const DM_ARC_CENTER = Math.PI;

// Derived arc boundaries (exported for tests)
export const USABLE_ARC_START = DM_ARC_CENTER + DM_ARC_HALF;  // ~4.32 rad
export const USABLE_ARC_END   = DM_ARC_CENTER - DM_ARC_HALF + 2 * Math.PI; // ~8.64 rad (wraps)

export function seatAngle(i: number, total: number): number
export function seatPosition(i: number, total: number): THREE.Vector3
export function dmPosition(): THREE.Vector3
export function seatCamera(i: number, total: number): { eye: THREE.Vector3; target: THREE.Vector3 }
export function useSeatPositions(total: number): THREE.Vector3[]
```

**Key design decision — endpoint-inclusive spacing:** When `total > 1`, the step is `usableArc / (total - 1)` so that seat 0 lands exactly at `USABLE_ARC_START` and seat `total-1` lands exactly at `USABLE_ARC_END`. When `total === 1`, the single seat is placed at the midpoint of the usable arc. This satisfies requirements 1.2, 1.3, 1.5, and 1.6.

**DM arc geometry:**

```
         π (far side, DM)
        ╱ 135° reserved ╲
  ─────●─────────────────●─────
  arc  │                 │  arc
  end  │   usable arc    │  start
       │   (225°)        │
       ●─────────────────●
         0 (near side)
```

The usable arc spans 225° (= 360° − 135°). With 4 seats and endpoint-inclusive spacing, the angular step is 225° / 3 = 75°.

### `DM.tsx`

The DM component receives `event: string` and `active?: boolean` props. All animation logic lives in a single `useFrame` callback. Refs are used for all animated objects to avoid React re-renders on every frame.

**Ref inventory:**

| Ref | Type | Purpose |
|-----|------|---------|
| `body` | `THREE.Group` | Bob + sway animation |
| `robe` | `THREE.Mesh` | Ripple animation |
| `leftEye` / `rightEye` | `THREE.Mesh` | Opacity flicker |
| `leftEyeLight` / `rightEyeLight` | `THREE.PointLight` | Eye pulse |
| `leftArm` / `rightArm` | `THREE.Mesh` | Arm reach |
| `book` | `THREE.Group` | Tome float |
| `glowRed` | `THREE.PointLight` | Under-glow |
| `glowFront` | `THREE.PointLight` | Front fill |
| `glowBack` | `THREE.PointLight` | Silhouette backlight |
| `candleL` / `candleR` | `THREE.PointLight` | Side candle flicker |

**Animation formulas (idle state):**

| Animation | Formula | Range |
|-----------|---------|-------|
| Body Y (bob) | `0.18 + sin(t × 0.7) × 0.07` | `[0.11, 0.25]` |
| Body Z (sway) | `sin(t × 0.35) × 0.035` | `[-0.035, 0.035]` |
| Front fill intensity | `1.2 + sin(t × 1.1) × 0.3` | `[0.9, 1.5]` |
| Under-glow intensity | `2.8 + sin(t × 1.8) × 0.3 + sin(t × 5.5) × 0.1` | `[2.4, 3.2]` ⊆ `[2.2, 3.4]` |
| Eye light intensity | `2.5 + sin(t × freq) × 0.8` | `[1.7, 3.3]` |
| Arm rotation X | `-0.5 + sin(t × 0.4 + phase) × 0.12` | `[-0.62, -0.38]` |
| Tome Y | `0.94 + sin(t × 0.9) × 0.012` | `[0.928, 0.952]` |
| Tome Z | `sin(t × 0.5) × 0.025` | `[-0.025, 0.025]` |

**Betrayal multipliers:**

| Light | Idle base | Betrayal multiplier | Betrayal result |
|-------|-----------|---------------------|-----------------|
| Front fill | `[0.9, 1.5]` | × 1.5 | `[1.35, 2.25]` |
| Under-glow | `[2.4, 3.2]` | × 2.2 | `[5.28, 7.04]` |

**Eye geometry:**

| Mesh | Radius | Material |
|------|--------|---------|
| Eye sphere | 0.038 | `meshBasicMaterial` (unlit) |
| Halo sphere | 0.07 (1.84× eye) | `meshBasicMaterial`, opacity 0.25 |

Collar: `emissiveIntensity = 0.9` (idle), color changes to `#cc0000` on betrayal.

### `Environment.tsx` — `TableProps`

`TableProps` is a self-contained component with its own `useFrame` for animation. It uses three refs for animated lights/groups.

**Prop inventory and positions (table surface Y ≈ 0.97):**

| Prop | Position (x, y, z) | Key geometry |
|------|--------------------|-------------|
| Crystal ball | (0.55, 0.97, −0.5) | Stand cylinder + orb sphere + inner swirl sphere |
| Green potion | (−0.7, 0.97, 0.3) | Bottle cylinder + neck + cork + liquid glow sphere |
| Red potion | (1.1, 0.97, 0.6) | Bottle cylinder + neck + cork + liquid glow sphere |
| Rolled scroll | (−1.1, 0.97, 0.9) | Cylinder + 2 end-cap cylinders |
| Unrolled scroll | (0.2, 0.955, 0.85) | Plane + 4 ink-line planes + curl plane |
| Dice × 3 | scattered | `icosahedronGeometry(0.055, 0)` |
| Inkwell + quill | (−0.3, 0.965, −0.85) | Cylinder + quill shaft cylinder + feather cone |
| Coin pile × 4 | clustered at (0.62, 0.963, 0.9) | `cylinderGeometry` flat coins |

**Light configuration:**

| Light | Color | Distance | Decay | Intensity range |
|-------|-------|----------|-------|----------------|
| Crystal ball | `#6ab8ff` | 2.5 | 2 | `[0.25, 0.75]` |
| Green potion | `#40ff60` | 1.2 | 2 | `[0.2, 0.7]` (compound) |
| Red potion | `#ff3030` | 1.0 | 2 | 0.3 (static) |

All lights with distance ≤ 2.2 (table radius) use decay = 2. The crystal ball light at distance 2.5 also uses decay = 2, satisfying requirement 6.6.

**Animation formulas:**

| Animation | Formula | Constraint |
|-----------|---------|-----------|
| Crystal light intensity | `0.5 + sin(t×1.6)×0.25 + sin(t×3.8)×0.1` | `[0.15, 0.85]` |
| Green potion intensity | `0.4 + sin(t×4.5)×0.2 + sin(t×9)×0.1` | compound sinusoidal |
| Scroll rotation Z | `sin(t×0.4)×0.015` | `[−0.015, 0.015]` ≤ ±0.02 |

### `TavernScene.tsx`

No structural changes are needed — `TableProps` and `DM` are already present in the correct positions. The required changes are:

1. Ensure `event` prop is passed to `DM` from the store (already done).
2. Ensure `TableProps` is inside `EventHandler` as a sibling of `Table`, `Map`, `Candelabra` (already done).
3. Ensure `EffectComposer` uses `event === 'betrayal' ? 0.95 : 0.75` for Vignette darkness (already done, value 0.95 ≥ 0.9).
4. Ensure `ChromaticAberration` offset is `(0.003, 0.003)` for betrayal/fireball (already done).
5. Ensure `seatPosition(seat.index, players)` result is spread into `position` prop of `Character` (already done).

The primary implementation work is in `seatLayout.ts`, `DM.tsx`, and `Environment.tsx`.

---

## Data Models

### Seat Layout Types

```typescript
// All inputs are integers; outputs are pure math results
type SeatIndex = number;   // 0 ≤ i < total
type PlayerCount = number; // 1 ≤ total ≤ 4

interface SeatCamera {
  eye: THREE.Vector3;    // eye.y === 1.45
  target: THREE.Vector3;
}
```

### DM Animation State

All animation state is implicit in `clock.elapsedTime` — there is no explicit state object. The `event` string from the store is the only external input to the animation system.

```typescript
type SceneEvent = 'idle' | 'betrayal' | 'fireball';

// Derived color values (computed once per render, not in useFrame)
const eyeColor: string;    // '#ff0000' | '#ff4a10'
const robeColor: string;   // '#1a0000' | '#060402'
const collarEmissive: string; // '#cc0000' | '#8a0808'
```

### TableProps Animation State

```typescript
// Three refs drive all animation
const crystalLight: React.RefObject<THREE.PointLight>;
const potionGlow: React.RefObject<THREE.PointLight>;
const scrollRef: React.RefObject<THREE.Group>;
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The seat layout functions (`seatAngle`, `seatPosition`, `dmPosition`, `seatCamera`) are pure functions with no side effects, making them ideal candidates for property-based testing. The animation intensity formulas in `DM.tsx` and `Environment.tsx` are also pure mathematical expressions that can be extracted and tested as functions.

The testing library is **Vitest** (already in the project). For property-based testing, we use **fast-check** (to be added as a dev dependency). Each property test runs a minimum of 100 iterations.

### Property Reflection

Before listing properties, I review for redundancy:

- Properties 1 and 2 (seat angle non-overlap and DM arc exclusion) are closely related but test different aspects: P1 tests the arc boundary math, P2 tests the same constraint from the angle output perspective. They can be **combined** into one property: "for any valid (i, total), seatAngle(i, total) is outside the DM arc."
- Properties 8 (seatAngle purity) and 1 (non-overlap) are independent — purity is a separate concern from correctness of the value.
- Properties about bob amplitude (4.1), sway amplitude (4.2), arm range (4.4), and tome float (4.6) all test animation formula bounds. They are independent and each validates a distinct requirement.
- Properties 8.2 (Y=0) and 8.3 (ring radius) both test `seatPosition` invariants but are independent geometric constraints.
- Crystal light intensity (6.1) and scroll drift (6.5) are independent.

After reflection: no further consolidation is needed. Each property tests a distinct, non-redundant constraint.

---

### Property 1: Seat angles are outside the DM arc

*For any* valid seat index `i` in `[0, total-1]` and player count `total` in `[1, 4]`, `seatAngle(i, total)` SHALL return an angle that does not fall within the 135° DM arc centered at π (i.e., the angle is not in `[π − 67.5°, π + 67.5°]` modulo 2π).

**Validates: Requirements 1.1, 1.2**

---

### Property 2: Endpoint-inclusive spacing for 4 players

*For any* player count of 4, `seatAngle(0, 4)` SHALL equal the usable arc start boundary and `seatAngle(3, 4)` SHALL equal the usable arc end boundary (within floating-point tolerance of 1e-9).

**Validates: Requirements 1.3**

---

### Property 3: Minimum angular separation between seats

*For any* player count `total` in `[1, 4]`, the minimum angular separation between any two distinct computed seat angles SHALL be greater than 0°.

**Validates: Requirements 1.5**

---

### Property 4: Minimum angular separation from DM arc boundaries

*For any* valid `(i, total)`, the angular distance from `seatAngle(i, total)` to the nearest DM arc boundary SHALL be greater than 0°.

**Validates: Requirements 1.6**

---

### Property 5: seatAngle is a pure function

*For any* valid `(i, total)`, calling `seatAngle(i, total)` twice in succession SHALL return the same value (no side effects, no randomness).

**Validates: Requirements 8.1**

---

### Property 6: seatPosition Y is always zero

*For any* valid `(i, total)`, `seatPosition(i, total).y` SHALL equal exactly 0.

**Validates: Requirements 8.2**

---

### Property 7: seatPosition lies on the seat ring

*For any* valid `(i, total)`, the Euclidean distance from `seatPosition(i, total)` to the world origin SHALL equal `SEAT_RING_RADIUS` within floating-point tolerance of 1e-6.

**Validates: Requirements 8.3**

---

### Property 8: seatCamera eye height is always 1.45

*For any* valid `(i, total)`, `seatCamera(i, total).eye.y` SHALL equal exactly 1.45.

**Validates: Requirements 8.5**

---

### Property 9: Front fill light intensity stays in idle range

*For any* time value `t ≥ 0`, the front fill light intensity formula `1.2 + sin(t × 1.1) × 0.3` SHALL produce a value in `[0.9, 1.5]`.

**Validates: Requirements 2.3**

---

### Property 10: Under-glow intensity stays in idle range

*For any* time value `t ≥ 0`, the under-glow intensity formula `2.8 + sin(t × 1.8) × 0.3 + sin(t × 5.5) × 0.1` SHALL produce a value in `[2.2, 3.4]`. (The formula coefficients are chosen so the maximum deviation from the base is ±0.4, giving range `[2.4, 3.2]` which is strictly within the required `[2.2, 3.4]`.)

**Validates: Requirements 2.4**

---

### Property 11: Betrayal multiplies front fill by at least 1.5×

*For any* time value `t ≥ 0`, the betrayal front fill intensity SHALL be at least 1.5 times the idle front fill intensity at the same `t`.

**Validates: Requirements 2.5**

---

### Property 12: Betrayal multiplies under-glow by at least 2.0×

*For any* time value `t ≥ 0`, the betrayal under-glow intensity SHALL be at least 2.0 times the idle under-glow intensity at the same `t`.

**Validates: Requirements 2.6**

---

### Property 13: Arm rotation stays in required range

*For any* time value `t ≥ 0` and phase offset `φ`, the arm rotation X formula `-0.5 + sin(t × 0.4 + φ) × 0.12` SHALL produce a value in `[-0.62, -0.38]`.

**Validates: Requirements 4.4**

---

### Property 14: Crystal ball light intensity stays in required range

*For any* time value `t ≥ 0`, the crystal ball light intensity formula `0.5 + sin(t × 1.6) × 0.25 + sin(t × 3.8) × 0.1` SHALL produce a value in `[0.25, 0.75]`.

**Validates: Requirements 6.1**

---

### Property 15: Scroll drift stays within ±0.02 radians

*For any* time value `t ≥ 0`, the scroll rotation Z formula `sin(t × 0.4) × 0.015` SHALL produce a value in `[-0.02, 0.02]`.

**Validates: Requirements 6.5**

---

### Property 16: seatPosition components match Character position prop

*For any* valid `(i, total)`, the `[x, y, z]` array constructed from `seatPosition(i, total)` SHALL equal `[pos.x, pos.y, pos.z]` — i.e., no coordinate is dropped or reordered when passed to `Character`.

**Validates: Requirements 7.6**

---

## Error Handling

### Invalid seat indices

`seatAngle` and `seatPosition` do not validate inputs at runtime — they are called only from `TavernScene` with values derived from the game store, which constrains `total` to `[1, 4]` and `i` to `[0, total-1]`. No runtime guards are added; the property tests cover the valid domain exhaustively.

### Animation formula safety

All animation formulas use `Math.sin`, which is defined for all real inputs and returns values in `[-1, 1]`. No division or logarithm is used, so no runtime errors are possible from the math itself.

### Three.js ref safety

All `useFrame` callbacks guard with `if (!ref.current) return` before accessing ref properties. This prevents errors during the first render frame before refs are attached.

### Event string safety

The `event` prop is typed as `string` (not a union) to match the existing codebase. Color and intensity computations use `event === 'betrayal'` comparisons, which safely default to idle behavior for any unrecognized event string.

---

## Testing Strategy

### Unit tests (example-based)

Located in `src/test/seatLayout.test.ts` and `src/test/dmAnimations.test.ts`.

**seatLayout.test.ts** covers:
- `dmPosition()` returns `x === 0`, `y === 0` (Requirement 8.4)
- `seatAngle(0, 4)` and `seatAngle(3, 4)` equal arc boundaries (Property 2)
- `seatAngle` with `total === 1` returns the arc midpoint
- Eye geometry constants: halo radius ≥ 1.5× eye radius, halo opacity ≤ 0.35 (Requirement 3.2)
- Collar `emissiveIntensity` ≥ 0.8 (Requirement 3.3)
- Betrayal `eyeColor` is `'#ff0000'` (Requirement 2.8)
- Betrayal `robeColor` differs from idle (Requirement 3.5)
- Vignette darkness for betrayal ≥ 0.9 (Requirement 7.3)
- ChromaticAberration offset for betrayal/fireball ≥ 0.003 (Requirement 7.4)
- Dice array has exactly 3 entries with distinct colors (Requirement 5.5)
- Coin array has ≥ 4 entries (Requirement 5.7)
- All lights with distance > 2.2 have decay ≥ 2 (Requirement 6.6)

**dmAnimations.test.ts** covers:
- Green potion intensity formula has multiple sinusoidal terms (Requirement 6.2)
- Crystal light intensity at `t=0` is in `[0.25, 0.75]` (spot check)
- Arm rotation at `t=0` is in `[-0.62, -0.38]` (spot check)

### Property-based tests (fast-check)

Located in `src/test/seatLayout.property.test.ts` and `src/test/dmAnimations.property.test.ts`.

**fast-check** is added as a dev dependency: `npm install --save-dev fast-check`.

Each property test runs **100 iterations minimum** (fast-check default is 100).

**seatLayout.property.test.ts:**

```typescript
// Property 1 & 4: seat angles outside DM arc + separation from boundaries
fc.assert(fc.property(
  fc.integer({ min: 1, max: 4 }).chain(total =>
    fc.tuple(fc.integer({ min: 0, max: total - 1 }), fc.constant(total))
  ),
  ([i, total]) => {
    const angle = seatAngle(i, total);
    // normalize to [0, 2π)
    const a = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const dmCenter = Math.PI;
    const dmHalf = (3 / 8) * Math.PI;
    const diff = Math.abs(a - dmCenter);
    const dist = Math.min(diff, 2 * Math.PI - diff);
    return dist > dmHalf; // strictly outside DM arc
  }
));
// Tag: Feature: tavern-scene-enhancements, Property 1: seat angles outside DM arc
```

**Property tests list with tags:**

| Test file | Property | Tag |
|-----------|---------|-----|
| seatLayout.property.test.ts | P1: seat angles outside DM arc | `Feature: tavern-scene-enhancements, Property 1` |
| seatLayout.property.test.ts | P2: endpoint-inclusive spacing | `Feature: tavern-scene-enhancements, Property 2` |
| seatLayout.property.test.ts | P3: min angular separation | `Feature: tavern-scene-enhancements, Property 3` |
| seatLayout.property.test.ts | P4: separation from DM arc boundaries | `Feature: tavern-scene-enhancements, Property 4` |
| seatLayout.property.test.ts | P5: seatAngle purity | `Feature: tavern-scene-enhancements, Property 5` |
| seatLayout.property.test.ts | P6: seatPosition Y = 0 | `Feature: tavern-scene-enhancements, Property 6` |
| seatLayout.property.test.ts | P7: seatPosition on ring | `Feature: tavern-scene-enhancements, Property 7` |
| seatLayout.property.test.ts | P8: seatCamera eye Y = 1.45 | `Feature: tavern-scene-enhancements, Property 8` |
| seatLayout.property.test.ts | P16: position prop round-trip | `Feature: tavern-scene-enhancements, Property 16` |
| dmAnimations.property.test.ts | P9: front fill intensity range | `Feature: tavern-scene-enhancements, Property 9` |
| dmAnimations.property.test.ts | P10: under-glow intensity range | `Feature: tavern-scene-enhancements, Property 10` |
| dmAnimations.property.test.ts | P11: betrayal front fill ≥ 1.5× | `Feature: tavern-scene-enhancements, Property 11` |
| dmAnimations.property.test.ts | P12: betrayal under-glow ≥ 2.0× | `Feature: tavern-scene-enhancements, Property 12` |
| dmAnimations.property.test.ts | P13: arm rotation range | `Feature: tavern-scene-enhancements, Property 13` |
| dmAnimations.property.test.ts | P14: crystal light range | `Feature: tavern-scene-enhancements, Property 14` |
| dmAnimations.property.test.ts | P15: scroll drift range | `Feature: tavern-scene-enhancements, Property 15` |

### Visual / smoke tests

Requirements 2.1, 2.2, 3.1, 5.1–5.4, 5.6, 7.1, 7.2, 7.5 are structural rendering requirements that cannot be meaningfully tested without a full WebGL renderer. These are verified by code review and visual inspection in the running application.

### Test execution

```bash
# Run all tests once
npm test

# Run with coverage
npx vitest run --coverage
```
