import type { StanceTuning } from '../../../config/DefenceTuning';
import { horizontal, length, lerp, moveTowards, sub, type Vec3 } from '../../../shared/math';
import { yawOf } from '../Heading';

/** Metres. The direction to a ball under the own body says nothing. */
const MIN_BALL_DISTANCE = 0.25;

/** Keeps track of how far a player has gone down into the stance in which they wait for an attacker. */
export class DefensiveStance {
  private depth = 0;
  private isHeld = false;

  constructor(private readonly tuning: StanceTuning) {}

  /** 0 = upright, 1 = all the way down. */
  get share(): number {
    return this.depth;
  }

  /** Low enough to withstand somebody who runs into the player. */
  get isBraced(): boolean {
    return this.depth > 0.5;
  }

  /** How many steps more than usual the player takes for the same way. */
  get quickness(): number {
    return lerp(1, this.tuning.quickness, this.depth);
  }

  update(isHeld: boolean, dt: number): void {
    this.isHeld = isHeld;
    this.depth = moveTowards(this.depth, isHeld ? 1 : 0, dt / this.tuning.settleTime);
  }

  /** A defender never takes the eyes off the ball. `null` when the player does not defend. */
  facing(player: Vec3, ball: Vec3): number | null {
    const toBall = horizontal(sub(ball, player));
    return this.isHeld && length(toBall) > MIN_BALL_DISTANCE ? yawOf(toBall) : null;
  }
}
