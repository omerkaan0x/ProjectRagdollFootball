/** Cuts elapsed time into steps of equal length. */
export class FixedSteps {
  private remainder = 0;

  constructor(
    private readonly stepTime: number,
    /** After a longer pause the rest is dropped instead of being caught up. */
    private readonly maxElapsed = 0.1,
  ) {}

  /** Share of the next step that has already passed. */
  get progress(): number {
    return this.remainder / this.stepTime;
  }

  /** Time until the next step is due. */
  get untilNext(): number {
    return this.stepTime - this.remainder;
  }

  /** The number of steps that are due after `elapsed` more seconds. */
  advance(elapsed: number): number {
    this.remainder += Math.min(Math.max(elapsed, 0), this.maxElapsed);
    const due = Math.floor(this.remainder / this.stepTime);
    this.remainder -= due * this.stepTime;
    return due;
  }
}
