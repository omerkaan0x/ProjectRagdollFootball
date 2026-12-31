import type { DribbleTuning } from '../../../config/DribbleTuning';
import type { LocomotionTuning } from '../../../config/LocomotionTuning';
import {
  UNIT_Z,
  add,
  clamp,
  degrees,
  horizontal,
  length,
  lerp,
  normalize,
  rotate,
  rotationY,
  scale,
  sub,
  wrapAngle,
  type Vec3,
} from '../../../shared/math';
import type { BallRoll } from '../../ball/BallRoll';
import { yawOf } from '../Heading';
import { cadence } from '../motion/GaitClock';
import type { VelocityPlanner } from '../VelocityPlanner';

/** World axes, measured from the ground below the player. */
export interface BallSituation {
  readonly position: Vec3;
  readonly velocity: Vec3;
  readonly heading: number;
  /** Keeps the ball closer, so that it is in reach when the shot is released. */
  readonly isPreparingShot: boolean;
}

/** One touch leads the ball at most this far around the player, so that it does not roll through the legs. */
const MAX_TURN_PER_TOUCH = degrees(80);
/** Beside the body the legs reach less far than in front. */
const SIDE_LEAD = 0.65;
/** A ball that comes to rest within this distance of a standing player needs no touch. */
const REST_DISTANCE = 0.95;
/** While the player still has to change speed by more than this (m/s), the ball is kept on a short leash. */
const STEADY_CHANGE = 1.5;

/** Decides where the ball should roll and when it needs the next touch. */
export class BallPlan {
  private untilMeeting = 0;

  constructor(
    private readonly tuning: DribbleTuning,
    private readonly locomotion: LocomotionTuning,
    private readonly roll: BallRoll,
    private readonly player: VelocityPlanner,
  ) {}

  advance(dt: number): void {
    this.untilMeeting = Math.max(0, this.untilMeeting - dt);
  }

  /** Seconds until the ball needs a touch: 0 = as soon as possible, Infinity = not at all. */
  nextTouchIn(ball: BallSituation): number {
    if (!this.player.isMoving) return this.comesToRestNearby(ball) ? Infinity : 0;
    return length(this.miss(ball)) > this.tuning.tolerance ? 0 : this.untilMeeting;
  }

  /** How far the ball will be from where the player meets it next. */
  miss(ball: BallSituation): Vec3 {
    const meetingPoint = add(
      this.player.travel(this.untilMeeting),
      scale(normalize(this.player.wanted), this.tuning.lead),
    );
    return horizontal(sub(this.ballAfter(ball, this.untilMeeting), meetingPoint));
  }

  /** Where the ball rolls if nobody touches it. */
  ballAfter({ position, velocity }: BallSituation, seconds: number): Vec3 {
    const planar = horizontal(velocity);
    return add(position, scale(normalize(planar), this.roll.distance(length(planar), seconds)));
  }

  /** The velocity a touch should give the ball, so that it meets the player again at the right moment. */
  touchVelocity(ball: BallSituation): Vec3 {
    if (!this.player.isMoving) return this.trapVelocity(ball);
    const turn = this.turnAround(ball);
    const seconds = this.timeToNextTouch(ball, turn);
    const lead = this.tuning.lead * (turn.isComplete ? 1 : SIDE_LEAD);
    const target = add(this.player.travel(seconds), scale(directionOf(turn.yaw), lead));
    const path = horizontal(sub(target, ball.position));
    return scale(normalize(path), this.roll.speedToCover(length(path), seconds));
  }

  registerTouch(ball: BallSituation): void {
    this.untilMeeting = this.timeToNextTouch(ball, this.turnAround(ball));
  }

  private trapVelocity(ball: BallSituation): Vec3 {
    const target = add(this.player.travel(Infinity), scale(directionOf(ball.heading), this.tuning.lead));
    const path = horizontal(sub(target, ball.position));
    return scale(normalize(path), this.roll.speedToStopAfter(length(path)));
  }

  private comesToRestNearby(ball: BallSituation): boolean {
    return length(horizontal(sub(this.ballAfter(ball, Infinity), this.player.travel(Infinity)))) < REST_DISTANCE;
  }

  private turnAround({ position }: BallSituation): Turn {
    const wantedYaw = yawOf(this.player.wanted);
    if (length(horizontal(position)) < 0.2) return { yaw: wantedYaw, isComplete: true };
    const ballYaw = yawOf(position);
    const angle = wrapAngle(wantedYaw - ballYaw);
    const limited = clamp(angle, -MAX_TURN_PER_TOUCH, MAX_TURN_PER_TOUCH);
    return { yaw: ballYaw + limited, isComplete: limited === angle };
  }

  private timeToNextTouch({ isPreparingShot }: BallSituation, { isComplete }: Turn): number {
    const { walkSpeed, sprintSpeed } = this.locomotion;
    const isSteady = isComplete && !isPreparingShot && this.player.pendingChange < STEADY_CHANGE;
    const speed = length(this.player.wanted);
    const effort = clamp((speed - walkSpeed) / (sprintSpeed - walkSpeed), 0, 1);
    const steps = isSteady ? lerp(this.tuning.walkSteps, this.tuning.sprintSteps, effort) : 1;
    return (Math.round(steps) * 0.5) / cadence(this.locomotion, speed);
  }
}

interface Turn {
  /** Direction from the player to the ball at the next touch. */
  readonly yaw: number;
  /** False when more touches are needed to bring the ball in front. */
  readonly isComplete: boolean;
}

const directionOf = (yaw: number): Vec3 => rotate(rotationY(yaw), UNIT_Z);
