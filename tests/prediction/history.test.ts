import { expect, test } from 'vitest';
import { History } from '../../src/prediction/History';

const historyOf = (sequences: readonly number[]): History<number> => {
  const history = new History<number>();
  sequences.forEach((sequence) => history.add(sequence, sequence * 10));
  return history;
};

test('the history finds what was predicted for a command', () => {
  const history = historyOf([4, 5, 6]);
  expect(history.recall(3)).toBeNull();
  expect(history.recall(5)).toBe(50);
  expect(history.recall(5)).toBe(50);
  history.clear();
  expect(history.recall(6)).toBeNull();
});

test('a correction also counts for everything that was predicted before it', () => {
  const history = historyOf([4, 5, 6]);
  history.rewrite((value, sequence) => (sequence < 5 ? value : value + 1));
  expect([4, 5, 6].map((sequence) => history.recall(sequence))).toEqual([40, 51, 61]);
});

test('what no answer can ask for any more is forgotten', () => {
  const history = historyOf(Array.from({ length: 300 }, (_, sequence) => sequence));
  expect(history.recall(100)).toBeNull();
  expect(history.recall(299)).toBe(2990);
});
