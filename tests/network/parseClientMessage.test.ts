import { expect, test } from 'vitest';
import { encode } from '../../src/network/messages';
import { parseClientMessage } from '../../src/network/parseClientMessage';
import { length, vec3 } from '../../src/shared/math';
import type { PlayerCommand } from '../../src/simulation/PlayerCommand';

const COMMAND: PlayerCommand = {
  move: vec3(0.6, 0, -0.8),
  sprint: true,
  shoot: false,
  lob: true,
  jump: true,
  slide: true,
  dive: false,
  head: false,
  juggle: true,
  defend: true,
  tackle: true,
  roulette: true,
  rainbow: false,
  hasHitBall: true,
  aimYaw: 1.2,
};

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
  expect(command).toMatchObject({ sprint: true, shoot: false, lob: true, jump: true, slide: true, dive: false });
  expect(command).toMatchObject({ juggle: true, roulette: true, rainbow: false, defend: true, tackle: true, hasHitBall: true });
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
  ['a confirmation of half a tick', '{"type":"seen","tick":1.5}'],
  ['no name', '{"type":"name"}'],
  ['an empty name', '{"type":"name","name":"  "}'],
  ['a name that is no text', '{"type":"name","name":{"length":3}}'],
  ['an unknown team', '{"type":"team","team":"referee"}'],
  ['a team that every object has', '{"type":"team","team":"constructor"}'],
  ['half ready', '{"type":"ready","isReady":"maybe"}'],
  ['an endless number', '{"type":"command","sequence":1,"command":{"move":{"x":1e999,"z":0},"aimYaw":0}}'],
])('refuses %s', (_name, text) => {
  expect(parseClientMessage(text)).toBeNull();
});

test('choices in the menu arrive the way they were made', () => {
  const messages = [
    { type: 'name', name: 'Çağrı' },
    { type: 'team', team: 'away' },
    { type: 'ready', isReady: false },
    { type: 'ping', sentAt: 12.5, roundTrip: 0.04 },
    { type: 'ping', sentAt: 12.5, roundTrip: null },
    { type: 'seen', tick: 123456 },
  ] as const;
  for (const message of messages) expect(parseClientMessage(encode(message))).toEqual(message);
});

test('names are cleaned and strange pings are not passed on', () => {
  expect(parseClientMessage(`{"type":"name","name":" ${'x'.repeat(500)}"}`)).toEqual({ type: 'name', name: 'x'.repeat(16) });
  const roundTripOf = (value: string) => parseClientMessage(`{"type":"ping","sentAt":1,"roundTrip":${value}}`);
  expect(roundTripOf('-3')).toMatchObject({ roundTrip: null });
  expect(roundTripOf('"fast"')).toMatchObject({ roundTrip: null });
  expect(roundTripOf('1e9')).toMatchObject({ roundTrip: 9.999 });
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
  expect(parseWith({ sprint: 'yes', shoot: 1, lob: 'on', slide: {}, hasHitBall: 1 })).toMatchObject({
    sprint: false,
    shoot: false,
    lob: false,
    slide: false,
    hasHitBall: false,
  });
  expect(Math.abs(parseWith({ aimYaw: 1e12 })!.aimYaw)).toBeLessThanOrEqual(Math.PI);
});
