import { expect, test } from 'vitest';
import { ROOM_CODE_LENGTH, ROOM_CODE_LETTERS, parseRoomCode } from '../../src/room/roomCode';
import { MAX_ROOM_NAME_LENGTH, cleanRoomName } from '../../src/room/roomName';
import { createRoomCode } from '../../src/server/lobby/createRoomCode';

test('the name of a room is one short line', () => {
  expect(cleanRoomName("  Ali'nin\n  odası\u200b ")).toBe("Ali'nin odası");
  expect(cleanRoomName('x'.repeat(200))).toHaveLength(MAX_ROOM_NAME_LENGTH);
  expect(cleanRoomName(' \u200b ')).toBe('');
});

test.each([
  ['k7qf', 'K7QF'],
  [' K7QF ', 'K7QF'],
  ['K7Q', null],
  ['K7QFF', null],
  ['K0QF', null],
  ['../x', null],
  ['', null],
])('%j stands for the room %j', (text, code) => {
  expect(parseRoomCode(text)).toBe(code);
});

test('every room gets a code of its own that links can carry', () => {
  const taken = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const code = createRoomCode((candidate) => taken.has(candidate));
    expect(taken).not.toContain(code);
    expect(parseRoomCode(code)).toBe(code);
    taken.add(code);
  }
  expect(ROOM_CODE_LETTERS.length ** ROOM_CODE_LENGTH).toBeGreaterThan(1e6);
});
