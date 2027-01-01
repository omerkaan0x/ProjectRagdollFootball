import { expect, test } from 'vitest';
import { PredictionHistory, type PredictionRecord } from '../../src/prediction/PredictionHistory';
import { Tracked } from '../../src/prediction/Tracked';
import { ZERO, vec3 } from '../../src/shared/math';

const recordOf = (sequence: number): PredictionRecord => {
  const nothing = { value: ZERO, corrections: ZERO };
  return { sequence, player: nothing, stride: { value: 0, corrections: 0 }, isControllable: true, ball: nothing, ballVelocity: nothing, ballSpin: nothing };
};

test('a correction also counts for predictions from before it', () => {
  const tracked = new Tracked();
  tracked.correct(vec3(5, 0, 0));
  const early = tracked.record(vec3(1, 0, 0));
  tracked.correct(vec3(0, 0, 2));
  const late = tracked.record(vec3(1, 0, 3));
  expect(tracked.read(early)).toEqual(vec3(1, 0, 2));
  expect(tracked.read(late)).toEqual(vec3(1, 0, 3));
});

test('the history finds the prediction for an answer and forgets what came before', () => {
  const history = new PredictionHistory();
  [4, 5, 6].forEach((sequence) => history.add(recordOf(sequence)));
  expect(history.recall(3)).toBeNull();
  expect(history.recall(5)?.sequence).toBe(5);
  expect(history.recall(5)?.sequence).toBe(5);
  expect(history.recall(4)).toBeNull();
  history.clear();
  expect(history.recall(6)).toBeNull();
});
