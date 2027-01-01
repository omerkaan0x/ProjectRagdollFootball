import { expect, test, vi } from 'vitest';
import { RoomScreen, type RoomScreenParts } from '../../src/app/RoomScreen';
import type { RoomMember, RoomPhase, RoomState } from '../../src/room/RoomState';
import { roomSettings } from '../support/roomSettings';

const createParts = () => {
  const parts = {
    screen: { follow: vi.fn(), setNames: vi.fn(), showTime: vi.fn() },
    view: { join: vi.fn(), leave: vi.fn() },
    input: { pause: vi.fn(), resume: vi.fn() },
    menu: { isVisible: false, update: vi.fn() },
    scoreboard: { isVisible: false, update: vi.fn() },
    dialog: { open: vi.fn(), close: vi.fn() },
    leaveButton: { isVisible: false },
    playersButton: { isVisible: false },
  };
  return { parts, room: new RoomScreen(parts as unknown as RoomScreenParts) };
};

const state = (phase: RoomPhase, isReady: boolean, changes: Partial<RoomState> = {}): RoomState => {
  const own: RoomMember = { id: '1', name: 'Ali', team: 'home', isReady, ping: null };
  return { phase, members: [own], hostId: '9', settings: roomSettings(), timeLeft: null, lastScore: null, ...changes };
};

test('the menu makes way for the match and comes back after it', () => {
  const { parts, room } = createParts();
  room.join('1');
  expect(parts.menu.isVisible).toBe(false);
  room.update(state('lobby', false));
  expect(parts.menu.isVisible).toBe(true);
  expect(parts.input.resume).not.toHaveBeenCalled();

  for (let match = 1; match <= 2; match++) {
    room.update(state('playing', true));
    room.update(state('playing', true));
    expect(room.isPlaying).toBe(true);
    expect(parts.menu.isVisible).toBe(false);
    expect(parts.leaveButton.isVisible).toBe(true);
    expect(parts.view.join).toHaveBeenCalledTimes(match);
    expect(parts.input.resume).toHaveBeenCalledTimes(match);
    expect(parts.screen.follow).toHaveBeenLastCalledWith('1');

    room.update(state('lobby', false));
    expect(room.isPlaying).toBe(false);
    expect(parts.menu.isVisible).toBe(true);
    expect(parts.leaveButton.isVisible).toBe(false);
    expect(parts.screen.follow).toHaveBeenLastCalledWith(null);
  }
});

test('who arrives during a match stays in the menu until they are ready', () => {
  const { parts, room } = createParts();
  room.join('1');
  room.update(state('playing', false));
  expect(room.isPlaying).toBe(false);
  expect(parts.menu.isVisible).toBe(true);
});

test('the table is only there during a match and disappears with it', () => {
  const { parts, room } = createParts();
  room.join('1');
  room.update(state('lobby', false));
  room.holdTable(true);
  expect(parts.scoreboard.isVisible).toBe(false);
  room.update(state('playing', true));
  room.holdTable(true);
  expect(parts.scoreboard.isVisible).toBe(true);
  room.update(state('lobby', false));
  expect(parts.scoreboard.isVisible).toBe(false);
});

test('the names of everybody in the room are known before the match is shown', () => {
  const { parts, room } = createParts();
  parts.view.join.mockImplementation(() => expect(parts.screen.setNames).toHaveBeenCalled());
  const playing = state('playing', true);
  room.join('1');
  room.update(playing);
  expect(parts.view.join).toHaveBeenCalled();
  expect(parts.screen.setNames).toHaveBeenLastCalledWith(playing.members);
});

test('the host can keep the table open to throw somebody out, and nobody else', () => {
  const { parts, room } = createParts();
  const asHost = { hostId: '1' };
  room.join('1');
  room.update(state('lobby', false, asHost));
  expect(parts.playersButton.isVisible).toBe(false);
  room.update(state('playing', true, asHost));
  expect(parts.playersButton.isVisible).toBe(true);
  room.togglePinnedTable();
  room.update(state('playing', true, asHost));
  expect(parts.scoreboard.isVisible).toBe(true);
  // The key for the table does not close it.
  room.holdTable(true);
  room.holdTable(false);
  expect(parts.scoreboard.isVisible).toBe(true);
  room.update(state('playing', true));
  expect(parts.playersButton.isVisible).toBe(false);
  expect(parts.scoreboard.isVisible).toBe(false);
});

test('the clock of the match is on the screen', () => {
  const { parts, room } = createParts();
  room.join('1');
  room.update(state('playing', true, { timeLeft: 125 }));
  expect(parts.screen.showTime).toHaveBeenLastCalledWith(125);
  room.update(state('lobby', false));
  expect(parts.screen.showTime).toHaveBeenLastCalledWith(null);
});

test('the host changes the settings, as long as nobody would lose their place', () => {
  const { parts, room } = createParts();
  const onConfirm = vi.fn();
  room.editSettings(onConfirm);
  expect(parts.dialog.open).not.toHaveBeenCalled();
  room.join('1');
  const members = ['1', '2'].map((id): RoomMember => ({ id, name: id, team: 'home', isReady: false, ping: null }));
  const settings = roomSettings({ name: 'Ev' });
  room.update(state('lobby', false, { hostId: '1', members, settings }));
  parts.dialog.close.mockClear();
  room.editSettings(onConfirm);
  const request = parts.dialog.open.mock.lastCall![0];
  expect(request).toMatchObject({ settings, onConfirm });
  expect([1, 2, 3].map((playersPerTeam) => request.isPossible({ playersPerTeam }))).toEqual([false, true, true]);
  // Reports come every second and must not close what the host is working on.
  room.update(state('lobby', false, { hostId: '1', members, settings }));
  expect(parts.dialog.close).not.toHaveBeenCalled();
  room.update(state('lobby', false, { members }));
  expect(parts.dialog.close).toHaveBeenCalled();
});

test('without a connection there is neither menu nor match', () => {
  const { parts, room } = createParts();
  room.join('1');
  room.update(state('playing', true));
  room.leave();
  expect(room.isPlaying).toBe(false);
  expect(parts.menu.isVisible).toBe(false);
  room.join('2');
  room.update(state('playing', true));
  expect(parts.menu.isVisible).toBe(false);
  expect(room.isPlaying).toBe(false);
});
