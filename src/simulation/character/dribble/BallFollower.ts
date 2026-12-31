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

  /** The velocity that keeps the ball in reach of the feet, or `null` if the player is free to go anywhere. */
  course(ball: BallSituation): Vec3 | null {
    if (!this.hasBall(ball)) return null;
    if (this.isWaiting) return add(horizontal(ball.velocity), this.catchUp(sub(ball.position, this.spotAhead(ball))));
    return this.player.isMoving ? add(this.player.wanted, this.catchUp(this.plan.miss(ball))) : null;
  }

  /** The direction to face so that a foot can redirect the ball, or `null` if the player is free to turn. */
  facing(ball: BallSituation): number | null {
    const isUnderBody = length(horizontal(ball.position)) < 0.2;
    return this.isWaiting && !isUnderBody && this.hasBall(ball) ? yawOf(ball.position) : null;
  }

  private get isWaiting(): boolean {
    return this.waited > 0 && this.waited < this.tuning.turnPatience;
  }

  private catchUp(miss: Vec3): Vec3 {
    return clampLength(scale(horizontal(miss), 1 / CATCH_UP_TIME), this.tuning.followSpeed);
  }

  /** Where the ball is easy to reach at the moment: in front, in the direction it rolls. */
  private spotAhead({ velocity, heading }: BallSituation): Vec3 {
    return scale(normalize(horizontal(velocity), rotate(rotationY(heading), UNIT_Z)), this.tuning.lead);
  }

  private hasBall({ position }: BallSituation): boolean {
    return this.sinceTouch < POSSESSION_TIME && length(horizontal(position)) < POSSESSION_DISTANCE;
  }

  /** Stopping or turning sharply while the ball still rolls the old way. */
  private isLeavingBall(ball: BallSituation): boolean {
    if (!this.hasBall(ball) || this.plan.nextTouchIn(ball) > 0) return false;
    if (!this.player.isMoving) return true;
    return Math.abs(wrapAngle(yawOf(this.player.wanted) - yawOf(ball.velocity))) > SHARP_TURN;
  }
}
