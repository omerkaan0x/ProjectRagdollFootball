import { lerp, lerpVec } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget, MotionFrame } from './MotionFrame';

/** Everything that is no number is taken from `to`. */
export const blendTargets = (from: FootTarget, to: FootTarget, t: number): FootTarget => ({
  ...to,
  position: lerpVec(from.position, to.position, t),
  pitch: lerp(from.pitch, to.pitch, t),
});

/** Moves a foot from where the earlier layers put it towards a target. */
export const blendFoot = (frame: MotionFrame, side: Side, target: FootTarget, weight: number): void => {
  if (weight > 0) frame.feet[side] = blendTargets(frame.feet[side] ?? target, target, weight);
};
