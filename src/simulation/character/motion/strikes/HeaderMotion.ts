import { clamp, compose, degrees, lerp, multiply, rotationX, rotationY, rotationZ, smoothstep } from '../../../../shared/math';
import type { StrikeSwing } from '../../strike/Strike';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { MotionContext } from '../MotionLayer';
import type { StrikeMotion } from './StrikeMotion';

/** Metres from the pelvis up to the forehead when the body is straight. */
const FOREHEAD = 0.77;

/** Arches the back and snaps the upper body and the forehead through the ball. */
export class HeaderMotion implements StrikeMotion {
  /** The body follows its pose with a delay, so the snap has to be over before the contact. */
  apply(frame: MotionFrame, { contact, progress, power, weight }: StrikeSwing, { pelvisHeight }: MotionContext): void {
    // -1 = arched backwards, 1 = bent forwards.
    const back = smoothstep(-1.1, -0.6, progress);
    const snap = smoothstep(-0.6, -0.15, progress);
    const bend = lerp(-back, 1, snap) * weight * lerp(0.75, 1, power);
    // A low ball is met by bending further instead of ducking under it.
    const duck = clamp((pelvisHeight + FOREHEAD - contact.y) / 0.35, 0, 1) * snap * weight;

    frame.leanForward += degrees(9 * bend + 16 * duck);
    const towards = clamp(contact.x / 0.4, -1, 1) * weight;
    frame.leanSideways += degrees(9) * towards;
    frame.joints.spine = multiply(rotationX(degrees(15 * bend + 14 * duck)), rotationZ(-degrees(8) * towards));
    frame.joints.chest = compose(rotationY(degrees(10) * towards), rotationX(degrees(17 * bend + 14 * duck)));
    frame.joints.head = rotationX(degrees(24 * bend - 12 * duck));
    for (const side of ['left', 'right'] as const) {
      poseArm(frame, side, {
        lower: degrees(lerp(70, 40, weight)),
        swing: degrees(lerp(45, -40, snap)) * weight,
        bend: degrees(lerp(20, 60, weight)),
      });
    }
  }
}
