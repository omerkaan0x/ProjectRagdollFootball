import type { BalanceTuning } from '../../config/RagdollTuning';
import { clamp, degrees, lerp, type Vec3 } from '../../shared/math';

/** Decides how steady a player is. Hits take balance away; time gives it back. */
export class BalanceMonitor {
  private value = 1;
  private tiltedFor = 0;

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
  }

  /** `impact` is the speed change in m/s that counts as a hit in the current state. */
  update(impact: number, chestUp: Vec3, dt: number): void {
    const { knockdownImpact, ignoredImpact, recoveryRate, maxTilt } = this.tuning;
    const severity = (impact - ignoredImpact) / (knockdownImpact - ignoredImpact);
    this.value = clamp(this.value - Math.max(0, severity) + (severity > 0 ? 0 : recoveryRate * dt), 0, 1);
    this.tiltedFor = chestUp.y < Math.cos(degrees(maxTilt)) ? this.tiltedFor + dt : 0;
  }
}
