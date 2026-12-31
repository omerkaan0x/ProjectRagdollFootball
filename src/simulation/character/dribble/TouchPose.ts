import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget } from '../motion/MotionFrame';

/** What the foot that goes for the ball should do this tick. */
export interface TouchPose {
  readonly side: Side;
  readonly foot: FootTarget;
  /** 0 = foot follows the other layers, 1 = foot is at the ball. */
  readonly weight: number;
  /** Metres the pelvis has to sink so that the leg gets there. */
  readonly lunge: number;
}
