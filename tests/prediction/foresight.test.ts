import { expect, test } from 'vitest';
import { Foresight } from '../../src/prediction/Foresight';
import { ZERO, vec3, type Vec3 } from '../../src/shared/math';
import { footballerSkeleton } from '../../src/simulation/ragdoll/footballerSkeleton';
import { PART_NAMES } from '../../src/simulation/ragdoll/SkeletonDefinition';
import type { CharacterSnapshot } from '../../src/simulation/SimulationSnapshot';
import { characterAt, snapshotAt } from '../support/snapshots';

const TICK = 1 / 60;

/** Watches somebody called `other` for so many ticks, next to `me`, who stands at 0. */
const follow = (at: (seconds: number) => CharacterSnapshot, ticks = 12): Foresight => {
  const foresight = new Foresight(TICK, footballerSkeleton);
  for (let tick = 0; tick <= ticks; tick++) foresight.learn(snapshotAt(tick, 0, [characterAt('me', 0), at(tick * TICK)]));
  return foresight;
};

/** The other one runs from `start` along the x axis with `speed`. */
const watch = (start: number, speed: number): Foresight =>
  follow((seconds) => characterAt('other', start + speed * seconds));

/** With all parts of the body, each at its own place. */
const withParts = (placeOf: (part: string) => Vec3): CharacterSnapshot => {
  const character = characterAt('other', 0);
  return { ...character, parts: PART_NAMES.map((name) => ({ ...character.parts[0]!, position: placeOf(name) })) };
};

test('the speed of a player is known from the last messages', () => {
  const foresight = watch(4, -6);
  expect(foresight.velocityOf('other').x).toBeCloseTo(-6);
  expect(foresight.velocityOf('me')).toEqual(ZERO);
  expect(foresight.velocityOf('nobody')).toEqual(ZERO);
});

test('everybody is expected to run on as they did', () => {
  const expected = watch(4, -6).motionsIn(0.1);
  // After 12 ticks the other one is at 2.8.
  expect(expected.get('other')!.position.x).toBeCloseTo(2.2);
  expect(expected.get('other')!.velocity.x).toBeCloseTo(-6);
  expect(expected.get('me')).toEqual({ position: ZERO, velocity: ZERO });
  expect(expected.has('nobody')).toBe(false);
});

test('places are on the ground, no matter how high somebody jumps', () => {
  const foresight = new Foresight(TICK, footballerSkeleton);
  const jumping = characterAt('me', 1);
  const parts = jumping.parts.map((part) => ({ ...part, position: vec3(part.position.x, 1.7, part.position.z) }));
  foresight.learn(snapshotAt(1, 0, [{ ...jumping, parts }]));
  expect(foresight.motionsIn(0.1).get('me')!.position).toEqual(vec3(1, 0, 0));
});

test('who speeds up is expected to go on with it, but not for long', () => {
  // At the end of the 0.2 seconds the speed is 4 m/s.
  const foresight = follow((seconds) => characterAt('other', (20 * seconds ** 2) / 2));
  const { position, velocity } = foresight.motionsIn(0.1).get('other')!;
  const evenly = 0.4 + 4 * 0.1;
  expect(position.x).toBeGreaterThan(evenly);
  expect(position.x).toBeLessThan((20 * 0.3 ** 2) / 2);
  expect(velocity.x).toBeGreaterThan(4.5);
  expect(foresight.motionsIn(0.3).get('other')!.velocity.x).toBeCloseTo(velocity.x);
});

test('swinging hips and feet do not count as running', () => {
  const foresight = follow((seconds) => {
    const swing = Math.sin(seconds * 12);
    return withParts((part) => vec3(part === 'footL' ? swing : part === 'footR' ? -swing : 0, 0, 0));
  });
  expect(foresight.velocityOf('other').x).toBeCloseTo(0);
});

test('nobody is expected to run straight on for long', () => {
  const foresight = watch(4, -6);
  const [soon, late] = [0.5, 5].map((seconds) => foresight.motionsIn(seconds).get('other')!);
  expect(late!.position.x).toBeCloseTo(soon!.position.x);
  expect(late!.velocity).toEqual(ZERO);
});

test('after a kick-off nobody is expected to be anywhere', () => {
  const foresight = watch(4, -6);
  foresight.clear();
  expect(foresight.newest).toEqual([]);
  expect(foresight.motionsIn(0.1).size).toBe(0);
  // Who has been put back to their place has not run there.
  foresight.learn(snapshotAt(13, 1, [characterAt('other', 9)]));
  expect(foresight.velocityOf('other')).toEqual(ZERO);
});
