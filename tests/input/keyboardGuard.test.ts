import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { KeyboardMouseInput } from '../../src/input/KeyboardMouseInput';

type Listener = (event: object) => void;

let listeners: Map<string, Listener[]>;
const listen = (type: string, listener: Listener): void => void listeners.set(type, [...(listeners.get(type) ?? []), listener]);

/** Returns whether the page has kept the browser from reacting. */
const fire = (type: string, event: object = {}): boolean => {
  const preventDefault = vi.fn();
  listeners.get(type)?.forEach((listener) => listener({ repeat: false, preventDefault, ...event }));
  return preventDefault.mock.calls.length > 0;
};

const requestFullscreen = vi.fn<() => Promise<void>>();
const lock = vi.fn<(codes: readonly string[]) => Promise<void>>();

beforeEach(() => {
  listeners = new Map();
  requestFullscreen.mockReset().mockResolvedValue();
  lock.mockReset().mockResolvedValue();
  const canvas = { addEventListener: listen } as unknown as HTMLCanvasElement;
  vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('HTMLInputElement', class {});
  vi.stubGlobal('document', { pointerLockElement: canvas, documentElement: { requestFullscreen } });
  vi.stubGlobal('navigator', { keyboard: { lock } });
  new KeyboardMouseInput(canvas, { KeyT: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

const pressCtrl = (): void => void fire('keydown', { code: 'ControlLeft', ctrlKey: true });

test('the first Ctrl goes to full screen, where Ctrl + W belongs to the game', async () => {
  pressCtrl();
  await vi.waitFor(() => expect(lock).toHaveBeenCalled());
  expect(lock.mock.calls[0]![0]).toContain('KeyW');
  // Whoever leaves the full screen on purpose is not sent back.
  pressCtrl();
  expect(requestFullscreen).toHaveBeenCalledTimes(1);
});

test('a refused full screen is tried again with the next press', async () => {
  requestFullscreen.mockRejectedValueOnce(new TypeError('not now'));
  pressCtrl();
  await vi.waitFor(() => {
    pressCtrl();
    expect(requestFullscreen).toHaveBeenCalledTimes(2);
  });
});

test('a browser that cannot hand over the keys stays in its window', () => {
  vi.stubGlobal('navigator', {});
  pressCtrl();
  expect(requestFullscreen).not.toHaveBeenCalled();
});

test('the tab asks before it closes, but only while Ctrl is held', () => {
  expect(fire('beforeunload')).toBe(false);
  pressCtrl();
  expect(fire('beforeunload')).toBe(true);
  expect(fire('wheel')).toBe(true);
  fire('keyup', { code: 'ControlLeft' });
  expect(fire('beforeunload')).toBe(false);
  expect(fire('wheel')).toBe(false);
});

test.each(['KeyR', 'KeyF', 'KeyE', 'KeyS', 'KeyD', 'KeyT'])('with Ctrl held, %s only means something to the game', (code) => {
  expect(fire('keydown', { code, ctrlKey: true })).toBe(true);
});

test('keys that the game does not use still work in the browser', () => {
  expect(fire('keydown', { code: 'KeyP', ctrlKey: true })).toBe(false);
  expect(fire('keydown', { code: 'KeyR', ctrlKey: false })).toBe(false);
});
