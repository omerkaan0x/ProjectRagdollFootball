/** The rules of an online match. */
export interface RoomTuning {
  readonly playersPerTeam: number;
  /** The match is over as soon as a team has this many goals. */
  readonly goalsToWin: number;
}

export const createRoomTuning = (): RoomTuning => ({
  playersPerTeam: 3,
  goalsToWin: 10,
});
