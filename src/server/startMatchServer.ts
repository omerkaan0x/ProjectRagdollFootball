import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { GameConfig } from '../config/GameConfig';
import type { NetworkTuning } from '../config/NetworkTuning';
import type { RoomTuning } from '../config/RoomTuning';
import { createStrikeClaimTuning } from '../config/StrikeClaimTuning';
import { SnapshotCodec } from '../network/codec/SnapshotCodec';
import { createMatch } from '../simulation/createMatch';
import { footballerSkeleton } from '../simulation/ragdoll/footballerSkeleton';
import { acceptPlayers } from './acceptPlayers';
import { dropSilentClients } from './dropSilentClients';
import { ExactAlarm } from './ExactAlarm';
import { FixedTimer } from './FixedTimer';
import { LiveMatch } from './LiveMatch';
import { MatchRoom } from './MatchRoom';
import { StrikeReferee } from './StrikeReferee';
import { shortenWakeInterval } from './wakeInterval';

export interface ServerSettings {
  readonly game: GameConfig;
  readonly network: NetworkTuning;
  readonly rules: RoomTuning;
}

export interface MatchServer {
  readonly port: number;
  readonly room: MatchRoom;
  stop(): Promise<void>;
}

/** Composition root of the server: one room that anybody who connects can join. */
export const startMatchServer = async (
  { game, network, rules }: ServerSettings,
  host: string,
): Promise<MatchServer> => {
  const match = await createMatch(game);
  const ticksIn = (seconds: number): number => Math.round(seconds / match.dt);
  const live = new LiveMatch(
    match,
    new SnapshotCodec(footballerSkeleton),
    ticksIn(network.inputTimeout),
    new StrikeReferee(createStrikeClaimTuning()),
  );
  const room = new MatchRoom(live, {
    rules,
    ticksPerReport: ticksIn(network.pingInterval),
  });
  const http = createServer((_request, response) => response.end('Ragdoll Football'));
  const sockets = acceptPlayers(http, network.path, room);
  dropSilentClients(sockets, network.silenceLimit);
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(network.port, host, resolve);
  });
  const timer = new FixedTimer(
    match.dt,
    new ExactAlarm(shortenWakeInterval()),
    () => room.isPlaying,
    () => room.tick(),
  );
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
