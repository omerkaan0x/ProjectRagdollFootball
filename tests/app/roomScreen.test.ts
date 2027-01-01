import { expect, test, vi } from 'vitest';
import { RoomScreen, type RoomScreenParts } from '../../src/app/RoomScreen';
import type { RoomMember, RoomPhase, RoomState } from '../../src/room/RoomState';

const createParts = () => {
  const parts = {
    screen: { follow: vi.fn(), setNames: vi.fn() },
    view: { join: vi.fn(), leave: vi.fn() },
    input: { pause: vi.fn(), resume: vi.fn() },
    menu: { isVisible: false, update: vi.fn() },
    scoreboard: { isVisible: false, update: vi.fn() },
  };
  return { parts, room: new RoomScreen(parts as unknown as RoomScreenParts) };
};

const state = (phase: RoomPhase, isReady: boolean): RoomState => {
  const own: RoomMember = { id: '1', name: 'Ali', team: 'home', isReady, ping: null };
  return { phase, members: [own], lastScore: null };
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
    expect(parts.view.join).toHaveBeenCalledTimes(match);
    expect(parts.input.resume).toHaveBeenCalledTimes(match);
    expect(parts.screen.follow).toHaveBeenLastCalledWith('1');

    room.update(state('lobby', false));
    expect(room.isPlaying).toBe(false);
    expect(parts.menu.isVisible).toBe(true);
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
  room.showScoreboard(true);
  expect(parts.scoreboard.isVisible).toBe(false);
  room.update(state('playing', true));
  room.showScoreboard(true);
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
