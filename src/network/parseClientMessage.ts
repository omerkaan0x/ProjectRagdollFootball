import { clampLength, vec3, wrapAngle, type Vec3 } from '../shared/math';
import type { PlayerCommand } from '../simulation/PlayerCommand';
import type { ClientMessage } from './messages';

/** Players can send anything, so every value is checked before it reaches the simulation. */
export const parseClientMessage = (text: string): ClientMessage | null => {
  const message = parseJson(text);
  if (!isRecord(message)) return null;
  if (message.type === 'ping') return isFiniteNumber(message.sentAt) ? { type: 'ping', sentAt: message.sentAt } : null;
  if (message.type !== 'command') return null;
  const command = parseCommand(message.command);
  return command && isSequence(message.sequence) ? { type: 'command', sequence: message.sequence, command } : null;
};

const parseCommand = (value: unknown): PlayerCommand | null => {
  if (!isRecord(value)) return null;
  const { sprint, shoot, jump, dive, aimYaw } = value;
  const move = parseMove(value.move);
  if (!move || !isFiniteNumber(aimYaw)) return null;
  return {
    move,
    sprint: sprint === true,
    shoot: shoot === true,
    jump: jump === true,
    dive: dive === true,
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

/** Has to fit into the 32 bits in which it is sent back. */
const isSequence = (value: unknown): value is number => Number.isInteger(value) && value === (value as number) >>> 0;

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
