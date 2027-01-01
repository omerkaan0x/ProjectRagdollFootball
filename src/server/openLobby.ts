import type { GameConfig } from '../config/GameConfig';
import type { LobbyTuning } from '../config/LobbyTuning';
import type { NetworkTuning } from '../config/NetworkTuning';
import { Lobby } from './lobby/Lobby';
import type { OpenRoom } from './lobby/RunningRoom';
import { RoomThread } from './threads/RoomThread';

export interface ServerSettings {
  readonly game: GameConfig;
  readonly network: NetworkTuning;
  readonly lobby: LobbyTuning;
}

export interface RoomPlace {
  /** Where the build has put `roomWorker`. */
  readonly roomWorker: URL;
  /** See `shortenWakeInterval`. */
  readonly wakeInterval: number;
}

/** A lobby for everybody who connects, no matter how, with a thread for every room they open. */
export const openLobby = (
  { game, network, lobby }: ServerSettings,
  { roomWorker, wakeInterval }: RoomPlace,
): Lobby => {
  const openRoom: OpenRoom = (settings, events) =>
    new RoomThread(roomWorker, { game, network, settings, wakeInterval }, events);
  return new Lobby(openRoom, lobby);
};
