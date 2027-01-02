/** Seconds in which a change of the schedule is believed. */
const ADAPTION_TIME = 0.5;
/** Ticks. After a larger change there is nothing left to adapt to. */
const MAX_CHANGE = 30;

/**
 * Knows when the server carries out which command. As long as no new command has arrived there, the server lets the
 * player go on with the last one. Its state then belongs to the command that should have been there, because the server
 * will skip that one later.
 */
export class CommandSchedule {
  private acknowledged = 0;
  /** Ticks since then in which the server had no new command. */
  private waited = 0;
  private lastTick: number | null = null;
  private passed = 0;
  /** Ticks of the server minus the numbers of the commands that were carried out then, on average. */
  private offset: number | null = null;

  constructor(private readonly tickTime: number) {}

  reset(): void {
    this.acknowledged = this.waited = this.passed = 0;
    this.lastTick = this.offset = null;
  }

  /** The command that the newest state belongs to, or `null` if the server has not had one yet. */
  get answered(): number | null {
    return this.acknowledged > 0 ? this.acknowledged + this.waited : null;
  }

  /** Seconds between the last two states. */
  get elapsed(): number {
    return this.passed * this.tickTime;
  }

  /** `acknowledged`: the last command that the server had for the state of this tick. */
  learn(tick: number, acknowledged: number): void {
    this.passed = tick - (this.lastTick ?? tick);
    this.waited = acknowledged === this.acknowledged ? this.waited + this.passed : 0;
    this.acknowledged = acknowledged;
    this.lastTick = tick;
    if (this.answered !== null) this.adapt(tick - this.answered);
  }

  /**
   * Seconds from the newest state until the server carries out command `sequence`. The server sometimes skips a command
   * or uses one twice. Only what lasts changes the answer, or else everybody would jerk on the screen each time.
   */
  secondsUntil(sequence: number): number {
    if (this.offset === null || this.lastTick === null) return 0;
    return Math.max(0, sequence + this.offset - this.lastTick) * this.tickTime;
  }

  private adapt(offset: number): void {
    const change = offset - (this.offset ?? offset);
    const isLost = Math.abs(change) > MAX_CHANGE;
    const share = isLost ? 1 : Math.min(1, this.elapsed / ADAPTION_TIME);
    this.offset = offset - change * (1 - share);
  }
}
