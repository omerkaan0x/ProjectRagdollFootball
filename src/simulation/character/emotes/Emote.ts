import type { Vec3 } from '../../../shared/math';
import type { Leap } from '../strike/Strike';

/** In the order in which the player finds them in the menu. */
export const EMOTE_NAMES = ['worm', 'backflip', 'ropePull', 'shadowBoxing'] as const;

export type EmoteName = (typeof EMOTE_NAMES)[number];

/**
 * How the body gets around during an emote. What it looks like is the job of the `EmoteMotion` with the same name.
 * Times are seconds since the emote has begun, vectors are in heading space.
 */
export interface Emote {
  readonly name: EmoteName;
  /** `Infinity` goes on until the player does something else. */
  readonly duration: number;
  /** Whether the player ends up on the ground instead of on their feet. */
  readonly endsLying: boolean;
  /** Whether the body comes back to where the emote began when its own movements shift it. */
  readonly staysOnSpot: boolean;
  /** Share of the normal friction: 0 = ice, 1 = normal. */
  readonly grip: number;
  /** Whether the player can break off right now. */
  canStop(time: number): boolean;
  /** m/s over the ground. */
  velocity(time: number): Vec3;
  /** Whether nothing carries the body. */
  isInAir(time: number): boolean;
  /** Throws the body into the air if it takes off between two moments. */
  leap(from: number, to: number): Leap | null;
}
