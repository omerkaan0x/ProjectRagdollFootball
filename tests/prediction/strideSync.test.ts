import { expect, test } from 'vitest';
import { StrideSync } from '../../src/prediction/StrideSync';

test('a stride catches up in small steps and then stays as it is', () => {
  const sync = new StrideSync();
  sync.compare(0.3, 0.1);
  const steps = [0, 1, 2, 3].map(() => sync.catchUp(0.08));
  expect(steps[0]).toBeCloseTo(0.08);
  expect(steps.reduce((sum, step) => sum + step, 0)).toBeCloseTo(0.2);
  expect(steps[3]).toBe(0);
});

test('a stride goes the shorter way round', () => {
  const sync = new StrideSync();
  sync.compare(0.05, 0.95);
  expect(sync.catchUp(1)).toBeCloseTo(0.1);
  sync.compare(0.95, 0.05);
  expect(sync.catchUp(1)).toBeCloseTo(-0.1);
});
