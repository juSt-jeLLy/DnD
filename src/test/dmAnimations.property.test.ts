/**
 * Property-based tests for DM and TableProps animation formulas.
 * Feature: tavern-scene-enhancements
 * All formulas are extracted as pure functions for testability.
 */
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// ─── Pure formula extractions ─────────────────────────────────────────────────

/** DM front fill light intensity (idle) */
export function frontFillIntensity(t: number): number {
  return 1.2 + Math.sin(t * 1.1) * 0.3;
}

/** DM front fill light intensity (betrayal) */
export function betrayalFrontFill(t: number): number {
  return frontFillIntensity(t) * 1.5;
}

/** DM under-glow intensity (idle) */
export function underGlowIntensity(t: number): number {
  return 2.8 + Math.sin(t * 1.8) * 0.3 + Math.sin(t * 5.5) * 0.1;
}

/** DM under-glow intensity (betrayal) */
export function betrayalUnderGlow(t: number): number {
  return underGlowIntensity(t) * 2.2;
}

/** DM arm rotation X */
export function armRotationX(t: number, phase: number): number {
  return -0.5 + Math.sin(t * 0.4 + phase) * 0.12;
}

/** Crystal ball light intensity */
export function crystalLightIntensity(t: number): number {
  return 0.5 + Math.sin(t * 1.6) * 0.2 + Math.sin(t * 3.8) * 0.05;
}

/** Scroll drift rotation Z */
export function scrollDrift(t: number): number {
  return Math.sin(t * 0.4) * 0.015;
}

// ─── Arbitrary for time values ────────────────────────────────────────────────
const timeArb = fc.float({ min: 0, max: 1e6, noNaN: true });

// ─── Property 9: Front fill intensity stays in idle range ────────────────────
// Feature: tavern-scene-enhancements, Property 9
describe('Property 9: front fill intensity stays in [0.9, 1.5]', () => {
  it('frontFillIntensity(t) is in [0.9, 1.5] for all t ≥ 0', () => {
    fc.assert(
      fc.property(timeArb, (t) => {
        const v = frontFillIntensity(t);
        return v >= 0.9 && v <= 1.5;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 10: Under-glow intensity stays in idle range ───────────────────
// Feature: tavern-scene-enhancements, Property 10
describe('Property 10: under-glow intensity stays in [2.2, 3.4]', () => {
  it('underGlowIntensity(t) is in [2.2, 3.4] for all t ≥ 0', () => {
    fc.assert(
      fc.property(timeArb, (t) => {
        const v = underGlowIntensity(t);
        return v >= 2.2 && v <= 3.4;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 11: Betrayal multiplies front fill by at least 1.5× ────────────
// Feature: tavern-scene-enhancements, Property 11
describe('Property 11: betrayal front fill is ≥ 1.5× idle', () => {
  it('betrayalFrontFill(t) >= 1.5 * frontFillIntensity(t) for all t ≥ 0', () => {
    fc.assert(
      fc.property(timeArb, (t) => {
        return betrayalFrontFill(t) >= 1.5 * frontFillIntensity(t) - 1e-9;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 12: Betrayal multiplies under-glow by at least 2.0× ────────────
// Feature: tavern-scene-enhancements, Property 12
describe('Property 12: betrayal under-glow is ≥ 2.0× idle', () => {
  it('betrayalUnderGlow(t) >= 2.0 * underGlowIntensity(t) for all t ≥ 0', () => {
    fc.assert(
      fc.property(timeArb, (t) => {
        return betrayalUnderGlow(t) >= 2.0 * underGlowIntensity(t) - 1e-9;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 13: Arm rotation stays in [-0.62, -0.38] ───────────────────────
// Feature: tavern-scene-enhancements, Property 13
describe('Property 13: arm rotation X stays in [-0.62, -0.38]', () => {
  it('armRotationX(t, phase) is in [-0.62, -0.38] for all t ≥ 0 and phase', () => {
    fc.assert(
      fc.property(
        timeArb,
        fc.float({ min: 0, max: Math.fround(2 * Math.PI), noNaN: true }),
        (t, phase) => {
          const v = armRotationX(t, phase);
          return v >= -0.62 && v <= -0.38;
        }
      ),
      { numRuns: 100 }
    );
  });
});

// ─── Property 14: Crystal ball light intensity stays in [0.25, 0.75] ─────────
// Feature: tavern-scene-enhancements, Property 14
describe('Property 14: crystal light intensity stays in [0.25, 0.75]', () => {
  it('crystalLightIntensity(t) is in [0.25, 0.75] for all t ≥ 0', () => {
    fc.assert(
      fc.property(timeArb, (t) => {
        const v = crystalLightIntensity(t);
        return v >= 0.25 && v <= 0.75;
      }),
      { numRuns: 100 }
    );
  });
});

// ─── Property 15: Scroll drift stays within ±0.02 radians ────────────────────
// Feature: tavern-scene-enhancements, Property 15
describe('Property 15: scroll drift stays within ±0.02 radians', () => {
  it('scrollDrift(t) is in [-0.02, 0.02] for all t ≥ 0', () => {
    fc.assert(
      fc.property(timeArb, (t) => {
        const v = scrollDrift(t);
        return v >= -0.02 && v <= 0.02;
      }),
      { numRuns: 100 }
    );
  });
});
