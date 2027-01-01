import type { JuggleTuning } from '../../../../config/JuggleTuning';
import { smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { bootSpot, nearerFoot, signOf } from '../boot';
import type { StrikeKind } from '../Strike';
import type { StrikeFit, StrikeLaunch, StrikeMoment, StrikeTechnique, StrikingSpot } from '../StrikeTechnique';

const MIN_HEIGHT = 0.25;
const BEST_HEIGHT = 0.42;
const MAX_HEIGHT = 0.7;
/** Metres in front of the pelvis. Closer to the body the knee would be in the way of the ball. */
const MIN_DEPTH = 0.42;
const BEST_DEPTH = 0.6;
const MAX_DEPTH = 0.78;
const MAX_SIDE = 0.4;
const CONTACT_REACH = 0.12;

/** Lets the ball drop onto the instep and sends it up again. */
export class FootJuggle implements StrikeTechnique {
  readonly name = 'footJuggle';
  readonly drawsLegBack = false;
  readonly stepsToBall = true;
  readonly timing = { windup: 0.18, minWindup: 0.1, followThrough: 0.1, lateContact: 0.1, recover: 0.22 };

  constructor(private readonly tuning: JuggleTuning) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'juggle' ? { toss: this.tuning } : null;
  }

  isPossible(): boolean {
    return true;
  }

  fit({ ball: { x, y, z } }: StrikeMoment): StrikeFit | null {
    if (y < MIN_HEIGHT || y > MAX_HEIGHT || z < MIN_DEPTH || z > MAX_DEPTH || Math.abs(x) > MAX_SIDE) return null;
    const strain =
      Math.abs(y - BEST_HEIGHT) +
      0.3 * smoothstep(0.15, MAX_SIDE, Math.abs(x)) +
      0.3 * smoothstep(0.04, MAX_DEPTH - BEST_DEPTH, Math.abs(z - BEST_DEPTH));
    return { side: nearerFoot(vec3(x, y, z)), comfort: 0.95 - strain };
  }

  spot(side: Side): StrikingSpot {
    return bootSpot(side, CONTACT_REACH);
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.1, BEST_HEIGHT, BEST_DEPTH)];
  }

  facing(aimYaw: number): number {
    return aimYaw;
  }
}
