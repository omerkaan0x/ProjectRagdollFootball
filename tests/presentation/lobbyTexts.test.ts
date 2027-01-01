import { expect, test } from 'vitest';
import { suggestedRoomName } from '../../src/presentation/ui/lobby/lobbyTexts';
import { matchTimeText, rulesText } from '../../src/presentation/ui/settings/settingsTexts';
import { MAX_NAME_LENGTH } from '../../src/room/playerName';
import { cleanRoomName } from '../../src/room/roomName';

test.each([
  ['Ali', "Ali'nin odası"],
  ['Veli', "Veli'nin odası"],
  ['Ömer', "Ömer'in odası"],
  ['Can', "Can'ın odası"],
  ['Umut', "Umut'un odası"],
  ['Gül', "Gül'ün odası"],
  ['IŞIK', "IŞIK'ın odası"],
  ['Banu', "Banu'nun odası"],
  ['xtrm99', "xtrm99'in odası"],
])('the room of %s is called %s', (player, room) => {
  expect(suggestedRoomName(player)).toBe(room);
});

test('the suggested name is never too long for a room', () => {
  const name = suggestedRoomName('a'.repeat(MAX_NAME_LENGTH));
  expect(cleanRoomName(name)).toBe(name);
});

test('the rules of a room fit into one line', () => {
  expect(rulesText({ playersPerTeam: 2, goalsToWin: 5, matchTime: 10 })).toBe('2v2 · 5 gol · 10 dakika');
  expect(matchTimeText(null)).toBe('Süresiz');
});
