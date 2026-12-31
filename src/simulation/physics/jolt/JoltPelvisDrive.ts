import type Jolt from 'jolt-physics';
import { vec3 } from '../../../shared/math';
import type { PelvisDriveTuning } from '../../../config/RagdollTuning';
import type { PelvisDriveCommand } from '../../ragdoll/Ragdoll';
import type { JoltConverter } from './JoltConverter';
import type { JoltModule } from './JoltModule';

/**
 * Ties the pelvis to the world with force-limited motors. Running this inside the constraint solver keeps
 * it stable at stiffness values that would explode as plain forces.
 */
export class JoltPelvisDrive {
  private readonly constraint: Jolt.SixDOFConstraint;
  private readonly horizontalAxes: readonly number[];
  private readonly verticalAxis: number;
  private readonly rotationAxes: readonly number[];

  constructor(
    private readonly jolt: JoltModule,
    private readonly convert: JoltConverter,
    private readonly tuning: PelvisDriveTuning,
    private readonly system: Jolt.PhysicsSystem,
    pelvis: Jolt.Body,
  ) {
    this.horizontalAxes = [
      jolt.SixDOFConstraintSettings_EAxis_TranslationX,
      jolt.SixDOFConstraintSettings_EAxis_TranslationZ,
    ];
    this.verticalAxis = jolt.SixDOFConstraintSettings_EAxis_TranslationY;
    this.rotationAxes = [
      jolt.SixDOFConstraintSettings_EAxis_RotationX,
      jolt.SixDOFConstraintSettings_EAxis_RotationY,
      jolt.SixDOFConstraintSettings_EAxis_RotationZ,
    ];

    const settings = new jolt.SixDOFConstraintSettings();
    settings.mSpace = jolt.EConstraintSpace_LocalToBodyCOM;
    this.allAxes().forEach((axis) => settings.MakeFreeAxis(axis));
    const world = jolt.JoltInterface.prototype.sGetFixedToWorldBody();
    this.constraint = jolt.castObject(settings.Create(world, pelvis), jolt.SixDOFConstraint);
    jolt.destroy(settings);
    system.AddConstraint(this.constraint);
  }

  apply(command: PelvisDriveCommand | null): void {
    if (!command) {
      this.setMotorState(this.allAxes(), this.jolt.EMotorState_Off);
      return;
    }
    const { tuning, convert, constraint } = this;
    const { velocity, height, supportStrength, uprightStrength } = command;

    this.setMotorState(this.horizontalAxes, this.jolt.EMotorState_Velocity);
    this.setMotorState([this.verticalAxis, ...this.rotationAxes], this.jolt.EMotorState_Position);

    this.horizontalAxes.forEach((axis) => this.limitForce(axis, tuning.moveForce * supportStrength));
    this.limitForce(this.verticalAxis, tuning.heightForce * supportStrength);
    this.setSpring(this.verticalAxis, tuning.heightStiffness, tuning.heightDamping);
    this.rotationAxes.forEach((axis) => {
      this.limitTorque(axis, tuning.uprightTorque * uprightStrength);
      this.setSpring(axis, tuning.uprightStiffness, tuning.uprightDamping);
    });

    constraint.SetTargetVelocityCS(convert.toVec3(vec3(velocity.x, 0, velocity.z)));
    constraint.SetTargetPositionCS(convert.toVec3(vec3(0, height, 0)));
    constraint.SetTargetOrientationBS(convert.toQuat(command.orientation));
  }

  dispose(): void {
    this.system.RemoveConstraint(this.constraint);
  }

  private allAxes(): readonly number[] {
    return [...this.horizontalAxes, this.verticalAxis, ...this.rotationAxes];
  }

  private setMotorState(axes: readonly number[], state: number): void {
    axes.forEach((axis) => this.constraint.SetMotorState(axis, state));
  }

  private limitForce(axis: number, limit: number): void {
    const motor = this.constraint.GetMotorSettings(axis);
    motor.mMinForceLimit = -limit;
    motor.mMaxForceLimit = limit;
  }

  private limitTorque(axis: number, limit: number): void {
    const motor = this.constraint.GetMotorSettings(axis);
    motor.mMinTorqueLimit = -limit;
    motor.mMaxTorqueLimit = limit;
  }

  private setSpring(axis: number, stiffness: number, damping: number): void {
    const spring = this.constraint.GetMotorSettings(axis).mSpringSettings;
    spring.mMode = this.jolt.ESpringMode_StiffnessAndDamping;
    spring.mStiffness = stiffness;
    spring.mDamping = damping;
  }
}
