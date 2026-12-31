import type Jolt from 'jolt-physics';
import type { Transform } from '../../../shared/math';
import type { StaticBodyDescription, SurfaceMaterial } from '../PhysicsWorld';
import type { PlacedShape } from '../Shape';
import type { JoltConverter } from './JoltConverter';
import type { JoltModule } from './JoltModule';
import { JoltRigidBody } from './JoltRigidBody';
import type { JoltShapeFactory } from './JoltShapeFactory';
import type { JoltSurfaceRules } from './JoltSurfaceRules';

export const ObjectLayer = { Static: 0, Moving: 1 } as const;

export interface DynamicBodyDescription extends Transform, SurfaceMaterial {
  readonly placedShape: PlacedShape;
  readonly mass: number;
  readonly linearDamping: number;
  readonly angularDamping: number;
  /** Sweeps the body along its path so that it cannot pass through thin walls. */
  readonly continuousCollision: boolean;
  readonly collisionGroup?: {
    readonly filter: Jolt.GroupFilter;
    readonly groupId: number;
    readonly subGroupId: number;
  };
}

export class JoltBodyFactory {
  constructor(
    private readonly jolt: JoltModule,
    private readonly convert: JoltConverter,
    private readonly shapes: JoltShapeFactory,
    private readonly bodies: Jolt.BodyInterface,
    private readonly surfaceRules: JoltSurfaceRules,
  ) {}

  createStatic(description: StaticBodyDescription): void {
    const shape = this.shapes.create(description.shape);
    const settings = this.settings(shape, description, this.jolt.EMotionType_Static, ObjectLayer.Static);
    const body = this.bodies.CreateBody(settings);
    this.bodies.AddBody(body.GetID(), this.jolt.EActivation_DontActivate);
    this.jolt.destroy(settings);
    shape.Release();
  }

  createDynamic(description: DynamicBodyDescription): JoltRigidBody {
    const { jolt, bodies } = this;
    const shape = this.shapes.createPlaced(description.placedShape);
    const settings = this.settings(shape, description, jolt.EMotionType_Dynamic, ObjectLayer.Moving);
    settings.mOverrideMassProperties = jolt.EOverrideMassProperties_CalculateInertia;
    settings.mMassPropertiesOverride.mMass = description.mass;
    settings.mLinearDamping = description.linearDamping;
    settings.mAngularDamping = description.angularDamping;
    settings.mAllowSleeping = false;
    settings.mMotionQuality = description.continuousCollision
      ? jolt.EMotionQuality_LinearCast
      : jolt.EMotionQuality_Discrete;
    if (description.collisionGroup) {
      const { filter, groupId, subGroupId } = description.collisionGroup;
      settings.mCollisionGroup.SetGroupFilter(filter);
      settings.mCollisionGroup.SetGroupID(groupId);
      settings.mCollisionGroup.SetSubGroupID(subGroupId);
    }
    const body = bodies.CreateBody(settings);
    bodies.AddBody(body.GetID(), jolt.EActivation_Activate);
    jolt.destroy(settings);
    shape.Release();
    return new JoltRigidBody(body, description.mass, jolt, bodies, this.convert, this.surfaceRules);
  }

  destroy(rigidBody: JoltRigidBody): void {
    this.surfaceRules.forget(rigidBody.id);
    const id = rigidBody.body.GetID();
    this.bodies.RemoveBody(id);
    this.bodies.DestroyBody(id);
  }

  private settings(
    shape: Jolt.Shape,
    { position, rotation, friction, restitution }: Transform & SurfaceMaterial,
    motionType: number,
    layer: number,
  ): Jolt.BodyCreationSettings {
    const settings = new this.jolt.BodyCreationSettings(
      shape,
      this.convert.toRVec3(position),
      this.convert.toQuat(rotation),
      motionType,
      layer,
    );
    settings.mFriction = friction;
    settings.mRestitution = restitution;
    return settings;
  }
}
