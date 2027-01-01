import type { TackleTuning } from '../../../config/DefenceTuning';
import type { JuggleTuning } from '../../../config/JuggleTuning';
import type { LaunchTuning } from '../../../config/KickTuning';
import type { Vec3 } from '../../../shared/math';
import type { PartName, Side } from '../../ragdoll/SkeletonDefinition';
import type { Footing } from '../jump/JumpController';
import type { Leap, StrikeKind, StrikeName } from './Strike';

/** The ball and the player at one moment in the near future, if the player just carries on. */
export interface StrikeMoment {
  /** Seconds from now. */
  readonly after: number;
  /** Ball centre in the heading space of that moment: origin on the ground below the pelvis. */
  readonly ball: Vec3;
  readonly pelvisHeight: number;
  /** Yaw of the player. */
  readonly heading: number;
  /** Radians by which the player has not finished turning yet. */
  readonly turnLeft: number;
}

/** What the player is doing right now. */
export interface StrikeStance {
  /** Horizontal m/s. */
  readonly speed: number;
  /** The foot that is further back and can therefore swing through. */
  readonly rearFoot: Side;
  readonly footing: Footing;
  readonly pelvisHeight: number;
  /** m/s of the pelvis. */
  readonly verticalSpeed: number;
}

/** What the player has been doing so far to get ready for the strike. */
export interface PreparedStance extends StrikeStance {
  /** The foot that the player has been getting ready, or `null`. Only a clearly better one is worth a change. */
  readonly readyFoot: Side | null;
}

export interface StrikeFit {
  readonly side: Side;
  /** 0 = barely possible, 1 = perfect. */
  readonly comfort: number;
}

export interface StrikeTiming {
  /** Seconds before the contact at which the swing starts, and the least that is enough in a hurry. */
  readonly windup: number;
  readonly minWindup: number;
  readonly followThrough: number;
  /** Seconds after the planned contact in which the ball can still be met: the body trails its target slightly. */
  readonly lateContact: number;
  readonly recover: number;
}

/**
 * Either away to where the player aims, or up so that it comes down at the player again, or out of the reach of an
 * opponent.
 */
export type StrikeLaunch =
  | { readonly aimed: LaunchTuning }
  | { readonly toss: JuggleTuning }
  | { readonly won: TackleTuning };

/** The spot of the body that meets the ball. */
export interface StrikingSpot {
  readonly part: PartName;
  /** In the space of the part. */
  readonly offset: Vec3;
  /** Largest gap in metres between the spot and the surface of the ball. */
  readonly reach: number;
}

/**
 * One way to play the ball. It knows for which balls it is made, how long it takes and how hard it hits. What it
 * looks like is the job of the `StrikeMotion` with the same name.
 */
export interface StrikeTechnique {
  readonly name: StrikeName;
  readonly timing: StrikeTiming;
  /** Whether the kicking leg is drawn back while the button is held. */
  readonly drawsLegBack: boolean;
  /** Whether the foot stays at the ball until it has met it, instead of swinging past. For gentle touches. */
  readonly waitsForContact?: boolean;
  /** Whether the player runs a little to get to the ball in time. */
  readonly stepsToBall: boolean;
  /** Whether the player runs on as before if the ball comes within reach anyway, and steps to it only after the release. */
  readonly strikesInPassing?: boolean;
  /** How the ball leaves, or `null` if this technique does not serve that wish. */
  launch(kind: StrikeKind): StrikeLaunch | null;
  isPossible(footing: Footing): boolean;
  /** `null` when the ball is out of reach. Only asked when the technique is possible. */
  fit(moment: StrikeMoment, stance: PreparedStance): StrikeFit | null;
  spot(side: Side): StrikingSpot;
  /**
   * Where the ball is met best, the favourite first. The player steps to the ball until it is at one of them, and
   * swings at the first one when there is no ball. Heading space.
   */
  sweetSpots(side: Side): readonly [Vec3, ...Vec3[]];
  /** The direction to face, given where the player aims and the way from there to the ball, both in the world. */
  facing(aimYaw: number, ball: Vec3): number;
  /** Seconds before the contact at which the player has to jump, or `null` when that is not needed. */
  jumpLead?(moment: StrikeMoment, stance: StrikeStance): number | null;
  /** Set for moves in which the whole body flies. In the heading space of the contact. */
  leap?(moment: StrikeMoment, stance: StrikeStance, side: Side): Leap;
}
