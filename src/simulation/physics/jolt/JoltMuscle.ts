import type Jolt from 'jolt-physics';
import { ZERO, clampLength, conjugate, multiply, rotate, scale, vec3, type Quat, type Vec3 } from '../../../shared/math';
import type { MuscleDefinition } from '../../ragdoll/SkeletonDefinition';
import type { JoltConverter } from './JoltConverter';
import type { JoltModule } from './JoltModule';

/** Keeps a limp limb from swinging like a frictionless pendulum. */
const LIMP_DAMPING_SHARE = 0.12;
/** Radians per second. Stops sudden pose changes from whipping the limbs. */
const MAX_TARGET_SPEED = 30;

/** One actuated joint: a cone-limited constraint with a spring motor towards a target rotation. */
export class JoltMuscle {
  private readonly constraintToChild: Quat;
  private previousTarget: Quat | null = null;

  constructor(
    private readonly jolt: JoltModule,
    private readonly convert: JoltConverter,
    private readonly constraint: Jolt.SwingTwistConstraint,
    private readonly definition: MuscleDefinition,
  ) {
    this.constraintToChild = convert.fromQuat(constraint.GetConstraintToBody2());
    constraint.SetSwingMotorState(jolt.EMotorState_PositionAndVelocity);
    constraint.SetTwistMotorState(jolt.EMotorState_PositionAndVelocity);
    this.setStrength(1);
  }

  /** Also feeds the speed of the target to the motor; following position alone would trail behind. */
  setTarget(localRotation: Quat, dt: number): void {
    const velocity = this.previousTarget ? angularVelocity(this.previousTarget, localRotation, dt) : ZERO;
    this.previousTarget = localRotation;
    this.constraint.SetTargetOrientationBS(this.convert.toQuat(localRotation));
    this.constraint.SetTargetAngularVelocityCS(
      this.convert.toVec3(rotate(conjugate(this.constraintToChild), clampLength(velocity, MAX_TARGET_SPEED))),
    );
  }

  setStrength(strength: number): void {
    const { stiffness, damping, maxTorque } = this.definition;
    for (const motor of [this.constraint.GetSwingMotorSettings(), this.constraint.GetTwistMotorSettings()]) {
      const spring = motor.mSpringSettings;
      spring.mMode = this.jolt.ESpringMode_StiffnessAndDamping;
      spring.mStiffness = Math.max(stiffness * strength, 0.01);
      spring.mDamping = damping * Math.max(strength, LIMP_DAMPING_SHARE);
      motor.mMinTorqueLimit = -maxTorque;
      motor.mMaxTorqueLimit = maxTorque;
    }
  }
}

/** Angular velocity that turns `from` into `to`, in the space of the rotating body. */
const angularVelocity = (from: Quat, to: Quat, dt: number): Vec3 => {
  const delta = multiply(conjugate(from), to);
  const sign = delta.w < 0 ? -1 : 1;
  return scale(vec3(delta.x, delta.y, delta.z), (2 * sign) / dt);
};
