import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { KeyboardMouseInput } from '../../src/input/KeyboardMouseInput';

type Listener = (event: object) => void;
const LEFT = { button: 0 };
const RIGHT = { button: 2 };

let listeners: Map<string, Listener[]>;
const listen = (type: string, listener: Listener): void => void listeners.set(type, [...(listeners.get(type) ?? []), listener]);
const fire = (type: string, event: object): void => listeners.get(type)?.forEach((listener) => listener(event));
const pressKey = (code: string): void => fire('keydown', { code, repeat: false, preventDefault: () => undefined });

const createInput = (shortcuts: Readonly<Record<string, () => void>> = {}): KeyboardMouseInput => {
  const canvas = { addEventListener: listen } as unknown as HTMLCanvasElement;
  vi.stubGlobal('document', { pointerLockElement: canvas, exitPointerLock: () => undefined });
  return new KeyboardMouseInput(canvas, shortcuts);
};

beforeEach(() => {
  listeners = new Map();
  vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('HTMLInputElement', class {});
});
afterEach(() => vi.unstubAllGlobals());

test('the left button shoots and the right one lobs, each until it is let go', () => {
  const input = createInput();
  fire('mousedown', RIGHT);
  expect(input.sample(0)).toMatchObject({ shoot: false, lob: true });
  fire('mouseup', LEFT);
  expect(input.sample(0)).toMatchObject({ shoot: false, lob: true });
  fire('mouseup', RIGHT);
  expect(input.sample(0)).toMatchObject({ shoot: false, lob: false });
  fire('mousedown', LEFT);
  expect(input.sample(0)).toMatchObject({ shoot: true, lob: false });
});

test('F heads for as long as it is held, G dives once per press', () => {
  const input = createInput();
  pressKey('KeyF');
  expect(input.sample(0)).toMatchObject({ head: true, shoot: false, dive: false });
  expect(input.sample(0).head).toBe(true);
  fire('keyup', { code: 'KeyF' });
  pressKey('KeyG');
  expect(input.sample(0)).toMatchObject({ head: false, dive: true });
  expect(input.sample(0).dive).toBe(false);
});

test('E slides once per press', () => {
  const input = createInput();
  pressKey('KeyE');
  expect(input.sample(0).slide).toBe(true);
  expect(input.sample(0).slide).toBe(false);
});

test('Q juggles for as long as it is held', () => {
  const input = createInput();
  pressKey('KeyQ');
  expect(input.sample(0).juggle).toBe(true);
  expect(input.sample(0).juggle).toBe(true);
  fire('keyup', { code: 'KeyQ' });
  expect(input.sample(0).juggle).toBe(false);
});

test('C and R do a skill once per press', () => {
  const input = createInput();
  pressKey('KeyC');
  expect(input.sample(0)).toMatchObject({ roulette: true, rainbow: false });
  pressKey('KeyR');
  expect(input.sample(0)).toMatchObject({ roulette: false, rainbow: true });
  expect(input.sample(0)).toMatchObject({ roulette: false, rainbow: false });
});

test('Ctrl keeps the stance for as long as it is held, V puts a foot out once per press', () => {
  const input = createInput();
  pressKey('ControlLeft');
  pressKey('KeyV');
  expect(input.sample(0)).toMatchObject({ defend: true, tackle: true });
  expect(input.sample(0)).toMatchObject({ defend: true, tackle: false });
  fire('keyup', { code: 'ControlLeft' });
  expect(input.sample(0).defend).toBe(false);
});

test('only the mouse turns the camera', () => {
  const input = createInput();
  for (const code of ['KeyZ', 'KeyX', 'KeyC', 'KeyE', 'KeyQ', 'KeyR']) pressKey(code);
  expect(input.consumeLook()).toEqual({ yaw: 0, pitch: 0 });
  fire('mousemove', { movementX: 40, movementY: 20 });
  const { yaw, pitch } = input.consumeLook();
  expect(yaw).toBeLessThan(0);
  expect(pitch).toBeGreaterThan(0);
  expect(input.consumeLook()).toEqual({ yaw: 0, pitch: 0 });
});

