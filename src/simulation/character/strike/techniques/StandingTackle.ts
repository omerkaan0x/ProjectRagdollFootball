import type { TackleTuning } from '../../../../config/DefenceTuning';
import { horizontal, length, smoothstep, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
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

/** Seconds. A tackle that comes later than this is none: the foot goes out now and misses. */
const MAX_WAIT = 0.32;
const MAX_HEIGHT = 0.5;
const MIN_DEPTH = 0.2;
/** Metres between the player and the ball. A lunge reaches further than any kick. */
const REACH = 1.08;
const EASY_REACH = 0.9;
const CONTACT_REACH = 0.16;
/** At a run only the foot that is behind can swing. Metres that the ball has to be on the other side instead. */
const REAR_FOOT_BONUS = 0.12;

/** Lunges at the ball with one foot and takes it off an opponent. */
export class StandingTackle implements StrikeTechnique {
  readonly name = 'standingTackle';
  readonly drawsLegBack = false;
  readonly stepsToBall = true;
  readonly timing = { windup: 0.15, minWindup: 0.09, followThrough: 0.08, lateContact: 0.14, recover: 0.24 };

  constructor(private readonly tuning: TackleTuning) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'tackle' ? { won: this.tuning } : null;
  }

  isPossible(): boolean {
    return true;
  }

  fit({ after, ball }: StrikeMoment, { footing, speed, rearFoot }: StrikeStance): StrikeFit | null {
    const distance = length(horizontal(ball));
    if (footing !== 'grounded' || after > MAX_WAIT) return null;
    if (ball.y > MAX_HEIGHT || ball.z < MIN_DEPTH || distance > REACH) return null;
    const bonus = REAR_FOOT_BONUS * smoothstep(1, 2.5, speed);
    return { side: nearerFoot(ball, { [rearFoot]: bonus }), comfort: 1 - 0.6 * smoothstep(EASY_REACH, REACH, distance) };
  }

  spot(side: Side): StrikingSpot {
    return bootSpot(side, CONTACT_REACH);
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.08, 0.14, 0.82)];
  }

  facing(aimYaw: number): number {
    return aimYaw;
  }
}
