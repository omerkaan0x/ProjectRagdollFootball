import { expect, test } from 'vitest';
import { CommandSchedule } from '../../src/prediction/CommandSchedule';

const TICK = 1 / 60;

/** The server has carried out command `tick - 100` at every tick until `until`. */
const scheduleUntil = (until: number): CommandSchedule => {
  const schedule = new CommandSchedule(TICK);
  for (let tick = 101; tick <= until; tick++) schedule.learn(tick, tick - 100);
  return schedule;
};

test('before the server has had a command, nothing is known', () => {
  const schedule = new CommandSchedule(TICK);
  schedule.learn(7, 0);
  expect(schedule.answered).toBeNull();
  expect(schedule.secondsUntil(3)).toBe(0);
});

test('tells how long it takes until a command is carried out', () => {
  const schedule = scheduleUntil(160);
  expect(schedule.answered).toBe(60);
  expect(schedule.elapsed).toBeCloseTo(TICK);
  expect(schedule.secondsUntil(72)).toBeCloseTo(12 * TICK);
  expect(schedule.secondsUntil(50)).toBe(0);
});

test('while no new command arrives, the state belongs to the one that is missing', () => {
  const schedule = scheduleUntil(160);
  for (let tick = 161; tick <= 165; tick++) schedule.learn(tick, 60);
  expect(schedule.answered).toBe(65);
  // The server skips the commands that come too late, so the schedule stays the same.
  expect(schedule.secondsUntil(77)).toBeCloseTo(12 * TICK);
  schedule.learn(166, 66);
  expect(schedule.answered).toBe(66);
});

test('messages that got lost do not count as waiting', () => {
  const schedule = scheduleUntil(160);
  schedule.learn(164, 64);
  expect(schedule.answered).toBe(64);
  expect(schedule.elapsed).toBeCloseTo(4 * TICK);
});

test('a command that is skipped changes the schedule only if that lasts', () => {
  const schedule = scheduleUntil(160);
  schedule.learn(161, 62);
  expect(schedule.secondsUntil(74) / TICK).toBeCloseTo(13, 0);
  for (let tick = 162; tick <= 400; tick++) schedule.learn(tick, tick - 99);
  expect(schedule.secondsUntil(313) / TICK).toBeCloseTo(12, 1);
});

test('after a long break the new schedule counts at once', () => {
  const schedule = scheduleUntil(160);
  schedule.learn(161, 1061);
  expect(schedule.secondsUntil(1073)).toBeCloseTo(12 * TICK);
});
