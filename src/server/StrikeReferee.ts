import type { StrikeClaimTuning } from '../config/StrikeClaimTuning';
import { distance, horizontal, type Vec3 } from '../shared/math';
import type { FootballCharacter } from '../simulation/character/FootballCharacter';
import type { PlayerCommand } from '../simulation/PlayerCommand';

/** Everything that decides who can have struck the ball. */
export interface Contest {
  readonly players: readonly FootballCharacter[];
  readonly ball: Vec3;
  /** Who has the ball, or `null` while it belongs to nobody. */
  readonly ownerId: string | null;
}

/**
 * The ball never lies in exactly the same place on a player's screen and on the server, so a foot can meet it there
 * and miss it here. The player is believed then, or the ball would fly off and be pulled back. Only somebody who has
 * the ball here as well gets that benefit; when an opponent was faster to a free ball, the server's version counts.
 */
export class StrikeReferee {
  /** Ticks for which the claim of a player is still open. */
  private readonly claims = new Map<string, number>();

  constructor(private readonly tuning: StrikeClaimTuning) {}

  /** The command as it shall be carried out. */
  judge(command: PlayerCommand, player: FootballCharacter, { players, ball, ownerId }: Contest): PlayerCommand {
    const { tuning, claims } = this;
    // A strike that has met the ball here as well needs no help any more.
    const open = player.hasJustStruckBall ? 0 : (claims.get(player.id) ?? 0);
    const left = command.hasHitBall ? tuning.patience : open;
    claims.set(player.id, Math.max(0, left - 1));
    return { ...command, hasHitBall: left > 0 && this.canHaveHit(player, { players, ball, ownerId }) };
  }

  forget(id: string): void {
    this.claims.delete(id);
  }

  private canHaveHit(player: FootballCharacter, { players, ball, ownerId }: Contest): boolean {
    const gapOf = ({ position }: FootballCharacter): number => distance(position, horizontal(ball));
    const gap = gapOf(player);
    const { range, opponentRange, opponentLead } = this.tuning;
    const lostFrom = Math.min(gap - opponentLead, opponentRange);
    const isLost = players.some((other) => other.team !== player.team && gapOf(other) < lostFrom);
    return gap < range && (ownerId === player.id || !isLost);
  }
}
