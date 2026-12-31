import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MouseCapture } from '../../src/input/MouseCapture';

const page: { pointerLockElement: unknown } = { pointerLockElement: null };
let isRefusing = false;

const canvas = {
  requestPointerLock: async (): Promise<void> => {
    if (isRefusing) throw new Error('refused');
    page.pointerLockElement = canvas;
  },
} as unknown as HTMLCanvasElement;

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => {
  page.pointerLockElement = null;
  isRefusing = false;
  vi.stubGlobal('document', page);
});
afterEach(() => vi.unstubAllGlobals());

test('the first click captures the mouse and the next one plays', async () => {
  const mouse = new MouseCapture(canvas);
  expect(mouse.handleClick()).toBe(false);
  await settle();
  expect(mouse.isActive).toBe(true);
  expect(mouse.handleClick()).toBe(true);
});

test('clicks still play when the browser refuses, and the capture is tried again', async () => {
  const mouse = new MouseCapture(canvas);
  isRefusing = true;
  mouse.handleClick();
  await settle();
  expect(mouse.isActive).toBe(false);
  isRefusing = false;
  expect(mouse.handleClick()).toBe(true);
  await settle();
  expect(mouse.isActive).toBe(true);
});
