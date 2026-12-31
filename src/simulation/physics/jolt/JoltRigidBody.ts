import type Jolt from 'jolt-physics';
import { ZERO, add, type Quat, type Transform, type Vec3 } from '../../../shared/math';
import type { RigidBody } from '../RigidBody';
import type { JoltConverter } from './JoltConverter';
import type { JoltModule } from './JoltModule';
import type { JoltSurfaceRules } from './JoltSurfaceRules';

export class JoltRigidBody implements RigidBody {
  constructor(
    readonly body: Jolt.Body,
    readonly mass: number,
    private readonly jolt: JoltModule,
    private readonly bodies: Jolt.BodyInterface,
    private readonly convert: JoltConverter,
    private readonly surfaceRules: JoltSurfaceRules,
  ) {}

  get id(): number {
    return this.body.GetID().GetIndexAndSequenceNumber();
  }

  position(): Vec3 {
    return this.convert.fromVec3(this.body.GetPosition());
  }

  rotation(): Quat {
    return this.convert.fromQuat(this.body.GetRotation());
  }

  linearVelocity(): Vec3 {
    return this.convert.fromVec3(this.body.GetLinearVelocity());
  }

  angularVelocity(): Vec3 {
    return this.convert.fromVec3(this.body.GetAngularVelocity());
  }

  setVelocity(linear: Vec3, angular: Vec3): void {
    this.body.SetLinearVelocity(this.convert.toVec3(linear));
    this.body.SetAngularVelocity(this.convert.toVec3(angular));
  }

  addForce(force: Vec3): void {
    this.body.AddForce(this.convert.toVec3(force));
  }

  addImpulse(impulse: Vec3): void {
    this.body.AddImpulse(this.convert.toVec3(impulse));
  }

  setFriction(friction: number): void {
    this.body.SetFriction(friction);
  }

  resist(other: RigidBody, isResisting: boolean): void {
    if (!(other instanceof JoltRigidBody)) throw new Error('Bodies belong to different physics engines');
    this.surfaceRules.setResistance(this.id, other.id, isResisting);
  }

  shift(offset: Vec3): void {
    this.bodies.SetPosition(
      this.body.GetID(),
      this.convert.toRVec3(add(this.position(), offset)),
      this.jolt.EActivation_DontActivate,
    );
  }

  teleport({ position, rotation }: Transform): void {
    this.bodies.SetPositionAndRotation(
      this.body.GetID(),
      this.convert.toRVec3(position),
      this.convert.toQuat(rotation),
      this.jolt.EActivation_Activate,
    );
    this.setVelocity(ZERO, ZERO);
  }
}
