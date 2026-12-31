import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { GameConfig } from '../config/GameConfig';
import type { NetworkTuning } from '../config/NetworkTuning';
import { SnapshotCodec } from '../network/codec/SnapshotCodec';
import { createMatch } from '../simulation/createMatch';
import { footballerSkeleton } from '../simulation/ragdoll/footballerSkeleton';
import { acceptPlayers } from './acceptPlayers';
import { FixedTimer } from './FixedTimer';
import { Lineup } from './Lineup';
import { MatchRoom } from './MatchRoom';

export interface MatchServer {
  readonly port: number;
  readonly room: MatchRoom;
  stop(): Promise<void>;
}

/** Composition root of the server: one match that anybody who connects can join. */
export const startMatchServer = async (
  config: GameConfig,
  network: NetworkTuning,
  host: string,
): Promise<MatchServer> => {
  const match = await createMatch(config);
  const room = new MatchRoom(match, new Lineup(network.playersPerTeam), new SnapshotCodec(footballerSkeleton), {
    ticksPerSnapshot: network.ticksPerSnapshot,
    maxTicksWithoutInput: Math.round(network.inputTimeout / match.dt),
  });
  const http = createServer((_request, response) => response.end('Ragdoll Football'));
  const sockets = acceptPlayers(http, network.path, room);
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(network.port, host, resolve);
  });
  const timer = new FixedTimer(match.dt, () => room.tick());
  timer.start();

  return {
    port: (http.address() as AddressInfo).port,
    room,
    stop: async () => {
      timer.stop();
      const httpClosed = new Promise((resolve) => http.close(resolve));
      const everybodyLeft = new Promise((resolve) => sockets.close(resolve));
      sockets.clients.forEach((socket) => socket.terminate());
      // Leaving players still need the physics world.
      await Promise.all([httpClosed, everybodyLeft]);
      match.dispose();
    },
  };
};
