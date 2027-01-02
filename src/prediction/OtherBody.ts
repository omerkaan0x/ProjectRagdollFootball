import {
  ZERO,
  add,
  clampLength,
  conjugate,
  distance,
  horizontal,
  multiply,
  scale,
  sub,
  vec3,
  type Quat,
  type Transform,
  type Vec3,
} from '../shared/math';
import { LegGuard } from '../simulation/character/dribble/LegGuard';
import type { PhysicsWorld } from '../simulation/physics/PhysicsWorld';
import type { RigidBody } from '../simulation/physics/RigidBody';
import type { Ragdoll } from '../simulation/ragdoll/Ragdoll';
import { PART_NAMES, type SkeletonDefinition } from '../simulation/ragdoll/SkeletonDefinition';

/** Metres. Beyond this the body is placed anew instead of being moved. */
const MAX_DISTANCE = 2;
/** Seconds in which the body makes up for not being where it should be. */
const CATCH_UP_TIME = 0.05;
/** m/s² that the legs of a player can give to the whole body. Whatever is in the way stops it, as on the server. */
const PUSHING_ACCELERATION = 14;
/** m/s² at which a body that nobody is in the way of gets to where it should be. */
const FREE_ACCELERATION = 100;
/** m/s by which a body moves differently from how it was sent off when it has run into somebody. */
const BUMP = 1.5;
/** Seconds after which a collision is over. */
const BUMP_TIME = 0.2;

/** Another player who should be at a certain place after the next step. */
export interface Runner {
  readonly id: string;
  readonly parts: readonly Transform[];
  /** Over the ground. */
  readonly velocity: Vec3;
}

/** The body of another player in the prediction: follows the picture and can be bumped into. */
export class OtherBody {
  private readonly ragdoll: Ragdoll;
  /** The velocity that the body was given before the last step. */
  private sent: Vec3 = ZERO;
  private sinceBump = Infinity;

  constructor(
    world: PhysicsWorld,
    skeleton: SkeletonDefinition,
    runner: Runner,
    ball: RigidBody,
    private readonly dt: number,
  ) {
    this.ragdoll = world.createRagdoll(skeleton, runner.parts[0]!);
    this.ragdoll.setMuscleStrength(0);
    // These legs are a little late, and only the server knows when they meet the ball.
    new LegGuard(this.ragdoll).protect(ball, true);
    this.place(runner);
  }

  /** Moves like a player who runs with `velocity`: with limited strength, so that a collision stops both sides. */
  follow(runner: Runner): void {
    const { dt } = this;
    const { parts, velocity } = runner;
    const pelvis = this.ragdoll.part('pelvis').position();
    const target = parts[0]!.position;
    if (distance(target, pelvis) > MAX_DISTANCE) {
      this.place(runner);
      return;
    }
    const bodies = PART_NAMES.map((name) => this.ragdoll.part(name));
    const momentum = bodies.reduce((sum, body) => add(sum, scale(body.linearVelocity(), body.mass)), ZERO);
    const current = horizontal(scale(momentum, 1 / this.ragdoll.mass));
    const missing = horizontal(sub(target, add(pelvis, scale(velocity, dt))));
    const wanted = add(velocity, scale(missing, 1 / CATCH_UP_TIME));
    this.sinceBump = distance(current, this.sent) > BUMP ? 0 : this.sinceBump + dt;
    const strength = this.sinceBump < BUMP_TIME ? PUSHING_ACCELERATION : FREE_ACCELERATION;
    const next = add(current, clampLength(sub(wanted, current), strength * dt));
    this.sent = next;
    // The pose follows exactly, in relation to where the body is.
    const way = sub(vec3(pelvis.x + next.x * dt, 0, pelvis.z + next.z * dt), horizontal(target));
    bodies.forEach((body, index) => {
      const { position, rotation } = parts[index]!;
      body.setVelocity(scale(sub(add(position, way), body.position()), 1 / dt), spinTo(body.rotation(), rotation, dt));
    });
  }

  dispose(): void {
    this.ragdoll.dispose();
  }

  /** Puts the body to where the next step takes it to its place, because it has been running all the time. */
  private place({ parts, velocity }: Runner): void {
    this.sent = velocity;
    const step = scale(velocity, this.dt);
    PART_NAMES.forEach((name, index) => {
      const { position, rotation } = parts[index]!;
      const body = this.ragdoll.part(name);
      body.teleport({ position: sub(position, step), rotation });
      body.setVelocity(velocity, ZERO);
    });
  }
}

/** The angular velocity that turns `from` into `to` within one tick. */
const spinTo = (from: Quat, to: Quat, dt: number): Vec3 => {
  const { x, y, z, w } = multiply(to, conjugate(from));
  return scale(vec3(x, y, z), ((w < 0 ? -2 : 2) / dt));
};
