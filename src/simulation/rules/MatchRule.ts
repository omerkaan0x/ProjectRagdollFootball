import type { FootballCharacter } from '../character/FootballCharacter';

/** Something that happens between players. Runs once per tick, after every player has moved their muscles. */
export interface MatchRule {
  apply(players: readonly FootballCharacter[], dt: number): void;
}