test('without the mouse the player is told, until a key or a click brings it back', async () => {
  const input = createInput();
  const canvas = document.pointerLockElement;
  expect(input.isMouseMissing).toBe(false);
  const page = { pointerLockElement: null as unknown };
  vi.stubGlobal('document', page);
  Object.assign(canvas!, { requestPointerLock: async () => void (page.pointerLockElement = canvas) });
  expect(input.isMouseMissing).toBe(true);
  fire('mousemove', { movementX: 40, movementY: 0 });
  expect(input.consumeLook().yaw).toBe(0);
  pressKey('KeyW');
  await vi.waitFor(() => expect(input.isMouseMissing).toBe(false));
  fire('mousemove', { movementX: 40, movementY: 0 });
  expect(input.consumeLook().yaw).toBeLessThan(0);
});

test('a shortcut runs once per press, with Ctrl as well, but not while a menu is open', () => {
  const toggleControls = vi.fn();
  const input = createInput({ KeyH: toggleControls });
  pressKey('KeyH');
  fire('keydown', { code: 'KeyH', repeat: true, preventDefault: () => undefined });
  expect(toggleControls).toHaveBeenCalledTimes(1);
  fire('keydown', { code: 'KeyH', repeat: false, ctrlKey: true, preventDefault: () => undefined });
  expect(toggleControls).toHaveBeenCalledTimes(2);
  input.pause();
  pressKey('KeyH');
  expect(toggleControls).toHaveBeenCalledTimes(2);
});

test('while a menu is open, neither button nor key reaches the player', () => {
  const input = createInput();
  input.pause();
  fire('mousedown', RIGHT);
  pressKey('KeyE');
  input.resume();
  expect(input.sample(0)).toMatchObject({ lob: false, slide: false });
});

const letGo = (code: string): void => fire('keyup', { code });

test('B held, the mouse moved and B let go picks an emote without turning the camera', () => {
  const input = createInput();
  expect(input.emoteChoice).toBeNull();
  pressKey('KeyB');
  expect(input.emoteChoice).toEqual({ selected: null });
  fire('mousemove', { movementX: 50, movementY: 4 });
  expect(input.emoteChoice).toEqual({ selected: 'backflip' });
  letGo('KeyB');
  expect(input.emoteChoice).toBeNull();
  expect(input.consumeLook().yaw + input.consumeLook().pitch).toBe(0);
  expect(input.sample(0).emote).toBe('backflip');
  expect(input.sample(0).emote).toBeNull();
});

test('after a tap on B, a number or a click picks an emote, and the click does not shoot', () => {
  const input = createInput();
  pressKey('KeyB');
  letGo('KeyB');
  pressKey('Digit3');
  expect(input.emoteChoice).toBeNull();
  expect(input.sample(0).emote).toBe('ropePull');
  pressKey('KeyB');
  letGo('KeyB');
  fire('mousemove', { movementX: -40, movementY: 0 });
  fire('mousedown', LEFT);
  expect(input.sample(0)).toMatchObject({ emote: 'shadowBoxing', shoot: false });
});

test('the player keeps running while the menu of emotes is open', () => {
  const input = createInput();
  pressKey('KeyW');
  pressKey('KeyB');
  expect(input.sample(0).move.z).toBe(1);
});

test('another menu or another window closes the menu of emotes', () => {
  const input = createInput();
  pressKey('KeyB');
  fire('blur', {});
  expect(input.emoteChoice).toBeNull();
  pressKey('KeyB');
  pressKey('Digit1');
  input.pause();
  input.resume();
  expect(input.sample(0).emote).toBeNull();
});

test('the right button does not open the menu of the browser', () => {
  createInput();
  const preventDefault = vi.fn();
  fire('contextmenu', { preventDefault });
  expect(preventDefault).toHaveBeenCalled();
});
