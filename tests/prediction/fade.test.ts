import { expect, test } from 'vitest';
import { Fade } from '../../src/prediction/Fade';

test('a look changes at the same pace in both directions and never goes too far', () => {
  const fade = new Fade(0.5);
  fade.advance(true, 0.2);
  expect(fade.share).toBeCloseTo(0.4);
  fade.advance(true, 1);
  expect(fade.share).toBe(1);
  fade.advance(false, 0.1);
  expect(fade.share).toBeCloseTo(0.8);
  fade.advance(false, 1);
  expect(fade.share).toBe(0);
  fade.advance(true, 0.25);
  fade.reset();
  expect(fade.share).toBe(0);
});
