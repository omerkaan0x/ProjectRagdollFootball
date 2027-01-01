import { parseRoomSettings } from '../../network/parseRoomSettings';
import { parseRoomCode } from '../../room/roomCode';
import type { RoomSummary } from '../../room/RoomSummary';
import { isRecord } from '../../shared/isRecord';

/** Other games can use the same lobbies, above all with the app id that Valve has for tests. */
const GAME = 'ragdoll-football';
/** Far more than any room has places. */
const MAX_PLAYERS = 99;

/** What the lobby on the platform says about the room behind it. */
export interface RoomAdvert {
  /** Only computers with the same build understand each other. */
  readonly build: string;
  readonly room: RoomSummary;
}

export const writeAdvert = ({ build, room }: RoomAdvert): Readonly<Record<string, string>> => ({
  game: GAME,
  build,
  room: JSON.stringify(room),
});

/** `null` if the lobby belongs to something else. Anybody can write anything there, so every value is checked. */
export const readAdvert = (read: (key: string) => string): RoomAdvert | null => {
  if (read('game') !== GAME) return null;
  const room = parseSummary(read('room'));
  return room && { build: read('build'), room };
};

const parseSummary = (text: string): RoomSummary | null => {
  const value = parseJson(text);
  if (!isRecord(value)) return null;
  const { players, phase } = value;
  const code = typeof value.code === 'string' ? parseRoomCode(value.code) : null;
  const settings = parseRoomSettings(value.settings);
  const isCount = Number.isInteger(players) && (players as number) >= 0 && (players as number) <= MAX_PLAYERS;
  if (!code || !settings || !isCount || (phase !== 'lobby' && phase !== 'playing')) return null;
  return { code, settings, players: players as number, phase };
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
