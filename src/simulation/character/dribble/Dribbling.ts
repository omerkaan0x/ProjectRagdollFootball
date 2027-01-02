import { horizontal, length, sub, vec3, type Vec3 } from '../../../shared/math';
import type { RigidBody } from '../../physics/RigidBody';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import { SIDES, footOf, type Side } from '../../ragdoll/SkeletonDefinition';
import type { BodySensors } from '../BodySensors';
import type { Heading } from '../Heading';
import type { GaitClock } from '../motion/GaitClock';
import type { BallFollower } from './BallFollower';
import type { BallPlan, BallSituation } from './BallPlan';
import type { BallToucher } from './BallToucher';
import type { DribbleController } from './DribbleController';
import type { TouchPose } from './TouchPose';

export interface DribblingParts {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly heading: Heading;
  readonly gait: GaitClock;
  readonly plan: BallPlan;
  readonly follower: BallFollower;
  readonly controller: DribbleController;
  readonly toucher: BallToucher;
  /** Seconds without a touch after a shot. */
  readonly shotPause: number;
}

/** Below this speed (m/s) both feet are free to go for the ball. */
const STANDING_SPEED = 0.5;
/** Seconds off the ground after which the player is jumping rather than running. */
const FLIGHT_TIME = 0.15;

/** Keeps the ball at the feet with one small touch after another. */
export class Dribbling {
  private contacts = 0;
  private isPreparingShot = false;

  constructor(private readonly parts: DribblingParts) {}

  get contactCount(): number {
    return this.contacts;
  }

  get isActive(): boolean {
    return this.parts.controller.isActive;
  }

  /** The foot that is on its way to the ball or back. */
  get swingingSide(): Side | null {
    return this.parts.controller.swingingSide;
  }

  /** The velocity needed to stay with the ball, or `null` when any will do. */
  course(ball: RigidBody): Vec3 | null {
    return this.isActive ? this.parts.follower.course(this.assess(ball)) : null;
  }

  facing(ball: RigidBody): number | null {
    return this.isActive ? this.parts.follower.facing(this.assess(ball)) : null;
  }

  /** Whether the ball will need another touch, so that the player has to look after it. */
  needsBall(ball: RigidBody): boolean {
    return this.isActive && this.parts.plan.nextTouchIn(this.assess(ball)) !== Infinity;
  }

  /** From now on the ball is kept closer, so that it is in reach when a shot is released. */
  prepareShot(isPreparing: boolean): void {
    this.isPreparingShot = isPreparing;
  }

  /** `drawnBack` is the leg that is busy with a strike. */
  update(ball: RigidBody, drawnBack: Side | null, dt: number): TouchPose | null {
    const { plan, follower, controller, toucher, heading, ragdoll } = this.parts;
    const situation = this.assess(ball);
    plan.advance(dt);
    follower.advance(situation, dt);
    const dueIn = plan.nextTouchIn(situation);
    const wanted = plan.touchVelocity(situation);
    const pose = controller.update(
      {
        dueIn,
        ballAfter: (seconds) => heading.toLocal(sub(plan.ballAfter(situation, seconds), this.travel(seconds))),
        push: heading.toLocal(sub(wanted, horizontal(situation.velocity))),
        freeTime: { left: this.freeTime('left', drawnBack), right: this.freeTime('right', drawnBack) },
      },
      dt,
    );
    const isTouching = SIDES.some((side) => toucher.isTouching(ragdoll.part(footOf(side)), ball));
    if (controller.canTouch && dueIn !== Infinity && isTouching) {
      toucher.touch(ball, wanted);
      this.takeOver(ball);
      this.contacts++;
    }
    return pose;
  }

  /** The ball has just been played in a way that the dribble can go on from. */
  takeOver(ball: RigidBody): void {
    const { plan, follower, controller } = this.parts;
    plan.registerTouch(this.assess(ball));
    follower.registerTouch();
    controller.registerTouch();
  }

  /** The ball has been sent away and must not be caught again at once. */
  release(): void {
    this.parts.controller.pause(this.parts.shotPause);
  }

  cancel(): void {
    this.parts.controller.cancel();
  }

  /** The ball has never been touched after all, so there is no need to stay with it. */
  forgetTouch(): void {
    this.parts.follower.forget();
  }

  private assess(ball: RigidBody): BallSituation {
    const { sensors, heading } = this.parts;
    const { x, z } = sensors.pelvis.position;
    return {
      position: sub(ball.position(), vec3(x, 0, z)),
      velocity: ball.linearVelocity(),
      heading: heading.yaw,
      isPreparingShot: this.isPreparingShot,
    };
  }

  private travel(seconds: number): Vec3 {
    const { x, z } = this.parts.sensors.velocity;
    return vec3(x * seconds, 0, z * seconds);
  }

  private freeTime(side: Side, drawnBack: Side | null): number {
    const { sensors, gait } = this.parts;
    if (side === drawnBack || sensors.airTime > FLIGHT_TIME) return 0;
    const speed = length(horizontal(sensors.velocity));
    return speed < STANDING_SPEED ? Infinity : gait.swingTimeLeft(side, speed);
  }
}
