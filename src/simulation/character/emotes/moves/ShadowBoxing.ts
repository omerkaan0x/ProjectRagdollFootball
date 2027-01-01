import type { ShadowBoxingTuning } from '../../../../config/EmoteTuning';
import { loop } from '../../../../shared/keyPoses';
import { ZERO, smoothstep, type Vec3 } from '../../../../shared/math';
import type { Emote } from '../Emote';
import { COMBO, COMBO_TIME, type BoxingPose } from './boxingCombo';

/** Seconds from a normal stance to the stance of a boxer. The first punch comes after it. */
const GUARD_TIME = 0.4;

/** Boxes against nobody: one round of punches after the other. */
export class ShadowBoxing implements Emote {
  readonly name = 'shadowBoxing';
  readonly duration = Infinity;
  readonly endsLying = false;
  readonly staysOnSpot = true;
  readonly grip = 1;

  constructor(private readonly tuning: ShadowBoxingTuning) {}

  canStop(): boolean {
    return true;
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

  /** 0 = still stands like a footballer, 1 = like a boxer. */
  readiness(time: number): number {
    return smoothstep(0, GUARD_TIME, time);
  }

  pose(time: number): BoxingPose {
    return loop(COMBO, COMBO_TIME, Math.max(0, time - GUARD_TIME) * this.tuning.tempo);
  }
}
