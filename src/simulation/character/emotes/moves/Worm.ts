import type { WormTuning } from '../../../../config/EmoteTuning';
import { ZERO, type Vec3 } from '../../../../shared/math';
import type { Emote } from '../Emote';

/** Puts the hands down, kicks the legs up behind and sends one wave after another through the body, all on one spot. */
export class Worm implements Emote {
  readonly name = 'worm';
  readonly duration = Infinity;
  readonly endsLying = true;
  readonly staysOnSpot = true;
  /** Hands, belly and feet slide over the grass while the hips stay where they are. */
  readonly grip = 0.1;

  constructor(private readonly tuning: WormTuning) {}

  canStop(time: number): boolean {
    return time > this.tuning.dropTime;
  }

  velocity(): Vec3 {
    return ZERO;
  }

  isInAir(): boolean {
    return false;
  }

  leap(): null {
    return null;
  }

  /** How many waves have run through the body. A whole number = the hips are high and the legs kick up behind. */
  wave(time: number): number {
    const { dropTime, waveTime } = this.tuning;
    return (time - dropTime) / waveTime;
  }
}
