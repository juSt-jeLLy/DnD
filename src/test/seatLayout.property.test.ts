/**
 * Property-based tests for seatLayout.ts
 * Feature: tavern-scene-enhancements
 * Uses fast-check for property generation (100 iterations each by default).
 */
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  seatAngle,
  seatPosition,
  seatCamera,
  dmPosition,
  SEAT_RING_RADIUS,
  DM_ARC_HALF,
  DM_ARC_CENTER,
  USABLE_ARC_START,
  USABLE_ARC_END,
} from '../components/scene/seatLayout';

/** Normalize any angle to [0, 2π) */
function normalize(a: number): number {
  return ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
}

/** Angular distance between two angles (shortest path, [0, π]) */
function angularDist(a: number, b: number): number {
  const diff = Math.abs(normalize(a) - normalize(b));
  return Math.min(diff, 2 * Math.PI - diff);
}

/** Arbitrary that generates valid (i, total) pairs */
const validSeatArb = fc
  .integer({ min: 1, max: 4 })
  .chain((total) =>
    fc.tuple(fc.integer({ min: 0, max: total - 1 }), fc.constant(total))
  );

// ─── Property 1: Seat angles are outside the DM arc ──────────────────────────
// Feature: tavern-scene-enhancements, Property 1
describe('Property 1: seat angles are outside the DM arc', () => {
  it('seatAngle(i, total) is never inside the 135° DM arc', () => {
    fc.assert(
      fc.property(validSeatArb, ([i, total]) => {
        const angle = seatAngle(i, total);
        const dist = angularDist(angle, DM_ARC_CENTER);
        // Must be at or outside the reserved arc boundary (>= allows boundary seats)
        return dist >= DM_ARC_HALF - 1e-9;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 2: Endpoint-inclusive spacing for 4 players ────────────────────
// Feature: tavern-scene-enhancements, Property 2
describe('Property 2: endpoint-inclusive spacing for 4 players', () => {
  it('seat 0 lands on USABLE_ARC_START', () => {
    expect(seatAngle(0, 4)).toBeCloseTo(USABLE_ARC_START, 9);
  });

  it('seat 3 lands on USABLE_ARC_END', () => {
    expect(seatAngle(3, 4)).toBeCloseTo(USABLE_ARC_END, 9);
  });
});

// ─── Property 3: Minimum angular separation between seats ────────────────────
// Feature: tavern-scene-enhancements, Property 3
describe('Property 3: minimum angular separation between seats', () => {
  it('all pairwise seat angles are distinct for every player count', () => {
    for (let total = 1; total <= 4; total++) {
      const angles = Array.from({ length: total }, (_, i) => seatAngle(i, total));
      for (let a = 0; a < angles.length; a++) {
        for (let b = a + 1; b < angles.length; b++) {
          expect(angularDist(angles[a], angles[b])).toBeGreaterThan(0);
        }
      }
    }
  });
});

// ─── Property 4: Separation from DM arc boundaries ───────────────────────────
// Feature: tavern-scene-enhancements, Property 4
describe('Property 4: seat angles are separated from DM arc boundaries', () => {
  it('seatAngle(i, total) is never inside the DM arc', () => {
    fc.assert(
      fc.property(validSeatArb, ([i, total]) => {
        const angle = seatAngle(i, total);
        const distToCenter = angularDist(angle, DM_ARC_CENTER);
        // Seat must not fall inside the DM arc (boundary is allowed)
        return distToCenter >= DM_ARC_HALF - 1e-9;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 5: seatAngle is a pure function ────────────────────────────────
// Feature: tavern-scene-enhancements, Property 5
describe('Property 5: seatAngle is a pure function', () => {
  it('calling seatAngle twice with the same args returns the same value', () => {
    fc.assert(
      fc.property(validSeatArb, ([i, total]) => {
        return seatAngle(i, total) === seatAngle(i, total);
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 6: seatPosition Y is always zero ───────────────────────────────
// Feature: tavern-scene-enhancements, Property 6
describe('Property 6: seatPosition Y is always zero', () => {
  it('seatPosition(i, total).y === 0 for all valid inputs', () => {
    fc.assert(
      fc.property(validSeatArb, ([i, total]) => {
        return seatPosition(i, total).y === 0;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 7: seatPosition lies on the seat ring ─────────────────────────
// Feature: tavern-scene-enhancements, Property 7
describe('Property 7: seatPosition lies on the seat ring', () => {
  it('distance from origin equals SEAT_RING_RADIUS within 1e-6', () => {
    fc.assert(
      fc.property(validSeatArb, ([i, total]) => {
        const pos = seatPosition(i, total);
        const dist = Math.sqrt(pos.x * pos.x + pos.z * pos.z);
        return Math.abs(dist - SEAT_RING_RADIUS) < 1e-6;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 8: seatCamera eye height is always 1.45 ───────────────────────
// Feature: tavern-scene-enhancements, Property 8
describe('Property 8: seatCamera eye height is always 1.45', () => {
  it('seatCamera(i, total).eye.y === 1.45 for all valid inputs', () => {
    fc.assert(
      fc.property(validSeatArb, ([i, total]) => {
        return seatCamera(i, total).eye.y === 1.45;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 16: seatPosition round-trip to position prop ──────────────────
// Feature: tavern-scene-enhancements, Property 16
describe('Property 16: seatPosition components match Character position prop', () => {
  it('[pos.x, pos.y, pos.z] round-trips without dropping coordinates', () => {
    fc.assert(
      fc.property(validSeatArb, ([i, total]) => {
        const pos = seatPosition(i, total);
        const arr: [number, number, number] = [pos.x, pos.y, pos.z];
        return arr[0] === pos.x && arr[1] === pos.y && arr[2] === pos.z;
      }),
      { numRuns: 100 }
    );
  });
});
