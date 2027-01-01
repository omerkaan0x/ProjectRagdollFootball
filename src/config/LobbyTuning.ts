/** How many rooms players can open. */
export interface LobbyTuning {
  /** Every room has a thread of its own. A full match needs two thirds of the time of a processor thread. */
  readonly maxRooms: number;
  /** Seconds an empty room stays open, so that whoever has lost the connection or reloads the page finds it again. */
  readonly emptyRoomLifetime: number;
}

export const createLobbyTuning = (): LobbyTuning => ({
  maxRooms: 6,
  emptyRoomLifetime: 30,
});
