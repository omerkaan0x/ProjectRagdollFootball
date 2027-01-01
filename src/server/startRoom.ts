import type { GameConfig } from '../config/GameConfig';
import type { NetworkTuning } from '../config/NetworkTuning';
import { createStrikeClaimTuning } from '../config/StrikeClaimTuning';
import { SnapshotCodec } from '../network/codec/SnapshotCodec';
import type { RoomSettings } from '../room/RoomSettings';
import type { RoomStatus } from '../room/RoomSummary';
import { createMatch } from '../simulation/createMatch';
import { footballerSkeleton } from '../simulation/ragdoll/footballerSkeleton';
import { ExactAlarm } from './ExactAlarm';
import { FixedTimer } from './FixedTimer';
import { LiveMatch } from './LiveMatch';
import { MatchRoom } from './MatchRoom';
import { StrikeReferee } from './StrikeReferee';

/** Plain data, so that it can be handed to another thread. */
export interface RoomSetup {
  readonly game: GameConfig;
  readonly network: NetworkTuning;
  readonly settings: RoomSettings;
  /** See `shortenWakeInterval`. */
  readonly wakeInterval: number;
}

/** Composition root of one room: its match and the clock that drives it, in the thread that calls this. */
export const startRoom = async (
  { game, network, settings, wakeInterval }: RoomSetup,
  onStatus: (status: RoomStatus) => void,
): Promise<MatchRoom> => {
  const match = await createMatch(game);
  const ticksIn = (seconds: number): number => Math.round(seconds / match.dt);
  const live = new LiveMatch(
    match,
    new SnapshotCodec(footballerSkeleton),
    ticksIn(network.inputTimeout),
    new StrikeReferee(createStrikeClaimTuning()),
  );
  const timing = { ticksPerSecond: ticksIn(1), ticksPerReport: ticksIn(network.pingInterval) };
  const room = new MatchRoom(live, settings, timing, onStatus);
  new FixedTimer(
    match.dt,
    new ExactAlarm(wakeInterval),
    () => room.isPlaying,
    () => room.tick(),
  ).start();
  return room;
};
