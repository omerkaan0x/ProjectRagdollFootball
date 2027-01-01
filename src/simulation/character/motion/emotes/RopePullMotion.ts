import { add, degrees, lerp, multiply, rotationX, rotationY, smoothstep, vec3 } from '../../../../shared/math';
import type { RopePull } from '../../emotes/moves/RopePull';
import { signOf } from '../../strike/boot';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { EmoteMotion } from './EmoteMotion';

/** Metres by which the feet stand further apart than usual. */
const WIDE = 0.05;
/** Seconds by which the heavy upper body has to start before the arms and the hips to arrive together with them. */
const BODY_LEAD = 0.1;

/** Upright with the arms stretched forward, then leaning back with the elbows behind and the hips in front. */
export class RopePullMotion implements EmoteMotion {
  constructor(private readonly dance: RopePull) {}

  apply(frame: MotionFrame, time: number): void {
    const start = smoothstep(0, 0.2, time);
    const pull = this.dance.pull(time);
    const lean = this.dance.pull(time + BODY_LEAD);
    const sway = (this.dance.count(time) % 2 ? 1 : -1) * pull;
    const back = (from: number, to: number): number => degrees(lerp(from, to, lean)) * start;

    frame.pelvisHeight -= lerp(0.02, 0.07, pull) * start;
    frame.leanForward = back(-1, -14);
    frame.leanSideways = degrees(4) * sway;
    frame.joints.spine = rotationX(back(0, -10));
    // The shoulders turn a little to the side of the sway.
    frame.joints.chest = multiply(rotationY(degrees(8) * sway), rotationX(back(0, -10)));
    frame.joints.head = rotationX(back(0, 22));
    for (const side of ['left', 'right'] as const) {
      const foot = frame.feet[side];
      const shift = vec3(signOf(side) * WIDE * start, 0, -this.dance.hipShift(time));
      if (foot) frame.feet[side] = { ...foot, position: add(foot.position, shift) };
      poseArm(frame, side, {
        lower: degrees(lerp(72, lerp(84, 74, pull), start)),
        swing: degrees(lerp(72, -62, pull)) * start,
        bend: degrees(lerp(18, lerp(28, 100, pull), start)),
      });
    }
  }
}
