import type { KickTuning } from '../../../../config/KickTuning';
import { degrees, distance, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { LegMeasurements, Side } from '../../../ragdoll/SkeletonDefinition';
import { bootSpot, nearerFoot, signOf } from '../boot';
import type { StrikeKind } from '../Strike';
import type {
  StrikeFit,
  StrikeLaunch,
  StrikeMoment,
  StrikeStance,
  StrikeTechnique,
  StrikingSpot,
} from '../StrikeTechnique';

/** Lower balls are kicked like one on the ground. */
const MIN_HEIGHT = 0.4;
/** Metres above the pelvis up to which a leg can swing while the body leans away. */
const MAX_RISE = 0.32;
/** Metres between the hip and the ball. */
const MIN_REACH = 0.3;
const MAX_REACH = 1;
const MAX_TURN_LEFT = degrees(55);
const CONTACT_REACH = 0.26;

/** Meets a ball in the air in front of the body or beside it, on the ground as well as during a jump. */
export class Volley implements StrikeTechnique {
  readonly name = 'volley';
  readonly drawsLegBack = true;
  readonly stepsToBall = true;
  readonly timing = { windup: 0.17, minWindup: 0.1, followThrough: 0.13, lateContact: 0.08, recover: 0.3 };

  constructor(
    private readonly tuning: KickTuning,
    private readonly leg: LegMeasurements,
  ) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'shot' || kind === 'lob' ? { aimed: this.tuning.volley[kind] } : null;
  }

  isPossible(): boolean {
    return true;
  }

  fit({ ball, pelvisHeight, turnLeft }: StrikeMoment, { footing }: StrikeStance): StrikeFit | null {
    const rise = ball.y - pelvisHeight;
    const isTooLow = footing === 'grounded' && ball.y < MIN_HEIGHT;
    if (isTooLow || rise > MAX_RISE || ball.z < -0.05 || Math.abs(turnLeft) > MAX_TURN_LEFT) return null;
    const side = nearerFoot(ball);
    const { x, y } = this.leg.hipOffset;
    const reach = distance(ball, vec3(signOf(side) * x, pelvisHeight + y, 0));
    if (reach < MIN_REACH || reach > MAX_REACH) return null;
    const strain =
      0.4 * smoothstep(-0.2, MAX_RISE, rise) +
      0.35 * smoothstep(0.35, -0.05, ball.z) +
      0.35 * smoothstep(0.82, MAX_REACH, reach);
    return { side, comfort: Math.max(0.1, 0.95 - strain) };
  }

  spot(side: Side): StrikingSpot {
    return bootSpot(side, CONTACT_REACH);
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.1, 0.7, 0.6), vec3(signOf(side) * 0.62, 0.8, 0.3)];
  }

  facing(aimYaw: number): number {
    return aimYaw;
  }
}
