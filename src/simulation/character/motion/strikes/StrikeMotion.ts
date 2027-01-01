import type { StrikeSwing } from '../../strike/Strike';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';

/** What one kind of strike looks like, from drawing back to following through. */
export interface StrikeMotion {
  apply(frame: MotionFrame, swing: StrikeSwing, context: MotionContext): void;
}
