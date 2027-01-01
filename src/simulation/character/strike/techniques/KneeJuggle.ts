import type { JuggleTuning } from '../../../../config/JuggleTuning';
import { smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { nearerFoot, signOf } from '../boot';
import type { StrikeKind } from '../Strike';
import type { StrikeFit, StrikeLaunch, StrikeMoment, StrikeTechnique, StrikingSpot } from '../StrikeTechnique';

/** Metres from the pelvis up to the ball that lies on the raised thigh. */
const BEST_RISE = 0.17;
const MAX_MISS = 0.14;
/** Metres in front of the pelvis. Further away the foot is the better choice. */
const MIN_DEPTH = 0.2;
const BEST_DEPTH = 0.36;
const MAX_DEPTH = 0.48;
const MAX_SIDE = 0.28;

/** Raises the thigh under a ball that comes down close to the body. */
export class KneeJuggle implements StrikeTechnique {
  readonly name = 'kneeJuggle';
  readonly drawsLegBack = false;
  readonly stepsToBall = false;
  readonly timing = { windup: 0.2, minWindup: 0.12, followThrough: 0.1, lateContact: 0.1, recover: 0.22 };

  constructor(private readonly tuning: JuggleTuning) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'juggle' ? { toss: this.tuning } : null;
  }

  isPossible(): boolean {
    return true;
  }

  fit({ ball, pelvisHeight }: StrikeMoment): StrikeFit | null {
    const miss = Math.abs(ball.y - pelvisHeight - BEST_RISE);
    if (miss > MAX_MISS || ball.z < MIN_DEPTH || ball.z > MAX_DEPTH || Math.abs(ball.x) > MAX_SIDE) return null;
    const strain =
      miss +
      0.3 * smoothstep(0, 0.14, Math.abs(ball.z - BEST_DEPTH)) +
      0.2 * smoothstep(0.1, MAX_SIDE, Math.abs(ball.x));
    return { side: nearerFoot(ball), comfort: 0.95 - strain };
  }

  spot(side: Side): StrikingSpot {
    return { part: side === 'left' ? 'upperLegL' : 'upperLegR', offset: vec3(0, -0.3, 0.05), reach: 0.13 };
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.11, 1.03, BEST_DEPTH)];
  }

  facing(aimYaw: number): number {
    return aimYaw;
  }
}
