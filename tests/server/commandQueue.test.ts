import { expect, test } from 'vitest';
import { vec3 } from '../../src/shared/math';
import { CommandQueue } from '../../src/server/CommandQueue';
import { IDLE_COMMAND, type PlayerCommand } from '../../src/simulation/PlayerCommand';

const command = (changes: Partial<PlayerCommand> = {}): PlayerCommand => ({ ...IDLE_COMMAND, ...changes });

/** A queue whose commands can be told apart by their aim. */
const createQueue = (maxTicksWithoutInput = 10) => {
  const queue = new CommandQueue(maxTicksWithoutInput);
  let sequence = 0;
  const push = (count: number, changes: Partial<PlayerCommand> = {}): void => {
    for (let i = 0; i < count; i++) queue.push(++sequence, command({ aimYaw: sequence, ...changes }));
  };
  const take = (count: number): number[] => Array.from({ length: count }, () => queue.next().aimYaw);
  return { queue, push, take };
};

test('commands that arrive together are carried out one after the other', () => {
  const { queue, push, take } = createQueue();
  push(3);
  expect(take(2)).toEqual([1, 2]);
  expect(queue.acknowledged).toBe(2);
  expect(take(1)).toEqual([3]);
  expect(queue.acknowledged).toBe(3);
});

test('without a new command the player keeps going but does not jump or slide again', () => {
  const { queue, push } = createQueue();
  push(1, { move: vec3(0, 0, 1), jump: true, slide: true, shoot: true, lob: true, head: true });
  expect(queue.next()).toMatchObject({ jump: true, slide: true });
  expect(queue.next()).toMatchObject({ jump: false, slide: false, shoot: true, lob: true, head: true });
  expect(queue.acknowledged).toBe(1);
});

test('a skill is done once per press, and juggling goes on for as long as the key is held', () => {
  const { queue, push } = createQueue();
  push(1, { juggle: true, roulette: true, rainbow: true });
  expect(queue.next()).toMatchObject({ juggle: true, roulette: true, rainbow: true });
  expect(queue.next()).toMatchObject({ juggle: true, roulette: false, rainbow: false });
});

test('an emote starts once, also when late commands are skipped, and the last one counts', () => {
  const { queue, push } = createQueue();
  push(1, { emote: 'worm' });
  expect(queue.next().emote).toBe('worm');
  for (let i = 0; i < 5; i++) expect(queue.next().emote).toBeNull();
  push(1, { emote: 'worm' });
  push(1, { emote: 'shadowBoxing' });
  push(3);
  expect(queue.next().emote).toBe('shadowBoxing');
  expect(queue.next().emote).toBeNull();
});

test('a foot goes out once per press, and the stance lasts for as long as the key is held', () => {
  const { queue, push } = createQueue();
  push(1, { defend: true, tackle: true });
  expect(queue.next()).toMatchObject({ defend: true, tackle: true });
  expect(queue.next()).toMatchObject({ defend: true, tackle: false });
});

test('a strike is reported once, also when late commands are skipped', () => {
  const { queue, push } = createQueue();
  push(1, { shoot: true, hasHitBall: true });
  expect(queue.next().hasHitBall).toBe(true);
  for (let i = 0; i < 5; i++) expect(queue.next().hasHitBall).toBe(false);
  push(1, { hasHitBall: true });
  push(4);
  expect(queue.next().hasHitBall).toBe(true);
  expect(queue.next().hasHitBall).toBe(false);
});

test('a player whose input stops coming stands still', () => {
  const { queue, push } = createQueue(3);
  push(1, { move: vec3(0, 0, 1), aimYaw: 2 });
  for (let i = 0; i < 4; i++) expect(queue.next().move.z).toBe(1);
  expect(queue.next()).toEqual(command({ aimYaw: 2 }));
  push(1, { move: vec3(1, 0, 0) });
  expect(queue.next().move.x).toBe(1);
});

test('late commands are skipped without losing a short press, and one stays as a reserve', () => {
  const { queue, push } = createQueue();
  push(1);
  for (let i = 0; i < 5; i++) queue.next();
  push(1, { jump: true, slide: true, lob: true, head: true, juggle: true, tackle: true, roulette: true, rainbow: true });
  push(4);
  const pressed = { tackle: true, jump: true, slide: true, lob: true, head: true, juggle: true, roulette: true, rainbow: true };
  const released = { tackle: false, jump: false, slide: false, lob: false, head: false, juggle: false, roulette: false, rainbow: false };
  expect(queue.next()).toMatchObject({ ...pressed, aimYaw: 5 });
  expect(queue.next()).toMatchObject({ ...released, aimYaw: 6 });
});

test('a queue that is longer than necessary becomes shorter again', () => {
  const { queue, push } = createQueue();
  push(8);
  let sent = 8;
  for (let tick = 0; tick < 600; tick++) {
    push(1);
    sent++;
    queue.next();
  }
  expect(sent - queue.acknowledged).toBeLessThanOrEqual(2);
});

test('after an interruption the backlog is gone within two seconds', () => {
  const { queue, push } = createQueue();
  push(20);
  for (let tick = 0; tick < 120; tick++) {
    push(1);
    queue.next();
  }
  expect(140 - queue.acknowledged).toBeLessThanOrEqual(3);
});

test('a client that sends far too much cannot fill the memory or run faster', () => {
  const { queue, push } = createQueue();
  push(5000);
  const before = queue.acknowledged;
  queue.next();
  expect(before).toBe(4960);
  expect(queue.acknowledged - before).toBe(1);
});
