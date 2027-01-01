import type { Vec3 } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';

/** What the player asks for. The ball decides which move that becomes. */
export type StrikeKind = 'shot' | 'lob' | 'header' | 'juggle' | 'tackle';

/** The moves with which a player can play the ball. */
export type StrikeName =
  | 'ground'
  | 'volley'
  | 'bicycle'
  | 'header'
  | 'flickUp'
  | 'footJuggle'
  | 'kneeJuggle'
  | 'standingTackle';

/**
 * - `charging`: the button is held.
 * - `waiting`: the button is released, but the ball is still on its way.
 * - `swinging`: the body moves through the ball.
 */
export type StrikePhase = 'idle' | 'charging' | 'waiting' | 'swinging' | 'recovering';

/** What the body should do for a strike this tick. */
export interface StrikeSwing {
  readonly name: StrikeName;
  /** The kicking leg. */
  readonly side: Side;
  /** Ball centre in heading space at the moment in which it is met. */
  readonly contact: Vec3;
  /** 0 to 1. */
  readonly power: number;
  /** -1 = drawn back, 0 = meets the ball, 1 = followed through. */
  readonly progress: number;
  /** 0 = the body follows the other layers, 1 = it follows the strike. */
  readonly weight: number;
  /** Seconds since the other foot was planted for the strike, or `null` while it can still walk. */
  readonly plantedFor: number | null;
}

/** Throws the whole body into the air. */
export interface Leap {
  /** m/s that every part gains. */
  readonly velocity: Vec3;
  /** Radians per second around the middle of the body. */
  readonly spin: Vec3;
}
