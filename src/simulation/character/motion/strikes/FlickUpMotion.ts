import { degrees, smoothstep, vec3 } from '../../../../shared/math';
import type { StrikeSwing } from '../../strike/Strike';
import { blendFoot, blendTargets } from '../blendFoot';
import type { FootTarget, MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';
import { balanceArms } from './balanceArms';
import type { StrikeMotion } from './StrikeMotion';
import type { SupportFoot } from './SupportFoot';

/** Slides the toes under the ball and pulls them up. */
export class FlickUpMotion implements StrikeMotion {
  constructor(private readonly support: SupportFoot) {}

  apply(frame: MotionFrame, swing: StrikeSwing, context: MotionContext): void {
    const { side, progress, weight } = swing;
    blendFoot(frame, side, footFor(swing), weight * smoothstep(-1.05, -0.7, progress));
    this.support.plant(frame, swing, context);
    const lift = smoothstep(-0.3, 0.8, progress) * weight;
    frame.leanForward -= degrees(7) * lift;
    balanceArms(frame, side, lift);
  }
}

const footFor = ({ contact: { x, y, z }, progress }: StrikeSwing): FootTarget => {
  const before: FootTarget = { position: vec3(x, 0.19, z - 0.5), pitch: degrees(4) };
  const under: FootTarget = { position: vec3(x, y - 0.03, z - 0.25), pitch: degrees(-6) };
  const raised: FootTarget = { position: vec3(x, y + 0.34, z - 0.2), pitch: degrees(-28) };
  return progress < 0
    ? blendTargets(before, under, smoothstep(-1, -0.15, progress))
    : blendTargets(under, raised, smoothstep(0, 0.9, progress));
};
