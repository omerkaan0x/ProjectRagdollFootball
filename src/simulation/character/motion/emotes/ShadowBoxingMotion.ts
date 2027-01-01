import {
  TAU,
  add,
  compose,
  conjugate,
  degrees,
  lerp,
  lerpVec,
  multiply,
  rotate,
  rotationX,
  rotationY,
  slerp,
  sub,
  vec3,
  type Quat,
} from '../../../../shared/math';
import { SIDES, type LegMeasurements, type Side } from '../../../ragdoll/SkeletonDefinition';
import type { ShadowBoxing } from '../../emotes/moves/ShadowBoxing';
import type { BoxingPose } from '../../emotes/moves/boxingCombo';
import { signOf } from '../../strike/boot';
import { reachWithArm } from '../armReach';
import type { MotionFrame } from '../MotionFrame';
import type { EmoteMotion } from './EmoteMotion';

/** Metres from the ground to the hips of somebody who stands wide with bent knees. */
const HEIGHT = 0.83;
/** Where the feet stand, seen from the hips: the left one is in front. */
const FEET = { left: vec3(0.1, 0, 0.23), right: vec3(-0.14, 0, -0.25) };
/** Metres that each foot is lifted on its way there. */
const STEP = 0.07;
/** The body never stands still: metres and seconds of the small bounce between the punches. */
const BOUNCE = 0.022;
const BOUNCE_TIME = 0.34;
/** Metres from the middle between the shoulders to each of them. */
const SHOULDER = 0.188;
/** The chin stays down. */
const CHIN_DOWN = degrees(6);

/** Bounces in the guard, throws punches out of the shoulders and ducks under the ones that nobody throws back. */
export class ShadowBoxingMotion implements EmoteMotion {
  constructor(
    private readonly boxing: ShadowBoxing,
    private readonly leg: LegMeasurements,
  ) {}

  apply(frame: MotionFrame, time: number): void {
    const start = this.boxing.readiness(time);
    const pose = this.boxing.pose(time);
    const bounce = BOUNCE * (0.5 - 0.5 * Math.cos((TAU * time) / BOUNCE_TIME));
    frame.pelvisHeight = lerp(frame.pelvisHeight, HEIGHT - pose.dip - bounce, start);

    // The hips keep facing the opponent. The two joints above them turn the shoulders, and bow together with the hips.
    const lean = degrees(pose.bow * 0.4);
    const bend = multiply(rotationY(degrees(pose.shoulders) / 2), rotationX(degrees(pose.bow * 0.3)));
    frame.leanForward = lerp(frame.leanForward, lean, start);
    frame.joints.spine = slerp(frame.joints.spine, bend, start);
    frame.joints.chest = slerp(frame.joints.chest, bend, start);
    const chest = compose(rotationX(lean), bend, bend);
    // Whatever the shoulders do, the eyes stay on the opponent.
    frame.joints.head = slerp(frame.joints.head, multiply(conjugate(chest), rotationX(CHIN_DOWN)), start);

    for (const side of SIDES) {
      this.poseFoot(frame, side, pose, start);
      this.poseArm(frame, side, pose, chest, start);
    }
  }

  private poseFoot(frame: MotionFrame, side: Side, { heel }: BoxingPose, start: number): void {
    const spot = add(FEET[side], vec3(0, this.leg.ankleHeight, 0));
    const pitch = side === 'right' ? degrees(heel) : 0;
    const raised = vec3(0, Math.sin(pitch) * 0.1, 0);
    const from = frame.feet[side] ?? { position: spot, pitch: 0 };
    const step = vec3(0, STEP * Math.sin(Math.PI * start), 0);
    frame.feet[side] = { position: add(lerpVec(from.position, add(spot, raised), start), step), pitch: lerp(from.pitch, pitch, start) };
  }

  private poseArm(frame: MotionFrame, side: Side, pose: BoxingPose, chest: Quat, start: number): void {
    const suffix = side === 'left' ? 'L' : 'R';
    const [upperArm, lowerArm] = [`upperArm${suffix}`, `lowerArm${suffix}`] as const;
    const before = { upper: frame.joints[upperArm], lower: frame.joints[lowerArm] };
    const toChest = conjugate(chest);
    const sign = signOf(side);
    const fist = rotate(toChest, vec3(pose[`${side}X`], pose[`${side}Y`], pose[`${side}Z`]));
    const flare = pose[`${side}Flare`];
    const elbow = rotate(toChest, vec3(sign * flare, flare * 0.9 - 1, -0.1));
    reachWithArm(frame, side, sub(fist, vec3(sign * SHOULDER, 0, 0)), elbow);
    frame.joints[upperArm] = slerp(before.upper, frame.joints[upperArm], start);
    frame.joints[lowerArm] = slerp(before.lower, frame.joints[lowerArm], start);
  }
}
