/** When the server believes a player whose foot has met the ball on their own screen only. */
export interface StrikeClaimTuning {
  /** Metres between player and ball within which the player can have struck it. */
  readonly range: number;
  /** Metres between an opponent and the ball within which the opponent can have it. */
  readonly opponentRange: number;
  /** Metres by which the opponent has to be closer to the ball than the player. With less, it belongs to whoever strikes it. */
  readonly opponentLead: number;
  /** Ticks for which the server's version of the player may still be on the way to the ball. */
  readonly patience: number;
}

export const createStrikeClaimTuning = (): StrikeClaimTuning => ({
  range: 2.6,
  opponentRange: 1.2,
  opponentLead: 0.3,
  patience: 9,
});
