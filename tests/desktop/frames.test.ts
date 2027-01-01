import { expect, test } from 'vitest';
import { decodeFrame, encodeFrame, isReliable, type Frame } from '../../src/desktop/peer/frames';

const LINK = 0xfedcba98;

test.each<Frame>([
  { kind: 'hello', link: LINK },
  { kind: 'welcome', link: LINK },
  { kind: 'alive', link: 0 },
  { kind: 'bye', link: LINK },
  { kind: 'text', link: LINK, text: 'Şut çek, "Ömer"!' },
  { kind: 'text', link: LINK, text: '' },
  { kind: 'bytes', link: LINK, sequence: 70_000, bytes: new Uint8Array([0, 1, 255]) },
])('a $kind arrives as it was sent', (frame) => {
  expect(decodeFrame(encodeFrame(frame))).toEqual(frame);
});

test('only snapshots may get lost', () => {
  expect(isReliable({ kind: 'bytes', link: LINK, sequence: 0, bytes: new Uint8Array() })).toBe(false);
  expect(isReliable({ kind: 'text', link: LINK, text: '' })).toBe(true);
});

test('what nobody of ours has sent is no frame', () => {
  const snapshot = encodeFrame({ kind: 'bytes', link: LINK, sequence: 1, bytes: new Uint8Array() });
  for (const bytes of [[], [0], [0, 1, 2, 3], [99, 0, 0, 0, 0], [...snapshot.subarray(0, -1)]])
    expect(decodeFrame(new Uint8Array(bytes))).toBeNull();
});
