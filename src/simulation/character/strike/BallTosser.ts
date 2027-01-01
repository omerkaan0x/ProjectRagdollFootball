import type { JuggleTuning } from '../../../config/JuggleTuning';
import { UNIT_X, add, horizontal, rotate, rotationY, scale, vec3, type Vec3 } from '../../../shared/math';
import type { BallFlight } from '../../ball/BallFlight';
import type { RigidBody } from '../../physics/RigidBody';

/** Where the ball comes down next, one after another: foot, foot, knee. Heading space, for the left side. */
const TARGETS: readonly Vec3[] = [vec3(0.1, 0.42, 0.6), vec3(0.1, 0.42, 0.6), vec3(0.1, 1.03, 0.36)];

/** Where the player and the ball meet again. */
export interface Meeting {
  /** The place on the grass below the player. */
  readonly ground: Vec3;
  /** The direction in which the player looks then, and the velocity at which they go there. */
  readonly yaw: number;
  readonly velocity: Vec3;
}

/** Seconds after which a ball that has not been played again is lost. */
const OVERDUE = 0.15;

/** Sends the ball up so that it comes down where the player can play it again. */
export class BallTosser {
  private tosses = 0;
  private next: Meeting | null = null;
  private airTimeLeft = 0;

  constructor(private readonly flight: BallFlight) {}

  /** `null` when no ball is on its way. */
  get meeting(): Meeting | null {
    return this.next;
  }

  update(dt: number): void {
    this.airTimeLeft -= dt;
    if (this.airTimeLeft < -OVERDUE) this.next = null;
  }

  toss(ball: RigidBody, tuning: JuggleTuning, meeting: Meeting): void {
    const { ground, yaw } = meeting;
    const { x, y, z } = TARGETS[this.tosses % TARGETS.length]!;
    const sideSign = this.tosses % 2 === 0 ? 1 : -1;
    this.tosses++;
    this.next = meeting;
    this.airTimeLeft = tuning.airTime;
    const target = add(horizontal(ground), rotate(rotationY(yaw), vec3(x * sideSign, y, z)));
    const backspin = scale(rotate(rotationY(yaw), UNIT_X), -tuning.backspin);
    ball.setVelocity(this.flight.throwAt(ball.position(), target, tuning.airTime), backspin);
  }

  /** The next ball is the first one of a new series. */
  restart(): void {
    this.tosses = 0;
  }

  /** The ball that is on its way does not matter any more. */
  forget(): void {
    this.next = null;
  }
}
