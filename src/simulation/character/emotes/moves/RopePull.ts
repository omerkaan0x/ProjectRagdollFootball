import type { RopePullTuning } from '../../../../config/EmoteTuning';
import { smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Emote } from '../Emote';

/** Seconds over which the speed of the hips is measured. */
const MOMENT = 1 / 60;

/** Reaches forward with both arms and pulls an invisible rope in, leaning back with the hips in front. */
export class RopePull implements Emote {
  readonly name = 'ropePull';
  readonly duration = Infinity;
  readonly endsLying = false;
  readonly staysOnSpot = false;
  readonly grip = 1;

  constructor(private readonly tuning: RopePullTuning) {}

  canStop(): boolean {
    return true;
  }

  /** Only the hips move. The feet stay in place, because the pose takes them back by the same distance. */
  velocity(time: number): Vec3 {
    return vec3(0, 0, (this.hipShift(time) - this.hipShift(time - MOMENT)) / MOMENT);
  }

  isInAir(): boolean {
    return false;
  }

  leap(): null {
    return null;
  }

  /** 0 = the arms are stretched forward, 1 = the elbows are behind the back. */
  pull(time: number): number {
    const beat = Math.max(0, time / this.tuning.beatTime) % 1;
    return smoothstep(0.28, 0.48, beat) * (1 - smoothstep(0.76, 1, beat));
  }

  /** Metres by which the hips are in front of the feet. */
  hipShift(time: number): number {
    return this.tuning.hipShift * this.pull(time);
  }

  /** How many pulls have begun before this one. */
  count(time: number): number {
    return Math.floor(time / this.tuning.beatTime);
  }
}
