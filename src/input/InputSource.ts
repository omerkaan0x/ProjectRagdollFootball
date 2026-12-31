import type { PlayerCommand } from '../simulation/PlayerCommand';

/** Produces commands for one player: a keyboard, a gamepad, a bot or a network connection. */
export interface InputSource {
  sample(aimYaw: number): PlayerCommand;
}
