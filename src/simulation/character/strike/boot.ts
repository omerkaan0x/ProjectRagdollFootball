import { vec3, type Vec3 } from '../../../shared/math';
import { footOf, type Side } from '../../ragdoll/SkeletonDefinition';
import type { StrikingSpot } from './StrikeTechnique';

/** Middle of the boot, relative to the ankle. */
const BOOT_CENTRE = vec3(0, -0.05, 0.08);

export const bootSpot = (side: Side, reach: number): StrikingSpot => ({ part: footOf(side), offset: BOOT_CENTRE, reach });

/** +1 for the left side, because +X points to the left. */
export const signOf = (side: Side): number => (side === 'left' ? 1 : -1);

/** Metres by which a ball that is right in front counts as being on the side of the stronger foot. */
const STRONG_FOOT_BONUS = 0.06;

/** The foot on whose side the ball is. `bonus` favours a foot that is better placed, in metres. */
export const nearerFoot = (ball: Vec3, bonus: Partial<Record<Side, number>> = {}): Side => {
  const left = ball.x + (bonus.left ?? 0);
  const right = -ball.x + (bonus.right ?? 0) + STRONG_FOOT_BONUS;
  return left > right ? 'left' : 'right';
};
