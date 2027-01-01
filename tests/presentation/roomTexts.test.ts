import { expect, test } from 'vitest';
import { clockText, pingText, readinessOf, statusOf, titleOf } from '../../src/presentation/ui/room/roomTexts';
import type { RoomMember, RoomState } from '../../src/room/RoomState';
import { roomSettings } from '../support/roomSettings';

const member = (name: string, changes: Partial<RoomMember> = {}): RoomMember => ({
  id: name,
  name,
  team: null,
  isReady: false,
  ping: null,
  ...changes,
});
/** The first member is the host. */
const lobby = (...members: readonly RoomMember[]): RoomState => ({
  phase: 'lobby',
  members,
  hostId: members[0]?.id ?? null,
  settings: roomSettings(),
  timeLeft: null,
  lastScore: null,
});

test('the title tells who has won, with the higher score first', () => {
  expect(titleOf(lobby())).toBe('Takımını seç');
  expect(titleOf({ ...lobby(), lastScore: { home: 10, away: 7 } })).toBe('Kırmızı takım kazandı: 10 – 7');
  expect(titleOf({ ...lobby(), lastScore: { home: 3, away: 10 } })).toBe('Sarı takım kazandı: 10 – 3');
  expect(titleOf({ ...lobby(), lastScore: { home: 2, away: 2 } })).toBe('Berabere: 2 – 2');
  expect(titleOf({ ...lobby(), phase: 'playing' })).toBe('Maç sürüyor');
});

test('the menu names everybody the match is waiting for', () => {
  const ali = member('Ali', { team: 'home' });
  const veli = member('Veli', { team: 'away' });
  const can = member('Can');
  expect(statusOf(lobby(can), can)).toContain('takıma katıl');
  expect(statusOf(lobby(ali), ali)).toContain('İki takımda');
  expect(statusOf(lobby(ali, veli, can), ali)).toBe('Takım seçmesi bekleniyor: Can');
  expect(statusOf(lobby(ali, veli), ali)).toBe('Hazır vermesi bekleniyor: Veli');
  expect(statusOf(lobby(ali, veli), veli)).toBe("Hazır olunca Hazırım'a bas.");
  expect(statusOf({ ...lobby(ali, veli), phase: 'playing' }, veli)).toContain('maça girebilirsin');
});

test('when everybody is ready, the host can start and the others know whom they wait for', () => {
  const ali = member('Ali', { team: 'home' });
  const veli = member('Veli', { team: 'away', isReady: true });
  expect(statusOf(lobby(ali, veli), ali)).toBe('Herkes hazır. Maçı başlatabilirsin.');
  expect(statusOf(lobby(ali, veli), veli)).toBe('Herkes hazır. Maçı Ali başlatacak.');
});

test('the list tells who the host is and who is ready', () => {
  const ali = member('Ali', { team: 'home' });
  const veli = member('Veli', { team: 'away', isReady: true });
  const room = lobby(ali, veli);
  expect([ali, veli].map((each) => readinessOf(room, each).mark)).toEqual(['Oda sahibi', 'Hazır']);
  expect([ali, veli].map((each) => readinessOf({ ...room, phase: 'playing' }, each).mark)).toEqual(['Bekliyor', 'Oynuyor']);
});

test('the clock always shows two digits for the seconds', () => {
  expect([0, 9, 65, 600].map(clockText)).toEqual(['0:00', '0:09', '1:05', '10:00']);
});

test('a ping that is not known yet is no zero', () => {
  expect(pingText(null)).toBe('–');
  expect(pingText(42)).toBe('42 ms');
});
