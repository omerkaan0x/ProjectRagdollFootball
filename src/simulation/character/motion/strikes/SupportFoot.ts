import { add, clamp, horizontal, length, normalize, scale, smoothstep, vec3 } from '../../../../shared/math';
import type { LegMeasurements } from '../../../ragdoll/SkeletonDefinition';
import { signOf } from '../../strike/boot';
import type { StrikeSwing } from '../../strike/Strike';
import { blendFoot } from '../blendFoot';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';

/** How far in front of the body the support foot lands, and how far it may trail behind. */
const REACH = 0.28;

/** A walking support leg would hit the ball first, so it stays on one spot while the body moves over it. */
export class SupportFoot {
  constructor(private readonly leg: LegMeasurements) {}

  plant(frame: MotionFrame, { side: kickingSide, plantedFor, weight }: StrikeSwing, { velocity }: MotionContext): void {
    if (plantedFor === null) return;
    const side = kickingSide === 'left' ? 'right' : 'left';
    const planar = horizontal(velocity);
    const speed = length(planar);
    const along = clamp(REACH - speed * plantedFor, -REACH, REACH);
    const base = vec3(signOf(side) * this.leg.hipOffset.x, this.leg.ankleHeight, 0);
    const position = add(base, scale(normalize(planar), along));
    blendFoot(frame, side, { position, pitch: 0 }, weight * smoothstep(0.5, 1.5, speed));
  }
}
