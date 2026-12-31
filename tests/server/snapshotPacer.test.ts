import { expect, test } from 'vitest';
import { LagModel } from '../../src/network/transport/LagModel';
import { SnapshotPacer } from '../../src/server/SnapshotPacer';

const TICKS_PER_CONFIRMATION = 4;

/** A line that carries `capacity` snapshots per tick and holds back the rest. `travel`: ticks for each way. */
class Line {
  readonly pacer = new SnapshotPacer();
  /** Age in ticks of every snapshot when it arrived. */
  ages: number[] = [];
  private tick = 0;
  private freeAt = 0;
  private confirmed = -Infinity;
  private readonly down: { readonly tick: number; readonly at: number }[] = [];
  private readonly up: { readonly tick: number; readonly at: number }[] = [];

  constructor(
    public capacity: number,
    public travel = 3,
  ) {}

  run(seconds: number, isConfirming = true): number[] {
    this.ages = [];
    for (let i = 0; i < seconds * 60; i++) this.step(isConfirming);
    return this.ages;
  }

  private step(isConfirming: boolean): void {
    this.tick++;
    while (this.up[0] && this.up[0].at <= this.tick) this.pacer.confirm(this.up.shift()!.tick);
    if (this.pacer.isDue(this.tick)) {
      this.freeAt = Math.max(this.freeAt, this.tick) + 1 / this.capacity;
      this.down.push({ tick: this.tick, at: this.freeAt + this.travel });
    }
    while (this.down[0] && this.down[0].at <= this.tick) {
      const { tick } = this.down.shift()!;
      this.ages.push(this.tick - tick);
      if (!isConfirming || tick - this.confirmed < TICKS_PER_CONFIRMATION) continue;
      this.confirmed = tick;
      this.up.push({ tick, at: this.tick + this.travel });
    }
  }
}

const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

test.each([1, 6, 20])('a good line gets a snapshot on every tick (%i ticks for each way)', (travel) => {
  const line = new Line(10, travel);
  line.run(3);
  expect(line.run(10)).toHaveLength(600);
});

test.each([
  ['a little', 0.8, 25],
  ['much', 0.35, 14],
])('a line that is %s too weak gets fewer snapshots instead of a growing delay', (_name, capacity, least) => {
  const line = new Line(capacity);
  line.run(10);
  const ages = line.run(60);
  expect(Math.max(...ages)).toBeLessThan(50);
  expect(average(ages)).toBeLessThan(12);
  expect(ages.length / 60).toBeGreaterThan(least);
});

test('lost messages are not mistaken for a full line', () => {
  let seed = 4711;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const conditions = { ping: 120, jitter: 30, loss: 2 };
  const down = new LagModel(conditions, random);
  const up = new LagModel(conditions, random);
  const pacer = new SnapshotPacer();
  const answers: { readonly tick: number; readonly at: number }[] = [];
  let sent = 0;
  for (let tick = 1; tick <= 3600; tick++) {
    while (answers[0] && answers[0].at <= tick / 60) pacer.confirm(answers.shift()!.tick);
    if (!pacer.isDue(tick)) continue;
    sent++;
    const arrival = down.arrivalOf(tick / 60);
    if (tick % TICKS_PER_CONFIRMATION === 0) answers.push({ tick, at: up.arrivalOf(arrival) });
  }
  expect(sent).toBeGreaterThan(3000);
});

test('a line that has recovered gets everything again', () => {
  const line = new Line(0.4);
  line.run(10);
  line.capacity = 10;
  line.run(60);
  expect(line.run(10)).toHaveLength(600);
});

test('a longer way is not mistaken for a full line forever', () => {
  const line = new Line(10, 2);
  line.run(10);
  line.travel = 20;
  line.run(60);
  expect(line.run(10)).toHaveLength(600);
});

test('a client that confirms nothing only gets a few snapshots', () => {
  const line = new Line(10);
  line.run(5, false);
  expect(line.run(10, false)).toHaveLength(40);
});

test('confirmations that make no sense change nothing', () => {
  const pacer = new SnapshotPacer();
  pacer.confirm(5);
  expect(pacer.isDue(1)).toBe(true);
  pacer.confirm(4_000_000);
  pacer.confirm(0);
  for (let tick = 2; tick < 40; tick++) expect(pacer.isDue(tick)).toBe(true);
});
