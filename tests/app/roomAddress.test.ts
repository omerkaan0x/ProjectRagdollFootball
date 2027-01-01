import { expect, test } from 'vitest';
import { RoomAddress } from '../../src/app/RoomAddress';

const open = (href: string) => {
  const page = {
    location: new URL(href),
    history: { replaceState: (_state: unknown, _title: string, target: string) => (page.location = new URL(target, page.location)) },
  };
  return { page, address: new RoomAddress(page as unknown as Window) };
};

test('the address of the page names the room', () => {
  expect(open('https://oyun.test/?online&oda=k7qf').address.room).toBe('K7QF');
  expect(open('https://oyun.test/?online').address.room).toBeNull();
  expect(open('https://oyun.test/?online&oda=%3Cb%3E').address.room).toBeNull();
});

test('going from room to room changes only that part of the address', () => {
  const { page, address } = open('https://oyun.test/alt/?online');
  address.room = 'K7QF';
  expect(page.location.href).toBe('https://oyun.test/alt/?online&oda=K7QF');
  expect(address.room).toBe('K7QF');
  address.room = null;
  expect(page.location.href).toBe('https://oyun.test/alt/?online');
});

test('the invitation leads to the same page and room', () => {
  expect(open('https://oyun.test/?online&oda=K7QF').address.invitation).toBe('https://oyun.test/?online&oda=K7QF');
});

test('the host plays on a local address but invites with the public one', () => {
  const { page, address } = open('http://localhost:4173/?online&davet=https://ornek.trycloudflare.com');
  address.room = 'K7QF';
  expect(address.invitation).toBe('https://ornek.trycloudflare.com/?online&oda=K7QF');
  // Still there after reloading the page.
  expect(open(page.location.href).address.invitation).toBe(address.invitation);
});

test('nobody else can turn invitations to another page', () => {
  const { address } = open('https://oyun.test/?online&oda=K7QF&davet=https://tuzak.test');
  expect(address.invitation).toBe('https://oyun.test/?online&oda=K7QF');
});
