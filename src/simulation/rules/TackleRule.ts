import type { TackleTuning } from '../../config/DefenceTuning';
import { distance } from '../../shared/math';
import type { FootballCharacter } from '../character/FootballCharacter';
import type { MatchRule } from './MatchRule';

/** Whoever has the ball poked away stumbles and cannot take it back at once. */
export class TackleRule implements MatchRule {
  constructor(private readonly tuning: TackleTuning) {}

  apply(players: readonly FootballCharacter[]): void {
    for (const tackler of players.filter(({ hasJustWonBall }) => hasJustWonBall)) {
      players
        .filter(({ team, isControllable }) => team !== tackler.team && isControllable)
        .filter(({ position }) => distance(position, tackler.position) < this.tuning.range)
        .forEach((opponent) => {
          opponent.loseBall(this.tuning.lossTime);
          opponent.shake(this.tuning.shock);
        });
    }
  }
}
