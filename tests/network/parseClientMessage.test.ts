import { expect, test } from 'vitest';
import { encode } from '../../src/network/messages';
import { parseClientMessage } from '../../src/network/parseClientMessage';
import { length, vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';

const COMMAND: PlayerCommand = { move: vec3(0.6, 0, -0.8), sprint: true, shoot: false, jump: true, dive: false, aimYaw: 1.2 };

const parseCommand = (text: string): PlayerCommand | undefined => {
  const message = parseClientMessage(text);
  return message?.type === 'command' ? message.command : undefined;
};

const parseWith = (changes: object) =>
  parseCommand(JSON.stringify({ type: 'command', sequence: 1, command: { ...COMMAND, ...changes } }));

test('a command arrives the way it was sent', () => {
  const command = parseCommand(encode({ type: 'command', sequence: 7, command: COMMAND }))!;
  expect(command.move.x).toBeCloseTo(0.6);
  expect(command.move.z).toBeCloseTo(-0.8);
  expect(command).toMatchObject({ sprint: true, shoot: false, jump: true, dive: false });
  expect(command.aimYaw).toBeCloseTo(1.2);
});

test.each([
  ['no JSON', 'hello'],
  ['nothing', ''],
  ['null', 'null'],
  ['a list', '[]'],
  ['another type', '{"type":"goal"}'],
  ['no command', '{"type":"command","sequence":1}'],
  ['a ping without a time', '{"type":"ping","sentAt":"now"}'],
  ['an endless number', '{"type":"command","sequence":1,"command":{"move":{"x":1e999,"z":0},"aimYaw":0}}'],
])('refuses %s', (_name, text) => {
  expect(parseClientMessage(text)).toBeNull();
});

test.each([undefined, null, '1', 1.5, -1, 2 ** 32])('refuses a command with the number %j', (sequence) => {
  expect(parseCommand(JSON.stringify({ type: 'command', sequence, command: COMMAND }))).toBeUndefined();
});

test.each([[{ aimYaw: 'left' }], [{ aimYaw: null }], [{ move: { x: null, z: 0 } }], [{ move: 3 }]])(
  'refuses a command with %j',
  (changes) => {
    expect(parseWith(changes)).toBeUndefined();
  },
);

test('nobody can run faster, fly or press keys with strange values', () => {
  expect(length(parseWith({ move: { x: 90, y: 50, z: 90 } })!.move)).toBeCloseTo(1);
  expect(parseWith({ move: { x: 0, y: 50, z: 0 } })!.move.y).toBe(0);
  expect(parseWith({ sprint: 'yes', shoot: 1 })).toMatchObject({ sprint: false, shoot: false });
  expect(Math.abs(parseWith({ aimYaw: 1e12 })!.aimYaw)).toBeLessThanOrEqual(Math.PI);
});
