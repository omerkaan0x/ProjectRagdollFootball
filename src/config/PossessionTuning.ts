/** When the ball belongs to a player, so that others have to win it first. */
export interface PossessionTuning {
  /** Metres between a player and the ball up to which it still is theirs. Further away it belongs to nobody. */
  range: number;
  /** Metres above the grass from which everybody may head or volley the ball, no matter whose it is. */
  freeHeight: number;
  /** Metres between the ball and the leg of a sliding player at which the ball counts as knocked away. */
  slideReach: number;
}

export const createPossessionTuning = (): PossessionTuning => ({
  range: 1.8,
  freeHeight: 0.5,
  slideReach: 0.34,
});
