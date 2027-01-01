/** The rules of an online match. The host of the room chooses them. */
export interface MatchRules {
  readonly playersPerTeam: number;
  /** The match is over as soon as a team has this many goals. */
  readonly goalsToWin: number;
  /** Minutes after which the match is over as well, or `null` to play until a team has enough goals. */
  readonly matchTime: number | null;
}

export interface RoomTuning {
  /** What the host can choose from. The server takes nothing else. */
  readonly choices: { readonly [Rule in keyof MatchRules]: readonly MatchRules[Rule][] };
  readonly defaults: MatchRules;
}

export const createRoomTuning = (): RoomTuning => ({
  choices: {
    playersPerTeam: [1, 2, 3],
    goalsToWin: [3, 5, 10],
    matchTime: [3, 5, 10, null],
  },
  defaults: { playersPerTeam: 3, goalsToWin: 10, matchTime: null },
});
