import * as THREE from 'three';
import { useMemo } from 'react';

export const TABLE_RADIUS = 2.2;         // round table
export const SEAT_RING_RADIUS = 3.0;     // seats sit on this circle

// DM arc constants — 135° reserved for the DM throne, centered at π (far side)
export const DM_ARC_HALF   = (3 / 8) * Math.PI;          // 67.5° in radians
export const DM_ARC_CENTER = Math.PI;                      // far side of table

// Usable arc boundaries (where player seats may be placed)
// USABLE_ARC_START is just after the DM arc ends on the right side (going clockwise)
// USABLE_ARC_END   is just before the DM arc begins on the left side
export const USABLE_ARC_START = DM_ARC_CENTER + DM_ARC_HALF;  // ~4.320 rad
export const USABLE_ARC_END   = DM_ARC_CENTER - DM_ARC_HALF + 2 * Math.PI; // ~8.639 rad (wraps past 2π)

/** Seats evenly distributed around the ROUND table.
 *  Seat 0 is at USABLE_ARC_START, seat (total-1) is at USABLE_ARC_END.
 *  Endpoint-inclusive spacing ensures no seat falls inside the DM arc. */
export function seatAngle(i: number, total: number): number {
  if (total === 1) {
    // Single seat: midpoint of the usable arc
    return (USABLE_ARC_START + USABLE_ARC_END) / 2;
  }
  const usableArc = USABLE_ARC_END - USABLE_ARC_START; // 225° = (5/4)π
  const step = usableArc / (total - 1);
  return USABLE_ARC_START + i * step;
}

export function seatPosition(i: number, total: number): THREE.Vector3 {
  const a = seatAngle(i, total);
  // In our scene: +Z is toward the camera (front), -Z is far (DM side).
  const x = Math.sin(a) * SEAT_RING_RADIUS;
  const z = Math.cos(a) * SEAT_RING_RADIUS;
  return new THREE.Vector3(x, 0, z);
}

export function dmPosition(): THREE.Vector3 {
  // Far side of the table, directly opposite the near-center seat gap.
  // Offset ≥ 0.5 beyond SEAT_RING_RADIUS so the throne never overlaps player seats.
  return new THREE.Vector3(0, 0, -(SEAT_RING_RADIUS + 0.6));
}

/** Camera at the seat, chest-height, looking across the table toward the DM. */
export function seatCamera(i: number, total: number): { eye: THREE.Vector3; target: THREE.Vector3 } {
  const p = seatPosition(i, total);
  // Eye slightly inside the seat toward the table, raised to head height
  const inward = p.clone().multiplyScalar(0.88);
  const eye = new THREE.Vector3(inward.x, 1.45, inward.z);
  // Look across the table toward the DM's chair area
  const dm = dmPosition();
  const target = new THREE.Vector3(dm.x, 1.55, dm.z + 0.2);
  return { eye, target };
}

export function useSeatPositions(total: number): THREE.Vector3[] {
  return useMemo(() => Array.from({ length: total }, (_, i) => seatPosition(i, total)), [total]);
}
