import type { JumpTuning } from '../../../config/JumpTuning';
import { clamp } from '../../../shared/math';

export type JumpPhase = 'crouching' | 'pushing' | 'airborne' | 'landing' | 'finished';

/** `takingOff` lasts from bending the knees until the feet have left the ground. */
export type Footing = 'grounded' | 'takingOff' | 'airborne';

/** What the jump pose needs to know. */
export interface JumpMotion {
  readonly phase: JumpPhase;
  /** 0 to 1 within the current phase. In the air it is measured against a landing on level ground. */
  readonly progress: number;
}

export interface JumpInput {
  readonly isNearGround: boolean;
  /** m/s, positive is up. */
  readonly verticalSpeed: number;
}

/** Timing of a jump. It does not touch the body; `JumpingState` applies the push. */
export class JumpController implements JumpMotion {
  private currentPhase: JumpPhase = 'finished';
  private elapsed = 0;

  constructor(
    private readonly tuning: JumpTuning,
    private readonly gravity: number,
  ) {}

  get phase(): JumpPhase {
    return this.currentPhase;
  }

  get progress(): number {
    return clamp(this.elapsed / this.duration, 0, 1);
  }

  /** Upward m/s² that every body part needs this tick. Includes what it takes to cancel gravity. */
  get pushAcceleration(): number {
    return this.currentPhase === 'pushing' ? this.launchSpeed / this.tuning.pushTime + this.gravity : 0;
  }

  get isTouchingGround(): boolean {
    return this.currentPhase !== 'pushing' && this.currentPhase !== 'airborne';
  }

  get footing(): Footing {
    switch (this.currentPhase) {
      case 'crouching':
      case 'pushing':
        return 'takingOff';
      case 'airborne':
        return 'airborne';
      default:
        return 'grounded';
    }
  }

  /** Metres that the body will have risen in some seconds, asked while it is taking off. */
  riseAfter(seconds: number): number {
    const { crouchTime, pushTime } = this.tuning;
    const elapsed = this.elapsed + (this.currentPhase === 'pushing' ? crouchTime : 0) + seconds;
    const pushed = clamp(elapsed - crouchTime, 0, pushTime);
    const flown = Math.max(0, elapsed - crouchTime - pushTime);
    return (this.launchSpeed * pushed ** 2) / (2 * pushTime) + this.launchSpeed * flown - (this.gravity * flown ** 2) / 2;
  }

  get isStuckInAir(): boolean {
    return this.currentPhase === 'airborne' && this.elapsed > this.tuning.maxAirTime;
  }

  start(): void {
    this.enter('crouching');
  }

  /** Whatever happens next, the jump is over. */
  stop(): void {
    this.enter('finished');
  }

  update({ isNearGround, verticalSpeed }: JumpInput, dt: number): void {
    this.elapsed += dt;
    if (this.currentPhase === 'airborne') {
      if (isNearGround && verticalSpeed < 0) this.enter('landing');
      return;
    }
    // Half a tick of tolerance keeps rounding from adding a tick to a phase.
    if (this.elapsed >= this.duration - dt / 2) this.enter(NEXT_PHASE[this.currentPhase]);
  }

  /** m/s at the moment the feet leave the ground. */
  private get launchSpeed(): number {
    return Math.sqrt(2 * this.gravity * this.tuning.height);
  }

  private enter(phase: JumpPhase): void {
    this.currentPhase = phase;
    this.elapsed = 0;
  }

  private get duration(): number {
    const { crouchTime, pushTime, landTime } = this.tuning;
    switch (this.currentPhase) {
      case 'crouching':
        return crouchTime;
      case 'pushing':
        return pushTime;
      case 'landing':
        return landTime;
      case 'airborne':
        return (2 * this.launchSpeed) / this.gravity;
      case 'finished':
        return Infinity;
    }
  }
}

const NEXT_PHASE: Readonly<Record<JumpPhase, JumpPhase>> = {
  crouching: 'pushing',
  pushing: 'airborne',
  airborne: 'landing',
  landing: 'finished',
  finished: 'finished',
};
