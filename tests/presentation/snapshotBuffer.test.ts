import { expect, test } from 'vitest';
import { createPlaybackTuning } from '../../src/config/PlaybackTuning';
import { PlaybackClock } from '../../src/presentation/playback/PlaybackClock';
import { SnapshotBuffer } from '../../src/presentation/playback/SnapshotBuffer';
import { characterAt, snapshotAt } from '../support/snapshots';

const TICK = 1 / 60;
/** A steady connection is shown one snapshot late. */
const DELAY = 2 * TICK;

const createBuffer = (): SnapshotBuffer =>
  new SnapshotBuffer(TICK, new PlaybackClock(createPlaybackTuning()));

/** Every second tick, with a ball that rolls at 3 m/s. */
const rolling = (index: number) => snapshotAt(index * 2, index * 2 * TICK * 3);

test('shows the match smoothly although messages arrive at uneven times', () => {
  const buffer = createBuffer();
  const arrivals = Array.from({ length: 90 }, (_, index) => ({
    snapshot: rolling(index),
    time: 100 + index * 2 * TICK + ((index * 7) % 5) * 0.008,
  }));
  const speeds: number[] = [];
  let previous: number | null = null;
  for (let time = 100; time < 102.8; time += TICK) {
    while (arrivals[0] && arrivals[0].time <= time) buffer.push(arrivals.shift()!.snapshot, time);
    const x = buffer.sample(time)?.ball.position.x ?? null;
    if (time > 100.5 && x !== null && previous !== null) speeds.push((x - previous) / TICK);
    previous = x;
  }
  expect(Math.min(...speeds)).toBeGreaterThan(2.5);
  expect(Math.max(...speeds)).toBeLessThan(3.5);
});

test('waits at the newest state when nothing arrives any more', () => {
  const buffer = createBuffer();
  for (let i = 0; i < 5; i++) buffer.push(rolling(i), i * 2 * TICK);
  expect(buffer.sample(5)!.tick).toBe(8);
  expect(buffer.sample(5)!.ball.position.x).toBeCloseTo(rolling(4).ball.position.x);
});

test('continues after a long pause of the server', () => {
  const buffer = createBuffer();
  for (let i = 0; i < 5; i++) buffer.push(rolling(i), i * 2 * TICK);
  for (let i = 5; i < 12; i++) buffer.push(rolling(i), 10 + i * 2 * TICK);
  const shown = buffer.sample(10 + 11 * 2 * TICK)!;
  expect(shown.ball.position.x).toBeCloseTo((11 * 2 * TICK - DELAY) * 3, 1);
});

test('has nothing to show before the first snapshot and after a new start', () => {
  const buffer = createBuffer();
  expect(buffer.sample(0)).toBeNull();
  buffer.push(rolling(50), 1);
  buffer.clear();
  expect(buffer.sample(1)).toBeNull();
  buffer.push(rolling(0), 2);
  expect(buffer.sample(2)!.tick).toBe(0);
});

test('players may join and leave between two snapshots', () => {
  const buffer = createBuffer();
  buffer.push(snapshotAt(0, 0, [characterAt('leaver', 5), characterAt('stayer', 0)]), 0);
  buffer.push(snapshotAt(2, 0, [characterAt('stayer', 1), characterAt('joiner', 9)]), 2 * TICK);
  const shown = buffer.sample(DELAY + TICK)!;
  expect(shown.characters.map(({ id }) => id)).toEqual(['stayer', 'joiner']);
  expect(shown.characters[0]!.parts[0]!.position.x).toBeCloseTo(0.5);
  expect(shown.characters[1]!.parts[0]!.position.x).toBe(9);
});

test('at a kick-off nobody glides to their place, however close it is', () => {
  const buffer = createBuffer();
  buffer.push(snapshotAt(0, 1, [characterAt('player', 1)]), 0);
  buffer.push({ ...snapshotAt(2, 0, [characterAt('player', 0)]), kickOffs: 1 }, 2 * TICK);
  const shown = buffer.sample(DELAY + TICK)!;
  expect(shown.ball.position.x).toBe(0);
  expect(shown.characters[0]!.parts[0]!.position.x).toBe(0);
});

test('a ball that is put back to the centre does not fly there', () => {
  const buffer = createBuffer();
  buffer.push(snapshotAt(0, 20), 0);
  buffer.push(snapshotAt(2, 0), 2 * TICK);
  expect(buffer.sample(DELAY + TICK)!.ball.position.x).toBe(0);
});
