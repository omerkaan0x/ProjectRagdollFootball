import type { KickTuning } from '../../../../config/KickTuning';
import { clamp, degrees, horizontal, length, smoothstep, sub, vec3, type Vec3 } from '../../../../shared/math';
import type { Side } from '../../../ragdoll/SkeletonDefinition';
import { bootSpot, signOf } from '../boot';
import type { Leap, StrikeKind } from '../Strike';
import type {
  StrikeFit,
  StrikeLaunch,
  StrikeMoment,
  StrikeStance,
  StrikeTechnique,
  StrikingSpot,
} from '../StrikeTechnique';

/** Where the ball is met, measured from the pelvis: straight above it, with the leg almost stretched. */
const ABOVE_PELVIS = vec3(0.1, 0.74, -0.04);
const MIN_HEIGHT = 1.2;
/** m/s upwards of the lowest leap from the ground. */
const MIN_TAKE_OFF = 1.8;
/** Metres that the leg may be bent more than planned. */
const BENT_LEG = 0.3;
/** m/s that the legs can give the body upwards from the ground, and that a player in the air can still add. */
const MAX_TAKE_OFF = 4.4;
const MAX_AIR_CHANGE = 0.9;
/** m/s by which the leap may carry the player sideways to get below the ball. */
const MAX_DRIFT = 2.6;
const MAX_TURN_LEFT = degrees(10);
const CONTACT_REACH = 0.3;
/** Radians per second. The muscles do the rest. */
const SPIN = 5.5;

/** The overhead kick: back to the target, off the ground, and the leg swings over the head. */
export class BicycleKick implements StrikeTechnique {
  readonly name = 'bicycle';
  readonly drawsLegBack = false;
  readonly stepsToBall = true;
  /** The body lands long before it would recover on its own. */
  readonly timing = { windup: 0.4, minWindup: 0.28, followThrough: 0.2, lateContact: 0.1, recover: 1.5 };

  constructor(
    private readonly tuning: KickTuning,
    private readonly gravity: number,
  ) {}

  launch(kind: StrikeKind): StrikeLaunch | null {
    return kind === 'shot' || kind === 'lob' ? { aimed: this.tuning.bicycle[kind] } : null;
  }

  isPossible(): boolean {
    return true;
  }

  fit(moment: StrikeMoment, stance: StrikeStance): StrikeFit | null {
    const { ball, turnLeft } = moment;
    if (ball.y < MIN_HEIGHT || Math.abs(turnLeft) > MAX_TURN_LEFT) return null;
    const side = ball.x > 0 ? 'left' : 'right';
    const change = this.neededChange(moment, stance, side);
    const drift = length(horizontal(change));
    const isAirborne = stance.footing === 'airborne';
    const isTooHigh = isAirborne
      ? Math.abs(change.y) > MAX_AIR_CHANGE
      : change.y + stance.verticalSpeed > MAX_TAKE_OFF;
    if (drift > MAX_DRIFT || isTooHigh) return null;
    // Easier after a jump: whoever is in the air already has asked for something special.
    return { side, comfort: (stance.footing === 'grounded' ? 0.6 : 0.9) - 0.5 * smoothstep(0, 2, drift) };
  }

  spot(side: Side): StrikingSpot {
    return bootSpot(side, CONTACT_REACH);
  }

  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]] {
    return [vec3(signOf(side) * 0.1, 1.9, 0)];
  }

  /** The ball leaves over the head, so the back points at the target. */
  facing(aimYaw: number): number {
    return aimYaw + Math.PI;
  }

  leap(moment: StrikeMoment, stance: StrikeStance, side: Side): Leap {
    return { velocity: this.neededChange(moment, stance, side), spin: vec3(-SPIN, 0, 0) };
  }

  /** The change of velocity that brings the hip below the ball in time. */
  private neededChange({ ball, after }: StrikeMoment, stance: StrikeStance, side: Side): Vec3 {
    const { pelvisHeight, verticalSpeed, footing } = stance;
    const place = sub(ball, vec3(signOf(side) * ABOVE_PELVIS.x, ABOVE_PELVIS.y, ABOVE_PELVIS.z));
    const fall = (this.gravity * after ** 2) / 2;
    const easiest = (footing === 'airborne' ? verticalSpeed : MIN_TAKE_OFF) * after - fall;
    // A low ball is met with a bent leg instead of pulling the body down.
    const rise = clamp(easiest, place.y - pelvisHeight, place.y - pelvisHeight + BENT_LEG);
    return vec3(place.x / after, (rise + fall) / after - verticalSpeed, place.z / after);
  }
}
