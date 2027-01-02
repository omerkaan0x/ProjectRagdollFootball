import { Matrix4 } from 'three';
import { expect, test } from 'vitest';
import { GrassSprayView } from '../../src/presentation/views/GrassSprayView';
import { vec3 } from '../../src/shared/math';
import { PART_NAMES } from '../../src/simulation/ragdoll/SkeletonDefinition';
import type { CharacterSnapshot } from '../../src/simulation/SimulationSnapshot';
import { characterAt, snapshotAt } from '../support/snapshots';

/** With all parts close to the ground. */
const lying = (x: number, state: CharacterSnapshot['state']): CharacterSnapshot => {
  const character = characterAt('me', x);
  return { ...character, state, parts: PART_NAMES.map(() => ({ ...character.parts[0]!, position: vec3(x, 0.1, 0) })) };
};

/** Moves somebody by 10 cm with every tick. */
const move = (view: GrassSprayView, state: CharacterSnapshot['state'], from: number, ticks: number): void => {
  for (let tick = from; tick < from + ticks; tick++) view.update(snapshotAt(tick, 0, [lying(tick * 0.1, state)]));
};

const flyingBlades = (view: GrassSprayView): number => {
  const matrix = new Matrix4();
  return Array.from({ length: view.count }, (_, index) => {
    view.getMatrixAt(index, matrix);
    return matrix.determinant();
  }).filter((size) => size > 0).length;
};

test('grass is only drawn while some of it flies', () => {
  const view = new GrassSprayView();
  move(view, 'balanced', 1, 20);
  expect(view.visible).toBe(false);
  move(view, 'sliding', 21, 20);
  expect(view.visible).toBe(true);
  expect(flyingBlades(view)).toBeGreaterThan(20);
  move(view, 'balanced', 41, 60);
  expect(view.visible).toBe(false);
});

test('grass from the last match is not drawn in the next one', () => {
  const view = new GrassSprayView();
  move(view, 'sliding', 500, 20);
  move(view, 'balanced', 1, 1);
  expect(view.visible).toBe(false);
});
