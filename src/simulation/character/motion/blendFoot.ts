import { lerp, lerpVec } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget, MotionFrame } from './MotionFrame';

/** Moves a foot from where the earlier layers put it towards a target. */
export const blendFoot = (frame: MotionFrame, side: Side, target: FootTarget, weight: number): void => {
  const current = frame.feet[side] ?? target;
  frame.feet[side] = {
    position: lerpVec(current.position, target.position, weight),
    pitch: lerp(current.pitch, target.pitch, weight),
  };
};
