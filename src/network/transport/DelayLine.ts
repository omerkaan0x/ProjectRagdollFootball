import type { LagModel } from './LagModel';

/** Holds messages back as long as the lag model says and delivers them in order. */
export class DelayLine<Message> {
  private readonly waiting: Message[] = [];
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(
    private readonly lag: LagModel,
    private readonly deliver: (message: Message) => void,
  ) {}

  push(message: Message): void {
    const now = performance.now() / 1000;
    const delay = this.lag.arrivalOf(now) - now;
    if (delay <= 0 && this.waiting.length === 0) {
      this.deliver(message);
      return;
    }
    this.waiting.push(message);
    // Timers may fire out of order, so each one delivers the oldest message instead of its own.
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      this.deliver(this.waiting.shift()!);
    }, delay * 1000);
    this.timers.add(timer);
  }

  clear(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.waiting.length = 0;
  }
}
