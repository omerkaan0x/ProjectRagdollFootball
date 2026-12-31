import type Jolt from 'jolt-physics';
import type { PhysicsTuning } from '../../../config/PhysicsTuning';
import type { PelvisDriveTuning } from '../../../config/RagdollTuning';
import { IDENTITY, ZERO, vec3, type Transform } from '../../../shared/math';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import type { SkeletonDefinition } from '../../ragdoll/SkeletonDefinition';
import type { BallDescription, PhysicsWorld, StaticBodyDescription } from '../PhysicsWorld';
import type { RigidBody } from '../RigidBody';
import { JoltBodyFactory, ObjectLayer } from './JoltBodyFactory';
import { JoltConverter } from './JoltConverter';
import type { JoltModule } from './JoltModule';
import { JoltRagdollFactory } from './JoltRagdollFactory';
import { JoltShapeFactory } from './JoltShapeFactory';
import { JoltSurfaceRules } from './JoltSurfaceRules';

const LAYER_COUNT = 2;
const MAX_BODIES = 1024;
const MAX_CONTACTS = 4096;

export class JoltPhysicsWorld implements PhysicsWorld {
  private readonly convert: JoltConverter;
  private readonly interface: Jolt.JoltInterface;
  private readonly surfaceRules: JoltSurfaceRules;
  private readonly bodies: JoltBodyFactory;
  private readonly ragdolls: JoltRagdollFactory;

  constructor(
    private readonly jolt: JoltModule,
    private readonly tuning: PhysicsTuning,
    driveTuning: PelvisDriveTuning,
  ) {
    this.convert = new JoltConverter(jolt);
    this.interface = this.createInterface();
    const system = this.interface.GetPhysicsSystem();
    system.SetGravity(this.convert.toVec3(vec3(0, -tuning.gravity, 0)));
    const settings = system.GetPhysicsSettings();
    settings.mNumVelocitySteps = tuning.velocityIterations;
    settings.mNumPositionSteps = tuning.positionIterations;
    system.SetPhysicsSettings(settings);

    this.surfaceRules = new JoltSurfaceRules(jolt);
    system.SetContactListener(this.surfaceRules.listener);

    const shapes = new JoltShapeFactory(jolt, this.convert);
    this.bodies = new JoltBodyFactory(
      jolt,
      this.convert,
      shapes,
      system.GetBodyInterface(),
      this.surfaceRules,
    );
    this.ragdolls = new JoltRagdollFactory(jolt, this.convert, system, this.bodies, driveTuning);
  }

  createStaticBody(description: StaticBodyDescription): void {
    this.bodies.createStatic(description);
  }

  createBall({ radius, ...ball }: BallDescription): RigidBody {
    return this.bodies.createDynamic({
      ...ball,
      rotation: IDENTITY,
      placedShape: { shape: { kind: 'sphere', radius }, offset: ZERO, rotation: IDENTITY },
      continuousCollision: true,
    });
  }

  createRagdoll(skeleton: SkeletonDefinition, spawn: Transform): Ragdoll {
    return this.ragdolls.create(skeleton, spawn);
  }

  step(dt: number): void {
    this.interface.Step(dt, this.tuning.collisionSteps);
  }

  dispose(): void {
    this.convert.dispose();
    this.jolt.destroy(this.interface);
    this.surfaceRules.dispose();
  }

  private createInterface(): Jolt.JoltInterface {
    const { jolt } = this;
    const pairs = new jolt.ObjectLayerPairFilterTable(LAYER_COUNT);
    pairs.EnableCollision(ObjectLayer.Static, ObjectLayer.Moving);
    pairs.EnableCollision(ObjectLayer.Moving, ObjectLayer.Moving);
    const broadPhase = new jolt.BroadPhaseLayerInterfaceTable(LAYER_COUNT, LAYER_COUNT);
    for (const layer of [ObjectLayer.Static, ObjectLayer.Moving]) {
      const broadPhaseLayer = new jolt.BroadPhaseLayer(layer);
      broadPhase.MapObjectToBroadPhaseLayer(layer, broadPhaseLayer);
      jolt.destroy(broadPhaseLayer);
    }
    const settings = new jolt.JoltSettings();
    settings.mMaxBodies = MAX_BODIES;
    settings.mMaxBodyPairs = MAX_CONTACTS;
    settings.mMaxContactConstraints = MAX_CONTACTS;
    settings.mObjectLayerPairFilter = pairs;
    settings.mBroadPhaseLayerInterface = broadPhase;
    settings.mObjectVsBroadPhaseLayerFilter = new jolt.ObjectVsBroadPhaseLayerFilterTable(
      broadPhase,
      LAYER_COUNT,
      pairs,
      LAYER_COUNT,
    );
    const created = new jolt.JoltInterface(settings);
    jolt.destroy(settings);
    return created;
  }
}
