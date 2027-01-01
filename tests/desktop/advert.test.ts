import { expect, test } from 'vitest';
import { readAdvert, writeAdvert, type RoomAdvert } from '../../src/desktop/rooms/advert';
import { roomSettings } from '../support/roomSettings';

const advert: RoomAdvert = {
  build: '0b69855d703a',
  room: { code: 'K7PX', players: 2, phase: 'playing', settings: roomSettings({ name: "Şükrü'nün odası" }) },
};

test('what a lobby says about its room can be read by others', () => {
  const description = writeAdvert(advert);
  expect(readAdvert((key) => description[key] ?? '')).toEqual(advert);
});

test('a lobby that says nothing, or something else, has no room', () => {
  expect(readAdvert(() => '')).toBeNull();
  expect(readAdvert(() => 'ragdoll-football')).toBeNull();
});
