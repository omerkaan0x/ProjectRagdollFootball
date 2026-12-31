import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget } from '../motion/MotionFrame';

/** What the kicking leg should do this tick. */
export interface KickPose {
  readonly side: Side;
  readonly foot: FootTarget;
  /** 0 = leg follows the other layers, 1 = leg follows the kick. */
  readonly weight: number;
  /** -1 = leg drawn back, 1 = leg fully in front. */
  readonly swing: number;
  /** Seconds since the other foot was planted for the strike, or `null` while it can still walk. */
  readonly plantedFor: number | null;
}
