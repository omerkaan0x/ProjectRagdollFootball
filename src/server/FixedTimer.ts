import { FixedSteps } from '../shared/FixedSteps';
import type { ExactAlarm } from './ExactAlarm';

/**
 * Calls `tick` at a steady rate. While somebody needs it exactly, every tick comes on time: a late one keeps
 * all players waiting. Otherwise the ticks are only right on average and cost next to nothing.
 */
export class FixedTimer {
  private readonly steps: FixedSteps;
  private lastTime = 0;
  private pause: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly tickTime: number,
    private readonly alarm: ExactAlarm,
    private readonly mustBeExact: () => boolean,
    private readonly tick: () => void,
  ) {
    this.steps = new FixedSteps(tickTime);
  }

  start(): void {
    this.lastTime = performance.now();
    this.plan();
  }

  stop(): void {
    clearTimeout(this.pause);
    this.alarm.cancel();
  }

  private readonly update = (): void => {
    const now = performance.now();
    const due = this.steps.advance((now - this.lastTime) / 1000);
    this.lastTime = now;
    // First, because the last tick may stop the timer.
    this.plan();
    for (let i = 0; i < due; i++) this.tick();
  };

  private plan(): void {
    if (this.mustBeExact()) this.alarm.set(this.lastTime + this.steps.untilNext * 1000, this.update);
    else this.pause = setTimeout(this.update, this.tickTime * 1000);
  }
}
