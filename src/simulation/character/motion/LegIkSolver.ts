import {
  UNIT_X,
  UNIT_Z,
  add,
  axisAngle,
  clamp,
  conjugate,
  cross,
  fromBasis,
  fromUnitVectors,
  length,
  multiply,
  normalize,
  rotate,
  rotationX,
  rotationY,
  scale,
  sub,
  vec3,
  type Quat,
  type Transform,
  type Vec3,
} from '../../../shared/math';
import type { LegMeasurements, Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget } from './MotionFrame';

export interface LegRotations {
  readonly hip: Quat;
  readonly knee: Quat;
  readonly ankle: Quat;
}

const MAX_EXTENSION = 0.998;

/** Finds the hip, knee and ankle rotations that put the ankle on a target. */
export class LegIkSolver {
  constructor(private readonly leg: LegMeasurements) {}

  /** Uses the real pelvis transform, so the feet stay on target while the body sways. */
  solve(side: Side, target: FootTarget, pelvis: Transform, heading: number): LegRotations {
    const { upperLength, lowerLength, hipOffset } = this.leg;
    const headingRotation = rotationY(heading);
    const mirroredHip = side === 'left' ? hipOffset : vec3(-hipOffset.x, hipOffset.y, hipOffset.z);
    const hip = add(pelvis.position, rotate(pelvis.rotation, mirroredHip));
    const ground = vec3(pelvis.position.x, 0, pelvis.position.z);
    const ankle = add(ground, rotate(headingRotation, target.position));

    const toAnkle = sub(ankle, hip);
    const reach = clamp(
      length(toAnkle),
      Math.abs(upperLength - lowerLength) + 0.12,
      (upperLength + lowerLength) * MAX_EXTENSION,
    );
    const direction = normalize(toAnkle, vec3(0, -1, 0));
    const kneeAxis = target.swingsFreely
      ? freeKneeAxis(direction, pelvis.rotation)
      : normalize(cross(rotate(headingRotation, UNIT_Z), direction), rotate(headingRotation, UNIT_X));

    const hipAngle = Math.acos(
      clamp((upperLength ** 2 + reach ** 2 - lowerLength ** 2) / (2 * upperLength * reach), -1, 1),
    );
    const kneeAngle =
      Math.PI -
      Math.acos(clamp((upperLength ** 2 + lowerLength ** 2 - reach ** 2) / (2 * upperLength * lowerLength), -1, 1));

    const thighDirection = rotate(axisAngle(kneeAxis, -hipAngle), direction);
    const thigh = this.alignLimb(thighDirection, kneeAxis);
    const shin = multiply(thigh, rotationX(kneeAngle));
    const foot = multiply(target.swingsFreely ? shin : headingRotation, rotationX(target.pitch));

    return {
      hip: multiply(conjugate(pelvis.rotation), thigh),
      knee: rotationX(kneeAngle),
      ankle: multiply(conjugate(shin), foot),
    };
  }

  /** Limbs point along local -Y in the T-pose and bend around local X. */
  private alignLimb(direction: Vec3, kneeAxis: Vec3): Quat {
    const up = scale(direction, -1);
    return fromBasis(kneeAxis, up, cross(kneeAxis, up));
  }
}

/** The hip swings the hanging leg to the side it is needed on without twisting it, and the knee turns along. */
const freeKneeAxis = (direction: Vec3, pelvis: Quat): Vec3 =>
  rotate(multiply(fromUnitVectors(rotate(pelvis, vec3(0, -1, 0)), direction), pelvis), UNIT_X);
