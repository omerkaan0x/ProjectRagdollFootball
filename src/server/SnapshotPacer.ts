/**
 * Ticks. A message that needs this much longer than usual is stuck behind others: the line is full. A message that
 * got lost and was sent again is nearly always faster.
 */
const PATIENCE = 30;
/** The same for a line that has been full. It has to be nearly empty before it counts as free again. */
const RELIEF = 5;
/** The most ticks between two snapshots, as long as they get through. */
const LONGEST_INTERVAL = 4;
/** Ticks between two snapshots while the line is full. The answers tell when it is free again. */
const FULL_INTERVAL = 15;
/** Ticks without trouble until a slowed down client gets more again. Doubles whenever that was too early. */
const SHORTEST_CALM = 300;
const LONGEST_CALM = 3600;
/** The usual delay is the shortest one of the last one or two periods of so many ticks. */
const MEMORY = 600;
/** Ticks. Assumed until the first snapshot has been confirmed. */
const UNKNOWN_DELAY = 30;

/**
 * Decides when one client gets the next snapshot: on every tick, but less often if its connection cannot carry
 * that much. Otherwise the snapshots would pile up on the way and the player would see the match later and later.
 */
export class SnapshotPacer {
  private interval = 1;
  private now = 0;
  private lastSent = -Infinity;
  /** The oldest snapshot that is still on its way. */
  private oldestOpen: number | null = null;
  private isFull = false;
  private calm = SHORTEST_CALM;
  private fasterAt = 0;
  private usualDelay = UNKNOWN_DELAY;
  private shortestDelay = Infinity;
  private nextPeriod: number | null = null;

  /** Has to be asked on every tick. `true` means that the snapshot is sent. */
  isDue(tick: number): boolean {
    this.now = tick;
    this.remember();
    this.adapt();
    if (tick - this.lastSent < (this.isFull ? FULL_INTERVAL : this.interval)) return false;
    this.lastSent = tick;
    this.oldestOpen ??= tick;
    return true;
  }

  /** The client has received the snapshot of this tick and all before it. */
  confirm(tick: number): void {
    if (this.oldestOpen === null || tick < this.oldestOpen || tick > this.lastSent) return;
    this.shortestDelay = Math.min(this.shortestDelay, this.now - tick);
    this.usualDelay = Math.min(this.usualDelay, this.shortestDelay);
    this.oldestOpen = tick === this.lastSent ? null : tick + 1;
  }

  private adapt(): void {
    const wasFull = this.isFull;
    const waiting = this.oldestOpen === null ? 0 : this.now - this.oldestOpen;
    this.isFull = waiting > this.usualDelay + (wasFull ? RELIEF : PATIENCE);
    if (this.isFull && !wasFull) this.slowDown();
    else if (!this.isFull && this.now >= this.fasterAt) this.speedUp();
  }

  private slowDown(): void {
    this.interval = Math.min(this.interval * 2, LONGEST_INTERVAL);
    this.fasterAt = this.now + this.calm;
    this.calm = Math.min(this.calm * 2, LONGEST_CALM);
  }

  private speedUp(): void {
    if (this.interval === 1) this.calm = SHORTEST_CALM;
    else this.interval /= 2;
    this.fasterAt = this.now + this.calm;
  }

  /** Forgets old delays, because the way to the client may have become longer for good. */
  private remember(): void {
    this.nextPeriod ??= this.now + MEMORY;
    if (this.now < this.nextPeriod) return;
    this.nextPeriod = this.now + MEMORY;
    if (this.shortestDelay < Infinity) this.usualDelay = this.shortestDelay;
    this.shortestDelay = Infinity;
  }
}
