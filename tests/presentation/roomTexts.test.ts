import { expect, test } from 'vitest';
import { pingText, statusOf, titleOf } from '../../src/presentation/ui/room/roomTexts';
import type { RoomMember, RoomState } from '../../src/room/RoomState';

const member = (name: string, changes: Partial<RoomMember> = {}): RoomMember => ({
  id: name,
  name,
  team: null,
  isReady: false,
  ping: null,
  ...changes,
});
const lobby = (...members: readonly RoomMember[]): RoomState => ({ phase: 'lobby', members, lastScore: null });

test('the title tells who has won, with the higher score first', () => {
  expect(titleOf(lobby())).toBe('Takımını seç');
  expect(titleOf({ ...lobby(), lastScore: { home: 10, away: 7 } })).toBe('Kırmızı takım kazandı: 10 – 7');
  expect(titleOf({ ...lobby(), lastScore: { home: 3, away: 10 } })).toBe('Sarı takım kazandı: 10 – 3');
});

test('the menu names everybody the match is waiting for', () => {
  const ali = member('Ali', { team: 'home', isReady: true });
  const veli = member('Veli', { team: 'away' });
  const can = member('Can');
  expect(statusOf(lobby(can), can)).toContain('takıma katıl');
  expect(statusOf(lobby(ali), ali)).toContain('İki takımda');
  expect(statusOf(lobby(ali, veli, can), ali)).toBe('Takım seçmesi bekleniyor: Can');
  expect(statusOf(lobby(ali, veli), ali)).toBe('Hazır vermesi bekleniyor: Veli');
  expect(statusOf(lobby(ali, veli), veli)).toContain('Herkes hazır');
  expect(statusOf({ ...lobby(ali, veli), phase: 'playing' }, veli)).toContain('maça girersin');
});

test('a ping that is not known yet is no zero', () => {
  expect(pingText(null)).toBe('–');
  expect(pingText(42)).toBe('42 ms');
});
