import { expect, test } from 'vitest';
import { decodeUpdate, encodeUpdate } from '../../src/network/codec/matchUpdate';

test.each([0, 1, 70_000, 0xffffffff])('command %i is acknowledged together with the snapshot', (acknowledged) => {
  const snapshot = new Uint8Array([7, 0, 255]);
  expect(decodeUpdate(encodeUpdate({ acknowledged, snapshot }))).toEqual({ acknowledged, snapshot });
});
