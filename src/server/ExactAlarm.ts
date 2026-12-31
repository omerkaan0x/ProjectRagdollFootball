/** Milliseconds. `setTimeout` may come this much late, besides the time until the system wakes the program. */
const TIMER_ERROR = 1;

/**
 * Rings much more exactly than `setTimeout`: it only sleeps as long as it is sure to wake up in time and stays
 * awake for the rest. Messages still come through meanwhile.
 */
export class ExactAlarm {
  private sleep: ReturnType<typeof setTimeout> | undefined;
  private pause: ReturnType<typeof setImmediate> | undefined;

  /** `wakeInterval`: see `shortenWakeInterval`. The longer it is, the more time the alarm spends awake. */
  constructor(private readonly wakeInterval: number) {}

  /** `due` is a time of `performance.now()`. Replaces an alarm that has not rung yet. */
  set(due: number, ring: () => void): void {
    this.cancel();
    const check = (): void => (performance.now() >= due ? ring() : this.set(due, ring));
    const spare = due - performance.now() - this.wakeInterval - TIMER_ERROR;
    if (spare >= 1) this.sleep = setTimeout(check, spare);
    else this.pause = setImmediate(check);
  }

  cancel(): void {
    clearTimeout(this.sleep);
    clearImmediate(this.pause);
  }
}
