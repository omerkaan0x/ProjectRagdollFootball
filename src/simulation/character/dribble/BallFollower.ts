import type { DribbleTuning } from '../../../config/DribbleTuning';
import {
  UNIT_Z,
  add,
  clampLength,
  degrees,
  horizontal,
  length,
  normalize,
  rotate,
  rotationY,
  scale,
  sub,
  wrapAngle,
  type Vec3,
} from '../../../shared/math';
import { yawOf } from '../Heading';
import type { VelocityPlanner } from '../VelocityPlanner';
import type { BallPlan, BallSituation } from './BallPlan';

/** The player belongs to the ball within this distance and this many seconds after the last touch. */
const POSSESSION_DISTANCE = 1.7;
const POSSESSION_TIME = 1.2;
/** Turns sharper than this wait until the ball has been redirected. */
const SHARP_TURN = degrees(35);
/** Seconds in which the player tries to make up for a badly placed ball. */
const CATCH_UP_TIME = 0.35;
/** A ball that would be further away than this (metres) after so many seconds is about to be left behind. */
const REACH = 1;
const LOOK_AHEAD = 0.3;

/** Keeps the body with the ball: first redirect it with a foot, then follow it into the turn. */
export class BallFollower {
  private waited = 0;
  private sinceTouch = Infinity;

  constructor(
    private readonly tuning: DribbleTuning,
    private readonly plan: BallPlan,
    private readonly player: VelocityPlanner,
  ) {}

  advance(ball: BallSituation, dt: number): void {
    this.sinceTouch += dt;
    this.waited = this.isLeavingBall(ball) ? this.waited + dt : 0;
  }

  registerTouch(): void {
    this.sinceTouch = 0;
    this.waited = 0;
  }

  /** The ball is not the player's to follow any more. */
  forget(): void {
    this.sinceTouch = Infinity;
    this.waited = 0;
  }

  /** The velocity that keeps the ball in reach of the feet, or `null` if the player is free to go anywhere. */
  course(ball: BallSituation): Vec3 | null {
    if (!this.hasBall(ball)) return null;
    const { fetchSpeed, followSpeed } = this.tuning;
    if (this.isWaiting) return add(horizontal(ball.velocity), catchUp(sub(ball.position, this.spotAhead(ball)), fetchSpeed));
    return this.player.isMoving ? add(this.player.wanted, catchUp(this.plan.miss(ball), followSpeed)) : null;
  }

  /** The direction to face so that a foot can redirect the ball, or `null` if the player is free to turn. */
  facing(ball: BallSituation): number | null {
    return this.isWaiting && !isUnderBody(ball.position) && this.hasBall(ball) ? yawOf(ball.position) : null;
  }

  private get isWaiting(): boolean {
    return this.waited > 0 && this.waited < this.tuning.turnPatience;
  }

  /** Where the ball is easy to reach from here: one step away, on the side on which it lies. */
  private spotAhead({ position, heading }: BallSituation): Vec3 {
    const way = isUnderBody(position) ? rotate(rotationY(heading), UNIT_Z) : normalize(horizontal(position));
    return scale(way, this.tuning.lead);
  }

  private hasBall({ position }: BallSituation): boolean {
    return this.sinceTouch < POSSESSION_TIME && length(horizontal(position)) < POSSESSION_DISTANCE;
  }

  /** Stopping or turning sharply while the ball still rolls the old way, or running past a ball that is too slow. */
  private isLeavingBall(ball: BallSituation): boolean {
    if (!this.hasBall(ball) || this.plan.nextTouchIn(ball) > 0) return false;
    if (!this.player.isMoving) return true;
    const isTurningAway = Math.abs(wrapAngle(yawOf(this.player.wanted) - yawOf(ball.velocity))) > SHARP_TURN;
    return isTurningAway || this.isOutrunning(ball);
  }

  private isOutrunning(ball: BallSituation): boolean {
    return length(horizontal(sub(this.plan.ballAfter(ball, LOOK_AHEAD), this.player.travel(LOOK_AHEAD)))) > REACH;
  }
}

const catchUp = (miss: Vec3, maxSpeed: number): Vec3 => clampLength(scale(horizontal(miss), 1 / CATCH_UP_TIME), maxSpeed);

const isUnderBody = (ball: Vec3): boolean => length(horizontal(ball)) < 0.2;
