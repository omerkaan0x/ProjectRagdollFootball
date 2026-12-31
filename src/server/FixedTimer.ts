import { FixedSteps } from '../shared/FixedSteps';

/** Calls `tick` at a steady rate. Timers are imprecise, so late ticks are caught up. */
export class FixedTimer {
  private readonly steps: FixedSteps;
  private lastTime = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly tickTime: number,
    private readonly tick: () => void,
  ) {
    this.steps = new FixedSteps(tickTime);
  }

  start(): void {
    this.lastTime = performance.now();
    this.timer = setInterval(this.update, (this.tickTime * 1000) / 2);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private readonly update = (): void => {
    const now = performance.now();
    const due = this.steps.advance((now - this.lastTime) / 1000);
    this.lastTime = now;
    for (let i = 0; i < due; i++) this.tick();
  };
}
