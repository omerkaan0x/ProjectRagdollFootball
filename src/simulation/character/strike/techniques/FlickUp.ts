import type { JuggleTuning } from '../../../../config/JuggleTuning';
import { horizontal, length, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import type { Footing } from '../../jump/JumpController';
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

const MAX_HEIGHT = 0.3;
const MIN_DEPTH = 0.3;
/** Metres between the player and the ball. */
const REACH = 0.95;
const EASY_REACH = 0.75;
const CONTACT_REACH = 0.13;
/** At a run only the foot that is behind can swing. Metres that the ball has to be on the other side instead. */
const REAR_FOOT_BONUS = 0.16;

/** Gets the toes under a ball on the grass and lifts it. */
export class FlickUp implements StrikeTechnique {
  readonly name = 'flickUp';
  readonly drawsLegBack = false;
  readonly stepsToBall = true;
  readonly waitsForContact = true;
  readonly timing = { windup: 0.15, minWindup: 0.12, followThrough: 0.14, lateContact: 0.2, recover: 0.22 };

  constructor(private readonly tuning: JuggleTuning) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'juggle' ? { toss: this.tuning } : null;
  }

  isPossible(footing: Footing): boolean {
    return footing === 'grounded';
  }

  fit({ ball }: StrikeMoment, { speed, rearFoot }: StrikeStance): StrikeFit | null {
    const distance = length(horizontal(ball));
    if (ball.y > MAX_HEIGHT || ball.z < MIN_DEPTH || distance > REACH) return null;
    const bonus = REAR_FOOT_BONUS * smoothstep(1, 2.5, speed);
    return { side: nearerFoot(ball, { [rearFoot]: bonus }), comfort: 0.7 - 0.4 * smoothstep(EASY_REACH, REACH, distance) };
  }

  spot(side: Side): StrikingSpot {
    return bootSpot(side, CONTACT_REACH);
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.08, 0.14, 0.62)];
  }

  facing(aimYaw: number): number {
    return aimYaw;
  }
}
