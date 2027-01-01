import type { KickTuning } from '../../../../config/KickTuning';
import { clamp, degrees, horizontal, length, smoothstep, vec3, wrapAngle, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { yawOf } from '../../Heading';
import type { Footing } from '../../jump/JumpController';
import { bootSpot, nearerFoot, signOf } from '../boot';
import type { StrikeKind } from '../Strike';
import type {
  PreparedStance,
  StrikeFit,
  StrikeLaunch,
  StrikeMoment,
  StrikeTechnique,
  StrikingSpot,
} from '../StrikeTechnique';

/** Metres between the player and the ball. */
const REACH = 0.95;
const EASY_REACH = 0.78;
/** The same to the side, where a leg does not get as far. */
const SIDE_REACH = 0.62;
/** Metres that the ball has to be in front of the player. */
const MIN_DEPTH = 0.1;
const MAX_HEIGHT = 0.5;
const CONTACT_REACH = 0.22;
/** Less than a volley, so that nobody waits until a ball in the air has come down. */
const COMFORT = 0.7;
/** At a run only the foot that is behind can swing. Metres that the ball has to be on the other side instead. */
const REAR_FOOT_BONUS = 0.16;
/** Metres for the leg that is drawn back already. At a run none is. */
const READY_FOOT_BONUS = 0.14;
/** A ball this close (metres) has to stay in front of the player, at most so far to the side. */
const NEAR = 1.5;
const MAX_ASIDE = degrees(35);
/** Aiming further away from the ball than this would send it through the own body, so that the player has to turn first. */
const MAX_ACROSS = degrees(150);

/** A shot or lob of a ball that lies, rolls or hops on the grass. */
export class GroundKick implements StrikeTechnique {
  readonly name = 'ground';
  readonly drawsLegBack = true;
  readonly stepsToBall = true;
  readonly strikesInPassing = true;
  readonly timing = { windup: 0.1, minWindup: 0.1, followThrough: 0.1, lateContact: 0.2, recover: 0.28 };

  constructor(private readonly tuning: KickTuning) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'shot' || kind === 'lob' ? { aimed: this.tuning.ground[kind] } : null;
  }

  isPossible(footing: Footing): boolean {
    return footing === 'grounded';
  }

  fit({ ball }: StrikeMoment, { speed, rearFoot, readyFoot }: PreparedStance): StrikeFit | null {
    const distance = length(horizontal(ball));
    if (ball.y > MAX_HEIGHT || distance > REACH || ball.z < MIN_DEPTH || Math.abs(ball.x) > SIDE_REACH) return null;
    const pace = smoothstep(1, 2.5, speed);
    const side = nearerFoot(ball, [rearFoot, REAR_FOOT_BONUS * pace], [readyFoot, READY_FOOT_BONUS * (1 - pace)]);
    return { side, comfort: COMFORT * (1 - 0.6 * smoothstep(EASY_REACH, REACH, distance)) };
  }

  spot(side: Side): StrikingSpot {
    return bootSpot(side, CONTACT_REACH);
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.06, 0.15, 0.66)];
  }

  /** Towards the aim, but only as far as the foot on that side still reaches the ball. */
  facing(aimYaw: number, ball: Vec3): number {
    const across = wrapAngle(aimYaw - yawOf(ball));
    const distance = length(horizontal(ball));
    if (ball.y > MAX_HEIGHT || distance < 0.3 || distance > NEAR || Math.abs(across) > MAX_ACROSS) return aimYaw;
    return aimYaw - across + clamp(across, -MAX_ASIDE, MAX_ASIDE);
  }
}
