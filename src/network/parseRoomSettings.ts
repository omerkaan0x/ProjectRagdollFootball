import { createRoomTuning } from '../config/RoomTuning';
import { cleanRoomName } from '../room/roomName';
import type { RoomSettings } from '../room/RoomSettings';
import { isRecord } from '../shared/isRecord';

const { choices } = createRoomTuning();

/** Only what the menu offers: everything else would be a room that the server is not made for. */
export const parseRoomSettings = (value: unknown): RoomSettings | null => {
  if (!isRecord(value)) return null;
  const name = typeof value.name === 'string' ? cleanRoomName(value.name) : '';
  const playersPerTeam = choices.playersPerTeam.find((choice) => choice === value.playersPerTeam);
  const goalsToWin = choices.goalsToWin.find((choice) => choice === value.goalsToWin);
  const matchTime = choices.matchTime.find((choice) => choice === value.matchTime);
  if (!name || playersPerTeam === undefined || goalsToWin === undefined || matchTime === undefined) return null;
  return { name, playersPerTeam, goalsToWin, matchTime };
};
