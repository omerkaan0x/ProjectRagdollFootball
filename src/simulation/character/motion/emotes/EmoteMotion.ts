import type { MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';

/** What one emote looks like, by the seconds since it has begun. */
export interface EmoteMotion {
  apply(frame: MotionFrame, time: number, context: MotionContext): void;
}
