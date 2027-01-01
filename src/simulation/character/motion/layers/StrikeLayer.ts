import type { StrikeName } from '../../strike/Strike';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';
import type { StrikeMotion } from '../strikes/StrikeMotion';

/** Hands the body over to the motion of the current strike. */
export class StrikeLayer implements MotionLayer {
  constructor(private readonly motions: Readonly<Record<StrikeName, StrikeMotion>>) {}

  apply(frame: MotionFrame, context: MotionContext): void {
    const { strike } = context;
    if (strike) this.motions[strike.name].apply(frame, strike, context);
  }
}
