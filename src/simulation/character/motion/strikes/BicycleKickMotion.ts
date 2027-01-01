import { degrees, lerp, rotationX, slerp, smoothstep, vec3 } from '../../../../shared/math';
import type { StrikeSwing } from '../../strike/Strike';
import { poseArm } from '../armPose';
import type { MotionFrame } from '../MotionFrame';
import type { StrikeMotion } from './StrikeMotion';

/** How far the body tips backwards until it meets the ball, and how it lies when it comes down. */
const TIPPED = degrees(112);
const LYING = degrees(88);
/** The boot hits the ball from below and in front, on its way over the head. */
const ANKLE_FROM_BALL = vec3(0, -0.16, 0.12);
const STRETCHED_FOOT = degrees(30);

/** Hip angles, measured from a leg in line with the body. Negative lifts the leg to the front. */
const KNEE_UP = degrees(-95);
const LEG_DOWN = degrees(-15);

/**
 * Tips over backwards like a pair of scissors: the free leg goes up first and comes down again while the kicking leg
 * swings over the head. Afterwards the back and the arms take the landing.
 */
export class BicycleKickMotion implements StrikeMotion {
  apply(frame: MotionFrame, { side, contact, progress }: StrikeSwing): void {
    const [kicking, free] = side === 'left' ? (['L', 'R'] as const) : (['R', 'L'] as const);
    const landing = smoothstep(0.4, 1, progress);
    frame.leanForward = -lerp(TIPPED * smoothstep(-1.05, -0.3, progress), LYING, landing);
    frame.leanSideways = 0;

    const swingUp = smoothstep(-0.8, -0.35, progress);
    frame.feet.left = frame.feet.right = null;
    frame.joints[`upperLeg${kicking}`] = rotationX(degrees(10));
    frame.joints[`lowerLeg${kicking}`] = rotationX(degrees(75));
    frame.joints[`foot${kicking}`] = rotationX(STRETCHED_FOOT);
    if (swingUp > 0 && landing < 1) {
      const { x, y, z } = ANKLE_FROM_BALL;
      frame.feet[side] = {
        position: vec3(contact.x + x, contact.y + y, contact.z + z),
        pitch: STRETCHED_FOOT,
        swingsFreely: true,
        share: swingUp * (1 - landing),
      };
    }
    const scissors = smoothstep(-0.65, 0, progress);
    const lifted = smoothstep(-1.05, -0.75, progress);
    const freeHip = lerp(KNEE_UP * lifted, LEG_DOWN, scissors);
    frame.joints[`upperLeg${free}`] = slerp(rotationX(freeHip), rotationX(degrees(-40)), landing);
    frame.joints[`lowerLeg${free}`] = rotationX(degrees(lerp(70, 35, scissors)));
    frame.joints[`foot${free}`] = rotationX(degrees(15));

    // The chin goes to the chest, so that the eyes stay on the ball and the head stays off the ground.
    const curl = smoothstep(-0.9, 0, progress);
    frame.joints.spine = rotationX(degrees(12) * curl);
    frame.joints.chest = rotationX(degrees(16) * curl);
    frame.joints.head = rotationX(degrees(30) * curl);
    for (const arm of ['left', 'right'] as const) {
      const lower = degrees(lerp(lerp(60, 5, curl), 40, landing));
      poseArm(frame, arm, { lower, swing: degrees(lerp(40, -35, curl)), bend: degrees(15) });
    }
  }
}
