import { FixedSteps } from '../shared/FixedSteps';

export interface LoopHandlers {
  /** Runs once per simulation tick. */
  readonly tick: () => void;
  /** Runs once per screen refresh. `alpha` is the share of the next tick that has passed. */
  readonly render: (alpha: number, frameTime: number) => void;
}

const MAX_FRAME_TIME = 0.1;

/** Fixed simulation ticks with rendering at the speed of the screen. */
export class GameLoop {
  private readonly steps: FixedSteps;
  private lastTime = 0;

  constructor(
    tickTime: number,
    private readonly handlers: LoopHandlers,
  ) {
    this.steps = new FixedSteps(tickTime, MAX_FRAME_TIME);
  }

  start(): void {
    this.lastTime = performance.now();
    requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const frameTime = Math.min((now - this.lastTime) / 1000, MAX_FRAME_TIME);
    this.lastTime = now;
    for (let due = this.steps.advance(frameTime); due > 0; due--) this.handlers.tick();
    this.handlers.render(this.steps.progress, frameTime);
  };
}
