import { expect, test, vi } from 'vitest';
import { LobbyScreen, type LobbyScreenParts } from '../../src/app/LobbyScreen';
import type { RoomSummary } from '../../src/room/RoomSummary';
import { roomSettings } from '../support/roomSettings';

const room = (code: string, players = 1): RoomSummary => ({
  code,
  settings: roomSettings({ playersPerTeam: 1 }),
  players,
  phase: 'lobby',
});

/** `invitation`: the room in the address with which the page was opened. */
const createScreen = (invitation: string | null = null) => {
  const parts = {
    lobbyMenu: { isVisible: false, update: vi.fn(), say: vi.fn() },
    joinMenu: { isVisible: false, update: vi.fn(), say: vi.fn() },
    dialog: { open: vi.fn(), close: vi.fn() },
    address: { room: invitation },
  };
  const visible = () => (['lobbyMenu', 'joinMenu'] as const).filter((menu) => parts[menu].isVisible);
  return { ...parts, visible, lobby: new LobbyScreen(parts as unknown as LobbyScreenParts) };
};

test('without an invitation the player sees all rooms that have players', () => {
  const { lobby, lobbyMenu, visible } = createScreen();
  lobby.update([room('AAAA'), room('BBBB', 0)]);
  expect(visible()).toEqual(['lobbyMenu']);
  expect(lobbyMenu.update).toHaveBeenLastCalledWith([room('AAAA')]);
});

test('an invitation opens the menu of that room and keeps it up to date', () => {
  const { lobby, joinMenu, visible } = createScreen('AAAA');
  lobby.update([room('AAAA'), room('BBBB')]);
  expect(visible()).toEqual(['joinMenu']);
  expect(joinMenu.update).toHaveBeenLastCalledWith(room('AAAA'));
  lobby.update([room('AAAA', 2), room('BBBB')]);
  expect(visible()).toEqual(['joinMenu']);
  expect(joinMenu.update).toHaveBeenLastCalledWith(room('AAAA', 2));
});

test('who is invited can look at the other rooms instead', () => {
  const { lobby, address, visible } = createScreen('AAAA');
  lobby.update([room('AAAA'), room('BBBB')]);
  lobby.showAllRooms();
  expect(visible()).toEqual(['lobbyMenu']);
  expect(address.room).toBeNull();
  lobby.update([room('AAAA')]);
  expect(visible()).toEqual(['lobbyMenu']);
});

test('in a room there is neither menu', () => {
  const { lobby, address, visible } = createScreen('AAAA');
  lobby.update([room('AAAA')]);
  lobby.enter('AAAA');
  expect(visible()).toEqual([]);
  expect(address.room).toBe('AAAA');
});

test('an invitation into a closed room leads to all rooms', () => {
  const { lobby, lobbyMenu, address, visible } = createScreen('AAAA');
  lobby.update([room('BBBB')]);
  expect(visible()).toEqual(['lobbyMenu']);
  expect(address.room).toBeNull();
  expect(lobbyMenu.say).toHaveBeenLastCalledWith('Bu oda kapanmış.');
});

test('so does a room that closes while the player is still thinking', () => {
  const { lobby, lobbyMenu, visible } = createScreen('AAAA');
  lobby.update([room('AAAA', 0)]);
  expect(visible()).toEqual(['joinMenu']);
  lobby.update([]);
  expect(visible()).toEqual(['lobbyMenu']);
  expect(lobbyMenu.say).toHaveBeenLastCalledWith('Bu oda kapanmış.');
});

test('after losing the connection the player is asked about the same room, even if it is empty by now', () => {
  const { lobby, joinMenu, visible } = createScreen();
  lobby.update([]);
  lobby.enter('AAAA');
  lobby.hide();
  expect(visible()).toEqual([]);
  lobby.update([room('AAAA', 0)]);
  expect(visible()).toEqual(['joinMenu']);
  expect(joinMenu.update).toHaveBeenLastCalledWith(room('AAAA', 0));
});

test('nobody is asked to open a room, and the menu for it stays open while the list changes', () => {
  const { lobby, dialog } = createScreen();
  lobby.update([]);
  lobby.update([room('AAAA')]);
  expect(dialog.open).not.toHaveBeenCalled();
  expect(dialog.close).not.toHaveBeenCalled();
  lobby.enter('AAAA');
  expect(dialog.close).toHaveBeenCalled();
});

test('whoever is kicked sees all rooms and is not asked about the same one again', () => {
  const { lobby, lobbyMenu, address, visible } = createScreen();
  lobby.update([room('AAAA')]);
  lobby.enter('AAAA');
  lobby.update([room('AAAA')]);
  lobby.refuse('kicked');
  expect(visible()).toEqual(['lobbyMenu']);
  expect(address.room).toBeNull();
  expect(lobbyMenu.say).toHaveBeenLastCalledWith('Oda sahibi seni bu odadan çıkardı.');
});

test('who leaves a room sees all rooms', () => {
  const { lobby, visible } = createScreen('AAAA');
  lobby.update([room('AAAA')]);
  lobby.enter('AAAA');
  lobby.forget();
  lobby.update([room('AAAA')]);
  expect(visible()).toEqual(['lobbyMenu']);
});

test('the player learns why a room did not let them in', () => {
  const { lobby, lobbyMenu } = createScreen();
  lobby.update([room('AAAA')]);
  lobby.refuse('full');
  expect(lobbyMenu.say).toHaveBeenLastCalledWith('Bu oda az önce doldu.');
  lobby.refuse('tooManyRooms');
  expect(lobbyMenu.say).toHaveBeenLastCalledWith(expect.stringContaining('daha fazla oda açılamıyor'));
});

test('a player who is invited while looking at the rooms is asked about that one', () => {
  const { lobby, joinMenu, address, visible } = createScreen();
  lobby.update([room('AAAA'), room('BBBB')]);
  lobby.propose('BBBB');
  expect(visible()).toEqual(['joinMenu']);
  expect(joinMenu.update).toHaveBeenLastCalledWith(room('BBBB'));
  expect(address.room).toBe('BBBB');
});

test('an invitation can arrive before the room is in the list', () => {
  const { lobby, visible } = createScreen();
  lobby.propose('AAAA');
  expect(visible()).toEqual([]);
  lobby.update([room('AAAA')]);
  expect(visible()).toEqual(['joinMenu']);
});

test('who has asked to get in sees that it can take a moment, until there is an answer', () => {
  const { lobby, lobbyMenu, joinMenu } = createScreen('AAAA');
  lobby.update([room('AAAA')]);
  lobby.wait();
  expect(joinMenu.say).toHaveBeenLastCalledWith('Odaya giriliyor…');
  lobby.refuse('unreachable');
  expect(joinMenu.say).toHaveBeenLastCalledWith('');
  expect(lobbyMenu.say).toHaveBeenLastCalledWith('Oda sahibinin bilgisayarına ulaşılamadı. Biraz sonra yeniden dene.');
});
