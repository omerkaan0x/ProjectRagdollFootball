import type { PossessionTuning } from '../../config/PossessionTuning';
import type { RigidBody } from '../physics/RigidBody';
import type { StrikeKind } from './strike/Strike';

/**
 * What a player may do with the ball. While somebody else has it, only a tackle can win it. Whoever has just lost it
 * that way has to leave it alone for a moment, even if it lies free.
 */
export class BallAccess {
  private isTaken = false;
  /** Seconds until the player can go for the ball again. */
  private recovery = 0;

  constructor(private readonly tuning: PossessionTuning) {}

  /** Whether the feet have to leave the ball alone. */
  get isDenied(): boolean {
    return this.isTaken || this.recovery > 0;
  }

  deny(isTaken: boolean): void {
    this.isTaken = isTaken;
  }

  lose(seconds: number): void {
    this.recovery = seconds;
  }

  advance(dt: number): void {
    this.recovery = Math.max(0, this.recovery - dt);
  }

  /** A ball in the air is open to everybody. */
  allows(kind: StrikeKind, ball: RigidBody): boolean {
    if (!this.isDenied || ball.position().y > this.tuning.freeHeight) return true;
    return kind === 'tackle' && this.recovery === 0;
  }
}
