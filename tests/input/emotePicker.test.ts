import { expect, test } from 'vitest';
import { EMOTE_KEY, EmotePicker } from '../../src/input/EmotePicker';
import { EMOTE_NAMES } from '../../src/simulation/character/emotes/Emote';

const openPicker = (): EmotePicker => {
  const picker = new EmotePicker();
  picker.press(EMOTE_KEY);
  return picker;
};

test.each([
  ['up', 0, -40, 0],
  ['right', 40, 0, 1],
  ['down', 0, 40, 2],
  ['left', -40, 0, 3],
  ['almost up, from the left', -10, -40, 0],
])('the mouse points %s', (_name, x, y, index) => {
  const picker = openPicker();
  picker.point(x, y);
  expect(picker.choice).toEqual({ selected: EMOTE_NAMES[index] });
});

test('a mouse that has hardly moved points at nothing, and one that went too far comes back at once', () => {
  const picker = openPicker();
  picker.point(5, 5);
  expect(picker.choice).toEqual({ selected: null });
  picker.point(5000, 0);
  picker.point(-120, 0);
  expect(picker.choice).toEqual({ selected: 'shadowBoxing' });
});

test('B again closes the menu, and picks what the mouse points at', () => {
  const picker = openPicker();
  picker.release(EMOTE_KEY);
  picker.press(EMOTE_KEY);
  expect(picker.choice).toBeNull();
  expect(picker.take()).toBeNull();
  picker.press(EMOTE_KEY);
  picker.release(EMOTE_KEY);
  picker.point(0, -50);
  picker.press(EMOTE_KEY);
  expect(picker.take()).toBe('worm');
});

test('every opening starts in the middle', () => {
  const picker = openPicker();
  picker.point(0, -50);
  picker.close();
  picker.press(EMOTE_KEY);
  expect(picker.choice).toEqual({ selected: null });
});

test('numbers belong to the menu only while it is open', () => {
  const picker = new EmotePicker();
  expect(picker.press('Digit1')).toBe(false);
  expect(picker.take()).toBeNull();
  picker.press(EMOTE_KEY);
  expect(picker.press('Digit5')).toBe(false);
  expect(picker.press('Numpad4')).toBe(true);
  expect(picker.take()).toBe('shadowBoxing');
});
