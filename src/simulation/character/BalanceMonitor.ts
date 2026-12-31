import type { BalanceTuning } from '../../config/RagdollTuning';
import { clamp, degrees, length, lerp, smoothstep, type Vec3 } from '../../shared/math';

/** What happened to the body during the last moments. */
export interface Blow {
  /** Speed change in m/s that the player did not cause. */
  readonly impact: Vec3;
  /** Velocity in m/s just before. */
  readonly velocityBefore: Vec3;
}

/** Decides how steady a player is. Hits take balance away; time gives it back. */
export class BalanceMonitor {
  private value = 1;
  private tiltedFor = 0;
  /** The hardest shock since the last update that the body itself did not feel. */
  private pendingShock = 0;

  constructor(private readonly tuning: BalanceTuning) {}

  /** 1 = steady, 0 = must fall. */
  get balance(): number {
    return this.value;
  }

  /** Strength that is left for standing and moving at the current balance. */
  get steadiness(): number {
    return lerp(this.tuning.staggerStrength, 1, this.value);
  }

  get isTilted(): boolean {
    return this.tiltedFor >= this.tuning.tiltTime;
  }

  reset(): void {
    this.value = 1;
    this.tiltedFor = 0;
    this.pendingShock = 0;
  }

  /** How bad a blow is: 0 = nothing special, 1 = enough to knock the player over. */
  shockOf({ impact, velocityBefore }: Blow): number {
    const { ignoredImpact, knockdownImpact, runningKnockdownImpact, steadySpeed, runningSpeed } = this.tuning;
    const running = smoothstep(steadySpeed, runningSpeed, length(velocityBefore));
    const limit = lerp(knockdownImpact, runningKnockdownImpact, running);
    return Math.max(0, (length(impact) - ignoredImpact) / (limit - ignoredImpact));
  }

  /** Shakes the player from outside. The scale is the one of `shockOf`. */
  shake(shock: number): void {
    this.pendingShock = Math.max(this.pendingShock, shock);
  }

  /** Only the hardest moment of a blow counts: touching somebody again and again does not add up to a fall. */
  update(blow: Blow, chestUp: Vec3, dt: number): void {
    const { recoveryRate, maxTilt } = this.tuning;
    const shock = Math.max(this.shockOf(blow), this.pendingShock);
    this.pendingShock = 0;
    this.value =
      shock > 0 ? Math.min(this.value, clamp(1 - shock, 0, 1)) : Math.min(1, this.value + recoveryRate * dt);
    this.tiltedFor = chestUp.y < Math.cos(degrees(maxTilt)) ? this.tiltedFor + dt : 0;
  }
}
