import type { BackflipTuning } from '../../../../config/EmoteTuning';
import { TAU, ZERO, clamp, vec3, type Vec3 } from '../../../../shared/math';
import type { Leap } from '../../strike/Strike';
import type { Emote } from '../Emote';

/** Share of the flight after which the body is upright again and waits for the ground. */
const TURN_SHARE = 0.94;

/** Jumps up, turns over backwards once and lands on the feet. */
export class Backflip implements Emote {
  readonly name = 'backflip';
  readonly endsLying = false;
  readonly staysOnSpot = false;
  readonly grip = 1;

  constructor(
    private readonly tuning: BackflipTuning,
    private readonly gravity: number,
  ) {}

  get duration(): number {
    return this.landing + this.tuning.landTime;
  }

  /** Nobody stops halfway through the air. */
  canStop(): boolean {
    return false;
  }

  velocity(): Vec3 {
    return ZERO;
  }

  isInAir(time: number): boolean {
    return time >= this.tuning.crouchTime && time < this.landing;
  }

  leap(from: number, to: number): Leap | null {
    const { crouchTime, drift } = this.tuning;
    if (from >= crouchTime || to < crouchTime) return null;
    return { velocity: vec3(0, this.launchSpeed, -drift), spin: vec3(-TAU / (this.flightTime * TURN_SHARE), 0, 0) };
  }

  /** 0 to 1 until the feet leave the ground. */
  crouch(time: number): number {
    return clamp(time / this.tuning.crouchTime, 0, 1);
  }

  /** 0 to 1 while the body is turning over. */
  turn(time: number): number {
    return clamp((time - this.tuning.crouchTime) / (this.flightTime * TURN_SHARE), 0, 1);
  }

  /** 0 to 1 after the feet are back on the ground. */
  recovery(time: number): number {
    return clamp((time - this.landing) / this.tuning.landTime, 0, 1);
  }

  private get launchSpeed(): number {
    return Math.sqrt(2 * this.gravity * this.tuning.height);
  }

  private get flightTime(): number {
    return (2 * this.launchSpeed) / this.gravity;
  }

  private get landing(): number {
    return this.tuning.crouchTime + this.flightTime;
  }
}
