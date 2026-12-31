import type Jolt from 'jolt-physics';
import type { PelvisDriveTuning } from '../../../config/RagdollTuning';
import { add, multiply, rotate, type Transform, type Vec3 } from '../../../shared/math';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import {
  JOINT_NAMES,
  PART_NAMES,
  type JointDefinition,
  type JointName,
  type PartName,
  type SkeletonDefinition,
} from '../../ragdoll/SkeletonDefinition';
import type { JoltBodyFactory } from './JoltBodyFactory';
import type { JoltConverter } from './JoltConverter';
import type { JoltModule } from './JoltModule';
import { JoltMuscle } from './JoltMuscle';
import { JoltPelvisDrive } from './JoltPelvisDrive';
import { JoltRagdoll } from './JoltRagdoll';
import type { JoltRigidBody } from './JoltRigidBody';

export class JoltRagdollFactory {
  private nextGroupId = 0;

  constructor(
    private readonly jolt: JoltModule,
    private readonly convert: JoltConverter,
    private readonly system: Jolt.PhysicsSystem,
    private readonly bodies: JoltBodyFactory,
    private readonly driveTuning: PelvisDriveTuning,
  ) {}

  create(skeleton: SkeletonDefinition, spawn: Transform): Ragdoll {
    const parts = this.createParts(skeleton, spawn);
    const muscles = {} as Record<JointName, JoltMuscle>;
    const joints: Jolt.Constraint[] = [];
    for (const name of JOINT_NAMES) {
      const { joint, origin } = skeleton.parts[name];
      if (!joint) throw new Error(`Part "${name}" needs a joint`);
      const anchor = add(spawn.position, rotate(spawn.rotation, origin));
      const constraint = this.createJoint(joint, anchor, spawn, parts[joint.parent], parts[name]);
      joints.push(constraint);
      muscles[name] = new JoltMuscle(this.jolt, this.convert, constraint, joint.muscle);
    }
    const drive = new JoltPelvisDrive(this.jolt, this.convert, this.driveTuning, this.system, parts.pelvis.body);
    return new JoltRagdoll(parts, muscles, drive, () => {
      // Constraints refer to the bodies, so they have to go first.
      drive.dispose();
      joints.forEach((joint) => this.system.RemoveConstraint(joint));
      PART_NAMES.forEach((name) => this.bodies.destroy(parts[name]));
    });
  }

  private createParts(skeleton: SkeletonDefinition, spawn: Transform): Record<PartName, JoltRigidBody> {
    const groupId = this.nextGroupId++;
    const filter = this.createSelfCollisionFilter(skeleton);
    const parts = {} as Record<PartName, JoltRigidBody>;
    PART_NAMES.forEach((name, index) => {
      const { origin, collider, mass, friction } = skeleton.parts[name];
      parts[name] = this.bodies.createDynamic({
        placedShape: collider,
        position: add(spawn.position, rotate(spawn.rotation, origin)),
        rotation: spawn.rotation,
        mass,
        friction,
        restitution: 0,
        linearDamping: 0.05,
        angularDamping: 0.3,
        continuousCollision: false,
        collisionGroup: { filter, groupId, subGroupId: index },
      });
    });
    return parts;
  }

  private createSelfCollisionFilter({ selfCollisions }: SkeletonDefinition): Jolt.GroupFilterTable {
    const filter = new this.jolt.GroupFilterTable(PART_NAMES.length);
    for (let a = 0; a < PART_NAMES.length; a++) {
      for (let b = a + 1; b < PART_NAMES.length; b++) filter.DisableCollision(a, b);
    }
    for (const [a, b] of selfCollisions) filter.EnableCollision(PART_NAMES.indexOf(a), PART_NAMES.indexOf(b));
    return filter;
  }

  private createJoint(
    joint: JointDefinition,
    anchor: Vec3,
    spawn: Transform,
    parent: JoltRigidBody,
    child: JoltRigidBody,
  ): Jolt.SwingTwistConstraint {
    const { jolt, convert } = this;
    const parentFrame = multiply(spawn.rotation, joint.limitCentre);
    const settings = new jolt.SwingTwistConstraintSettings();
    settings.mSpace = jolt.EConstraintSpace_WorldSpace;
    settings.mPosition1 = convert.toRVec3(anchor);
    settings.mPosition2 = convert.toRVec3(anchor);
    settings.mTwistAxis1 = convert.toVec3(rotate(parentFrame, joint.twistAxis));
    settings.mPlaneAxis1 = convert.toVec3(rotate(parentFrame, joint.planeAxis));
    settings.mTwistAxis2 = convert.toVec3(rotate(spawn.rotation, joint.twistAxis));
    settings.mPlaneAxis2 = convert.toVec3(rotate(spawn.rotation, joint.planeAxis));
    settings.mTwistMinAngle = joint.twistMin;
    settings.mTwistMaxAngle = joint.twistMax;
    settings.mPlaneHalfConeAngle = joint.planeSwing;
    settings.mNormalHalfConeAngle = joint.normalSwing;
    const constraint = jolt.castObject(settings.Create(parent.body, child.body), jolt.SwingTwistConstraint);
    jolt.destroy(settings);
    this.system.AddConstraint(constraint);
    return constraint;
  }
}
