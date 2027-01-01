import type { KickTuning } from '../../../../config/KickTuning';
import { horizontal, length, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { bootSpot, nearerFoot, signOf } from '../boot';
import type { Footing } from '../../jump/JumpController';
import type { StrikeKind } from '../Strike';
import type {
  StrikeFit,
  StrikeLaunch,
  StrikeMoment,
  StrikeStance,
  StrikeTechnique,
  StrikingSpot,
} from '../StrikeTechnique';

/** Metres between the player and the ball. */
const REACH = 1.1;
const EASY_REACH = 0.95;
const MAX_HEIGHT = 0.5;
const CONTACT_REACH = 0.22;
/** Less than a volley, so that nobody waits until a ball in the air has come down. */
const COMFORT = 0.7;
/** At a run only the foot that is behind can swing. Metres that the ball has to be on the other side instead. */
const REAR_FOOT_BONUS = 0.16;

/** A shot or lob of a ball that lies, rolls or hops on the grass. */
export class GroundKick implements StrikeTechnique {
  readonly name = 'ground';
  readonly drawsLegBack = true;
  readonly stepsToBall = false;
  readonly timing = { windup: 0.1, minWindup: 0.1, followThrough: 0.1, lateContact: 0.2, recover: 0.28 };

  constructor(private readonly tuning: KickTuning) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'shot' || kind === 'lob' ? { aimed: this.tuning.ground[kind] } : null;
  }

  isPossible(footing: Footing): boolean {
    return footing === 'grounded';
  }

  fit({ ball }: StrikeMoment, { speed, rearFoot }: StrikeStance): StrikeFit | null {
    const distance = length(horizontal(ball));
    if (ball.y > MAX_HEIGHT || distance > REACH || ball.z < -0.1) return null;
    const bonus = REAR_FOOT_BONUS * smoothstep(1, 2.5, speed);
    return { side: nearerFoot(ball, { [rearFoot]: bonus }), comfort: COMFORT * (1 - 0.6 * smoothstep(EASY_REACH, REACH, distance)) };
  }

  spot(side: Side): StrikingSpot {
    return bootSpot(side, CONTACT_REACH);
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.06, 0.15, 0.66)];
  }

  facing(aimYaw: number): number {
    return aimYaw;
  }
}
