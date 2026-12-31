import { expect, test } from 'vitest';
import { MAX_NAME_LENGTH, cleanName } from '../../src/room/playerName';

test.each([
  ['Çağrı Işık', 'Çağrı Işık'],
  ['  Ali   Veli \n', 'Ali Veli'],
  ['Ali\u0000\u200b\u202eVeli', 'AliVeli'],
  ['<b>Ali</b>', '<b>Ali</b>'],
  ['⚽ Can', '⚽ Can'],
  [' \t\u200b ', ''],
  ['', ''],
])('%j becomes %j', (text, name) => {
  expect(cleanName(text)).toBe(name);
});

test('long names are cut between characters, not inside of them', () => {
  expect([...cleanName('😀'.repeat(40))]).toHaveLength(MAX_NAME_LENGTH);
  expect(cleanName(`${'a'.repeat(MAX_NAME_LENGTH - 1)} b`)).toBe('a'.repeat(MAX_NAME_LENGTH - 1));
});
