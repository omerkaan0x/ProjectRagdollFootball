import { expect, test } from 'vitest';
import { glide, loop } from '../../src/shared/keyPoses';

const KEYS = [
  { at: 0, pose: { knee: 10, hip: 0 } },
  { at: 1, pose: { knee: 50, hip: 5 } },
  { at: 3, pose: { knee: 20, hip: 9 } },
];

test('a glide meets every key pose at its time and stays at the ends', () => {
  for (const { at, pose } of KEYS) expect(glide(KEYS, at)).toEqual(pose);
  expect(glide(KEYS, -1)).toEqual(KEYS[0]!.pose);
  expect(glide(KEYS, 7)).toEqual(KEYS[2]!.pose);
});

test('a glide does not stop at a key pose on its way', () => {
  const speed = (time: number): number => (glide(KEYS, time + 0.001).hip - glide(KEYS, time - 0.001).hip) / 0.002;
  expect(speed(1)).toBeCloseTo(3, 1);
  expect(speed(0.999)).toBeCloseTo(speed(1.001), 1);
});

test('a loop closes without a jump and without a stop, also before its first round', () => {
  const keys = [0, 10, 3, -10].map((height, index) => ({ at: index * 0.5, pose: { height } }));
  const heightAt = (time: number): number => loop(keys, 2, time).height;
  for (const { at, pose } of keys) expect(heightAt(at)).toBeCloseTo(pose.height);
  expect(heightAt(1.9999)).toBeCloseTo(heightAt(2.0001), 1);
  expect((heightAt(2.01) - heightAt(1.99)) / 0.02).toBeCloseTo(20, 0);
  expect(heightAt(-0.5)).toBeCloseTo(-10);
  expect(heightAt(14.5)).toBeCloseTo(10);
});
