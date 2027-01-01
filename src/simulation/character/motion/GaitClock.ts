import type { LocomotionTuning } from '../../../config/LocomotionTuning';
import { clamp, lerp } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';

/** Advances the stride. It only depends on speed, so server and clients stay in step. */
export class GaitClock {
  private currentPhase = 0;
  private currentQuickness = 1;

  constructor(private readonly tuning: LocomotionTuning) {}

  get phase(): number {
    return this.currentPhase;
  }

  /** 1 = normal steps, 2 = twice as many that are half as long. */
  get quickness(): number {
    return this.currentQuickness;
  }

  /** Makes up for a difference to another clock, in strides. */
  shift(strides: number): void {
    this.currentPhase = (((this.currentPhase + strides) % 1) + 1) % 1;
  }

  /** Seconds until a swinging foot lands. 0 while the foot is on the ground. */
  swingTimeLeft(side: Side, speed: number): number {
    const phase = phaseOf(side, this.currentPhase);
    return phase < stanceShare(this.tuning, speed) ? 0 : (1 - phase) / (cadence(this.tuning, speed) * this.currentQuickness);
  }

  advance(speed: number, quickness: number, dt: number): void {
    this.currentQuickness = quickness;
    this.currentPhase = (this.currentPhase + cadence(this.tuning, speed) * quickness * dt) % 1;
  }
}

/** The feet are half a stride apart. */
export const phaseOf = (side: Side, gaitPhase: number): number => (side === 'left' ? gaitPhase : (gaitPhase + 0.5) % 1);

/** Share of a stride during which a foot is on the ground. */
export const stanceShare = (tuning: LocomotionTuning, speed: number): number =>
  lerp(tuning.walkDuty, tuning.sprintDuty, clamp(speed / tuning.sprintSpeed, 0, 1));

/** Full strides per second. */
export const cadence = (tuning: LocomotionTuning, speed: number): number =>
  tuning.baseCadence + tuning.cadencePerSpeed * speed;
