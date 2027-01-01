import type { TackleTuning } from '../../../config/DefenceTuning';
import { UNIT_Z, clamp, degrees, dot, horizontal, length, rotate, rotationY, scale, vec3, wrapAngle, type Vec3 } from '../../../shared/math';
import type { RigidBody } from '../../physics/RigidBody';
import { yawOf } from '../Heading';

/** m/s above which the way of the ball tells where the opponent comes from. */
const ROLLING = 1;
/** Radians within which two directions count as the same. */
const STRAIGHT = degrees(5);
/** Radians by which the ball can leave the line to the tackler's front. Any more and it would go through the legs. */
const MAX_TURN = degrees(115);
/** Across the way of the opponent, whose own speed carries them past. */
const ASIDE = degrees(90);
/** The ball runs ahead of the tackler by this share of their speed. */
const HEAD_START = 1.15;

export interface WonBall {
  /** Where the tackler wants to go with the ball, or `null` when they do not care, and which way they look. */
  readonly way: number | null;
  readonly yaw: number;
  /** +1 when the tackling foot is the left one, -1 for the right one. */
  readonly footSign: number;
  /** m/s of the tackler. */
  readonly velocity: Vec3;
}

/** Takes the ball out of the way of an opponent, to where the tackler can go on with it. */
export class BallWinner {
  constructor(private readonly ballRadius: number) {}

  win(ball: RigidBody, tuning: TackleTuning, tackler: WonBall): void {
    const direction = rotate(rotationY(this.wayOut(ball, tuning, tackler)), UNIT_Z);
    const speed = Math.max(tuning.speed, dot(tackler.velocity, direction) * HEAD_START);
    const velocity = scale(direction, speed);
    ball.setVelocity(velocity, vec3(velocity.z / this.ballRadius, 0, -velocity.x / this.ballRadius));
  }

  /** As close to the wanted way as the opponent and the own legs allow. All angles are measured from the tackler's front. */
  private wayOut(ball: RigidBody, { clearance }: TackleTuning, { way, yaw, footSign }: WonBall): number {
    const rolling = horizontal(ball.linearVelocity());
    const isComing = length(rolling) > ROLLING && dot(rolling, rotate(rotationY(yaw), UNIT_Z)) < 0;
    const wanted = way === null ? null : wrapAngle(way - yaw);
    if (!isComing) return yaw + withinReach(wanted ?? 0);
    const opponent = wrapAngle(yawOf(rolling) + Math.PI - yaw);
    // Past the own front, so that the tackler is between the ball and the opponent.
    const ownSide = sideOf(opponent, footSign);
    if (wanted === null) return yaw + withinReach(opponent + ownSide * ASIDE);
    const gap = wrapAngle(wanted - opponent);
    const isClear = Math.abs(gap) >= degrees(clearance);
    return yaw + withinReach(isClear ? wanted : opponent + sideOf(gap, ownSide) * degrees(clearance));
  }
}

const withinReach = (turn: number): number => clamp(wrapAngle(turn), -MAX_TURN, MAX_TURN);

/** The sign of an angle, or the other one given when it is about zero. */
const sideOf = (angle: number, otherwise: number): number => (Math.abs(angle) > STRAIGHT ? Math.sign(angle) : otherwise);
