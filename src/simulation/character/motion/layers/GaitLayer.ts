import type { LocomotionTuning } from '../../../../config/LocomotionTuning';
import {
  TAU,
  add,
  clamp,
  degrees,
  horizontal,
  length,
  lerp,
  normalize,
  rotationY,
  scale,
  smoothstep,
  vec3,
  type Vec3,
} from '../../../../shared/math';
import { SIDES, type LegMeasurements, type Side } from '../../../ragdoll/SkeletonDefinition';
import { poseArm } from '../armPose';
import { blendFoot } from '../blendFoot';
import { cadence, phaseOf, stanceShare } from '../GaitClock';
import type { FootTarget, MotionFrame } from '../MotionFrame';
import type { MotionContext, MotionLayer } from '../MotionLayer';

/** Distance from the ankle to the ball of the foot, which stays on the ground while the heel lifts. */
const HEEL_LEVER = 0.13;

/**
 * Procedural walking and running. While a foot is on the ground it travels backwards exactly as fast as
 * the body moves forward, so it stays put in the world. It works in any direction and at any speed.
 */
export class GaitLayer implements MotionLayer {
  constructor(
    private readonly tuning: LocomotionTuning,
    private readonly leg: LegMeasurements,
  ) {}

  apply(frame: MotionFrame, context: MotionContext): void {
    const velocity = horizontal(context.velocity);
    const speed = length(velocity);
    const weight = smoothstep(0.15, 0.7, speed);
    if (weight === 0) return;

    const effort = clamp(speed / this.tuning.sprintSpeed, 0, 1.2);
    const direction = normalize(velocity);
    for (const side of SIDES) {
      const step = this.footTarget(side, phaseOf(side, context.gaitPhase), direction, speed, effort, context.quickness);
      blendFoot(frame, side, step, weight);
    }
    this.swingUpperBody(frame, context, direction, effort, weight);

    const bob = Math.cos(context.gaitPhase * TAU * 2) * 0.018 * effort;
    frame.pelvisHeight += (bob - 0.02 * effort) * weight;
  }

  private footTarget(
    side: Side,
    phase: number,
    direction: Vec3,
    speed: number,
    effort: number,
    quickness: number,
  ): FootTarget {
    const { tuning, leg } = this;
    const duty = stanceShare(tuning, speed);
    const stanceLength = (speed * duty) / (cadence(tuning, speed) * quickness);
    const forwardShare = Math.max(direction.z, 0);

    let along: number;
    let lift = 0;
    let pitch: number;
    if (phase < duty) {
      const t = phase / duty;
      along = stanceLength * (0.5 - t);
      pitch = smoothstep(0.55, 1, t) * degrees(35) * effort * forwardShare;
      lift = Math.sin(pitch) * HEEL_LEVER;
    } else {
      const t = (phase - duty) / (1 - duty);
      along = stanceLength * (smoothstep(0, 1, t) - 0.5);
      lift = Math.sin(Math.PI * t) * (tuning.footLift + tuning.footLiftPerSpeed * speed);
      pitch = lerp(degrees(45), degrees(-12), smoothstep(0, 0.75, t)) * effort * forwardShare;
      lift += Math.max(0, Math.sin(pitch)) * HEEL_LEVER * (1 - t);
    }

    const sideSign = side === 'left' ? 1 : -1;
    const base = vec3(sideSign * lerp(leg.hipOffset.x, 0.07, clamp(effort, 0, 1)), leg.ankleHeight + lift, 0);
    return { position: add(base, scale(direction, along)), pitch };
  }

  private swingUpperBody(
    frame: MotionFrame,
    { gaitPhase, velocity, acceleration }: MotionContext,
    direction: Vec3,
    effort: number,
    weight: number,
  ): void {
    // The left foot is in front at phase 0, so the right arm must be in front as well.
    const swing = Math.cos(gaitPhase * TAU) * direction.z * weight;
    const amplitude = degrees(lerp(20, 58, clamp(effort, 0, 1)));
    const bend = degrees(lerp(18, 88, clamp(effort, 0, 1)));
    poseArm(frame, 'left', { lower: degrees(74), swing: -swing * amplitude, bend });
    poseArm(frame, 'right', { lower: degrees(74), swing: swing * amplitude, bend });

    const twist = swing * degrees(9) * effort;
    frame.joints.spine = rotationY(twist * 0.5);
    frame.joints.chest = rotationY(twist);
    frame.joints.head = rotationY(-twist * 1.2);

    const { leanPerSpeed, leanPerAcceleration } = this.tuning;
    frame.leanForward += velocity.z * leanPerSpeed + acceleration.z * leanPerAcceleration;
    frame.leanSideways += velocity.x * leanPerSpeed + acceleration.x * leanPerAcceleration;
  }
}
