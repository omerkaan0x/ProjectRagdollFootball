import type { Vec3 } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { StrikingSpot } from '../strike/StrikeTechnique';

/** Moves with the ball that need more than one touch. */
export type SkillName = 'roulette' | 'rainbow';

/** One contact between a foot and the ball within a skill. */
export interface SkillTouch {
  /** Seconds after the skill has begun, and how much earlier the foot may already meet the ball. */
  readonly at: number;
  readonly early: number;
  readonly side: Side;
  readonly spot: StrikingSpot;
  /** Where this touch sends the ball, and after how many seconds it is there. Travel space of that moment. */
  readonly to: Vec3;
  readonly after: number;
  /** Through the air instead of over the grass. */
  readonly isLofted: boolean;
}

/**
 * The choreography of a move: which foot touches the ball when, where the ball goes and how the body moves meanwhile.
 * What it looks like is the job of the `SkillMotion` with the same name.
 *
 * Travel space: origin on the ground below the player, +Z where they are going, +X to the left of that.
 * `side` is always the foot that plays the ball first.
 */
export interface Skill {
  readonly name: SkillName;
  readonly duration: number;
  /** Where the ball has to be at the first touch. Travel space. */
  start(side: Side): Vec3;
  touches(side: Side): readonly [SkillTouch, ...SkillTouch[]];
  /** m/s of the player after the first touch, for somebody who came with `entrySpeed`. */
  pace(entrySpeed: number, seconds: number): number;
  /** Radians by which the body is turned away from where it goes. */
  turn(side: Side, seconds: number): number;
}

/** What the body should do for a skill this tick. */
export interface SkillAct {
  readonly name: SkillName;
  readonly side: Side;
  /** Seconds since the skill has begun. */
  readonly time: number;
  /** Ball centre in heading space. */
  readonly ball: Vec3;
}
