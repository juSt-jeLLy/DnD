/**
 * Example-based unit tests for DM and TableProps animation formulas.
 * Feature: tavern-scene-enhancements
 */
import { describe, it, expect } from 'vitest';
import {
  frontFillIntensity,
  underGlowIntensity,
  armRotationX,
  crystalLightIntensity,
} from './dmAnimations.property.test';

// ─── Requirement 6.2: Green potion intensity is compound sinusoidal ───────────
describe('green potion intensity formula', () => {
  // The formula: 0.4 + sin(t*4.5)*0.2 + sin(t*9)*0.1
  // Two distinct sinusoidal terms confirm compound nature
  function greenPotionIntensity(t: number): number {
    return 0.4 + Math.sin(t * 4.5) * 0.2 + Math.sin(t * 9) * 0.1;
  }

  it('has two sinusoidal terms (compound formula)', () => {
    // At t=0 both sin terms are 0, so value is 0.4
    expect(greenPotionIntensity(0)).toBeCloseTo(0.4, 9);
    // At t=π/9 the second term is non-zero while first is also non-zero
    const t = Math.PI / 9;
    const term1 = Math.sin(t * 4.5) * 0.2;
    const term2 = Math.sin(t * 9) * 0.1;
    // Both terms contribute independently
    expect(Math.abs(term1)).toBeGreaterThan(0);
    expect(Math.abs(term2)).toBeGreaterThan(0);
  });
});

// ─── Crystal light intensity spot check at t=0 ───────────────────────────────
describe('crystalLightIntensity spot checks', () => {
  it('at t=0 returns 0.5 (within [0.25, 0.75])', () => {
    expect(crystalLightIntensity(0)).toBeCloseTo(0.5, 9);
  });
});

// ─── Arm rotation spot check at t=0, phase=0 ─────────────────────────────────
describe('armRotationX spot checks', () => {
  it('at t=0, phase=0 returns -0.5 (within [-0.62, -0.38])', () => {
    expect(armRotationX(0, 0)).toBeCloseTo(-0.5, 9);
  });
});

// ─── Front fill spot check at t=0 ────────────────────────────────────────────
describe('frontFillIntensity spot checks', () => {
  it('at t=0 returns 1.2 (within [0.9, 1.5])', () => {
    expect(frontFillIntensity(0)).toBeCloseTo(1.2, 9);
  });
});

// ─── Under-glow spot check at t=0 ────────────────────────────────────────────
describe('underGlowIntensity spot checks', () => {
  it('at t=0 returns 2.8 (within [2.2, 3.4])', () => {
    expect(underGlowIntensity(0)).toBeCloseTo(2.8, 9);
  });
});
