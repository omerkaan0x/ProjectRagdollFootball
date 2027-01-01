import { cleanName } from '../room/playerName';
import { clampLength, vec3, wrapAngle, type Vec3 } from '../shared/math';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import { TEAMS, type Team } from '../simulation/Team';
import type { ClientMessage } from './messages';

/** Seconds. Nobody needs to know more exactly how bad a worse connection is. */
const MAX_ROUND_TRIP = 9.999;

/** Players can send anything, so every value is checked before it reaches the room or the simulation. */
export const parseClientMessage = (text: string): ClientMessage | null => {
  const message = parseJson(text);
  if (!isRecord(message)) return null;
  switch (message.type) {
    case 'command':
      return parseNumberedCommand(message);
    case 'ping':
      return parsePing(message);
    case 'seen':
      return isUint32(message.tick) ? { type: 'seen', tick: message.tick } : null;
    case 'name':
      return parseName(message);
    case 'team':
      return isTeam(message.team) ? { type: 'team', team: message.team } : null;
    case 'ready':
      return typeof message.isReady === 'boolean' ? { type: 'ready', isReady: message.isReady } : null;
    default:
      return null;
  }
};

const parseNumberedCommand = ({ sequence, command: value }: Record<string, unknown>): ClientMessage | null => {
  const command = parseCommand(value);
  return command && isUint32(sequence) ? { type: 'command', sequence, command } : null;
};

const parsePing = ({ sentAt, roundTrip }: Record<string, unknown>): ClientMessage | null => {
  if (!isFiniteNumber(sentAt)) return null;
  const isMeasured = isFiniteNumber(roundTrip) && roundTrip >= 0;
  return { type: 'ping', sentAt, roundTrip: isMeasured ? Math.min(roundTrip, MAX_ROUND_TRIP) : null };
};

const parseName = ({ name: value }: Record<string, unknown>): ClientMessage | null => {
  const name = typeof value === 'string' ? cleanName(value) : '';
  return name ? { type: 'name', name } : null;
};

const parseCommand = (value: unknown): PlayerCommand | null => {
  if (!isRecord(value)) return null;
  const { sprint, shoot, lob, head, juggle, defend, tackle, jump, slide, roulette, rainbow, dive, hasHitBall, aimYaw } = value;
  const move = parseMove(value.move);
  if (!move || !isFiniteNumber(aimYaw)) return null;
  return {
    move,
    sprint: sprint === true,
    shoot: shoot === true,
    lob: lob === true,
    head: head === true,
    juggle: juggle === true,
    defend: defend === true,
    tackle: tackle === true,
    jump: jump === true,
    slide: slide === true,
    roulette: roulette === true,
    rainbow: rainbow === true,
    dive: dive === true,
    hasHitBall: hasHitBall === true,
    aimYaw: wrapAngle(aimYaw),
  };
};

/** Nobody runs faster by sending a longer direction. */
const parseMove = (value: unknown): Vec3 | null =>
  isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.z)
    ? clampLength(vec3(value.x, 0, value.z), 1)
    : null;

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isTeam = (value: unknown): value is Team => TEAMS.some((team) => team === value);

/** Command numbers and ticks travel in 32 bits. */
const isUint32 = (value: unknown): value is number => Number.isInteger(value) && value === (value as number) >>> 0;

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
