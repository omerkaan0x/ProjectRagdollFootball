import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { acceptPlayers } from './acceptPlayers';
import { dropSilentClients } from './dropSilentClients';
import { openLobby, type RoomPlace, type ServerSettings } from './openLobby';
import { shortenWakeInterval } from './wakeInterval';

export interface ServerPlace extends Pick<RoomPlace, 'roomWorker'> {
  readonly host: string;
}

export interface MatchServer {
  readonly port: number;
  stop(): Promise<void>;
}

/** Composition root of the server: one lobby, which everybody reaches through a WebSocket. */
export const startMatchServer = async (
  settings: ServerSettings,
  { host, roomWorker }: ServerPlace,
): Promise<MatchServer> => {
  const { network } = settings;
  const lobby = openLobby(settings, { roomWorker, wakeInterval: shortenWakeInterval() });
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
