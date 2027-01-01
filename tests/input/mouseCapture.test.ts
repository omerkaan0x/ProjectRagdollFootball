import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MouseCapture } from '../../src/input/MouseCapture';

const page = {
  pointerLockElement: null as unknown,
  exitPointerLock: (): void => void (page.pointerLockElement = null),
};
let isRefusing = false;
let hasRawMovement = true;

const requestPointerLock = vi.fn(async (options?: PointerLockOptions): Promise<void> => {
  if (isRefusing) throw new Error('refused');
  if (options?.unadjustedMovement && !hasRawMovement) throw new DOMException('unsupported', 'NotSupportedError');
  page.pointerLockElement = canvas;
});
const canvas = { requestPointerLock } as unknown as HTMLCanvasElement;

const pass = (milliseconds = 0): Promise<unknown> => vi.advanceTimersByTimeAsync(milliseconds);

beforeEach(() => {
  vi.useFakeTimers();
  requestPointerLock.mockClear();
  page.pointerLockElement = null;
  isRefusing = false;
  hasRawMovement = true;
  vi.stubGlobal('document', page);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('the first click captures the mouse and the next one plays', async () => {
  const mouse = new MouseCapture(canvas);
  expect(mouse.isUsable).toBe(false);
  expect(mouse.handleClick()).toBe(false);
  await pass();
  expect(mouse.isActive).toBe(true);
  expect(mouse.handleClick()).toBe(true);
});

test('the movement comes straight from the mouse, so that putting the cursor back never turns the camera', async () => {
  const mouse = new MouseCapture(canvas);
  mouse.handleClick();
  await pass();
  expect(mouse.isActive).toBe(true);
  expect(requestPointerLock.mock.calls).toEqual([[{ unadjustedMovement: true }]]);
});

test('where raw movement does not exist, the mouse is captured without it', async () => {
  const mouse = new MouseCapture(canvas);
  hasRawMovement = false;
  mouse.handleClick();
  await pass();
  expect(mouse.isActive).toBe(true);
  expect(requestPointerLock).toHaveBeenLastCalledWith();
});

test('a key captures the mouse as well, so that the camera turns for whoever just starts to run', async () => {
  const mouse = new MouseCapture(canvas);
  mouse.handleKey();
  await pass();
  expect(mouse.isActive).toBe(true);
});

test('a refusal right after Esc is over after a moment, without another click', async () => {
  const mouse = new MouseCapture(canvas);
  mouse.handleClick();
  await pass();
  page.exitPointerLock();
  isRefusing = true;
  mouse.handleKey();
  await pass(1000);
  expect(mouse.isActive).toBe(false);
  // Until then the mouse turns the camera without the lock.
  expect(mouse.isUsable).toBe(true);
  isRefusing = false;
  await pass(300);
  expect(mouse.isActive).toBe(true);
});

test('where the browser never hands over the mouse, clicks play and the mouse still turns the camera', async () => {
  const mouse = new MouseCapture(canvas);
  isRefusing = true;
  mouse.handleClick();
  await pass(5000);
  expect(mouse.isActive).toBe(false);
  expect(mouse.isUsable).toBe(true);
  // Keys do not ask in vain for the rest of the match, but a click tries again.
  requestPointerLock.mockClear();
  mouse.handleKey();
  await pass(5000);
  expect(requestPointerLock).not.toHaveBeenCalled();
  isRefusing = false;
  expect(mouse.handleClick()).toBe(true);
  await pass();
  expect(mouse.isActive).toBe(true);
});

test('a request that is never answered does not stop the next one', async () => {
  const mouse = new MouseCapture(canvas);
  requestPointerLock.mockImplementationOnce(() => new Promise(() => {}));
  mouse.handleClick();
  await pass(1000);
  expect(mouse.isActive).toBe(true);
});

test('a menu that opens while the browser is still deciding keeps the mouse', async () => {
  const mouse = new MouseCapture(canvas);
  mouse.handleKey();
  mouse.release();
  await pass(5000);
  expect(mouse.isActive).toBe(false);
});

test('nobody takes the mouse back after a menu has opened', async () => {
  const mouse = new MouseCapture(canvas);
  isRefusing = true;
  mouse.handleClick();
  await pass(300);
  mouse.release();
  isRefusing = false;
  await pass(5000);
  expect(mouse.isActive).toBe(false);
});
