import { vec3, type Vec3 } from '../../../shared/math';
import { footOf, type Side } from '../../ragdoll/SkeletonDefinition';
import type { StrikingSpot } from './StrikeTechnique';

/** Middle of the boot, relative to the ankle. */
const BOOT_CENTRE = vec3(0, -0.05, 0.08);

export const bootSpot = (side: Side, reach: number): StrikingSpot => ({ part: footOf(side), offset: BOOT_CENTRE, reach });

/** Middle of the sole, relative to the ankle. */
const SOLE = vec3(0, -0.095, 0.1);

export const soleSpot = (side: Side, reach: number): StrikingSpot => ({ part: footOf(side), offset: SOLE, reach });

/** Back of the boot, relative to the ankle. */
const HEEL = vec3(0, -0.05, -0.07);

export const heelSpot = (side: Side, reach: number): StrikingSpot => ({ part: footOf(side), offset: HEEL, reach });

/** +1 for the left side, because +X points to the left. */
export const signOf = (side: Side): number => (side === 'left' ? 1 : -1);

/** Metres by which a ball that is right in front counts as being on the side of the stronger foot. */
const STRONG_FOOT_BONUS = 0.06;

/** Favours a foot that is better placed, by so many metres. */
export type FootBonus = readonly [foot: Side | null, metres: number];

/** The foot on whose side the ball is. */
export const nearerFoot = (ball: Vec3, ...bonuses: readonly FootBonus[]): Side => {
  const lead = bonuses.reduce((sum, [foot, metres]) => (foot ? sum + signOf(foot) * metres : sum), 2 * ball.x);
  return lead > STRONG_FOOT_BONUS ? 'left' : 'right';
};
