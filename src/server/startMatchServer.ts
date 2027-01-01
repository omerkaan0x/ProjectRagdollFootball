import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { GameConfig } from '../config/GameConfig';
import type { LobbyTuning } from '../config/LobbyTuning';
import type { NetworkTuning } from '../config/NetworkTuning';
import { acceptPlayers } from './acceptPlayers';
import { dropSilentClients } from './dropSilentClients';
import { Lobby } from './lobby/Lobby';
import type { OpenRoom } from './lobby/RunningRoom';
import { RoomThread } from './threads/RoomThread';
import { shortenWakeInterval } from './wakeInterval';

export interface ServerSettings {
  readonly game: GameConfig;
  readonly network: NetworkTuning;
  readonly lobby: LobbyTuning;
}

export interface ServerPlace {
  readonly host: string;
  /** Where the build has put `roomWorker`. */
  readonly roomWorker: URL;
}

export interface MatchServer {
  readonly port: number;
  stop(): Promise<void>;
}

/** Composition root of the server: one lobby for everybody who connects, and a thread for every room they open. */
export const startMatchServer = async (
  { game, network, lobby: tuning }: ServerSettings,
  { host, roomWorker }: ServerPlace,
): Promise<MatchServer> => {
  const wakeInterval = shortenWakeInterval();
  const openRoom: OpenRoom = (settings, events) =>
    new RoomThread(roomWorker, { game, network, settings, wakeInterval }, events);
  const lobby = new Lobby(openRoom, tuning);
  const http = createServer((_request, response) => response.end('Ragdoll Football'));
  const sockets = acceptPlayers(http, network.path, lobby);
  dropSilentClients(sockets, network.silenceLimit);
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(network.port, host, resolve);
  });

  return {
    port: (http.address() as AddressInfo).port,
    stop: async () => {
      const httpClosed = new Promise((resolve) => http.close(resolve));
      const everybodyLeft = new Promise((resolve) => sockets.close(resolve));
      sockets.clients.forEach((socket) => socket.terminate());
      await Promise.all([httpClosed, everybodyLeft]);
      await lobby.close();
    },
  };
};
