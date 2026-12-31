import { ZERO, type Vec3 } from '../shared/math';

/** One tick of player input. Plain data, so that it can later be sent to a server as is. */
export interface PlayerCommand {
  /** World-space direction with a length of 0 to 1. */
  readonly move: Vec3;
  readonly sprint: boolean;
  /** Held to charge, released to shoot. */
  readonly shoot: boolean;
  readonly jump: boolean;
  readonly dive: boolean;
  /** World yaw in radians. 0 looks along +Z. */
  readonly aimYaw: number;
}

export const IDLE_COMMAND: PlayerCommand = {
  move: ZERO,
  sprint: false,
  shoot: false,
  jump: false,
  dive: false,
  aimYaw: 0,
};
