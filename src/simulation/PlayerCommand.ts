import { ZERO, type Vec3 } from '../shared/math';
import type { EmoteName } from './character/emotes/Emote';

/** One tick of player input. Plain data, so that it can later be sent to a server as is. */
export interface PlayerCommand {
  /** World-space direction with a length of 0 to 1. */
  readonly move: Vec3;
  readonly sprint: boolean;
  /** Held to charge, released to shoot. The ball decides how: along the ground, as a volley or overhead. */
  readonly shoot: boolean;
  /** Like `shoot`, but sends the ball high through the air. */
  readonly lob: boolean;
  /** Like `shoot`, but with the head. */
  readonly head: boolean;
  /** Lifts the ball off the grass and keeps it in the air, one touch after another for as long as it is held. */
  readonly juggle: boolean;
  /** Held to face the ball in a low, wide stance and shuffle around, to keep an opponent in front. */
  readonly defend: boolean;
  /** Puts a foot out to take the ball off somebody. */
  readonly tackle: boolean;
  readonly jump: boolean;
  /** Slides feet first in the direction the player is facing. */
  readonly slide: boolean;
  /** Spins around with the ball under the soles. */
  readonly roulette: boolean;
  /** Flicks the ball from behind over the own head. */
  readonly rainbow: boolean;
  /** Falls over on purpose. */
  readonly dive: boolean;
  /** Starts a dance or a trick. It goes on by itself until the player does something else. */
  readonly emote: EmoteName | null;
  /**
   * The foot or the head has met the ball in this tick, as far as the player can see. Only said by clients that show the
   * own player ahead of the server.
   */
  readonly hasHitBall?: boolean;
  /** World yaw in radians. 0 looks along +Z. */
  readonly aimYaw: number;
}

export const IDLE_COMMAND: PlayerCommand = {
  move: ZERO,
  sprint: false,
  shoot: false,
  lob: false,
  head: false,
  juggle: false,
  defend: false,
  tackle: false,
  jump: false,
  slide: false,
  roulette: false,
  rainbow: false,
  dive: false,
  emote: null,
  aimYaw: 0,
};
