import type { BalanceTuning } from '../../config/RagdollTuning';
import { clamp } from '../../shared/math';

/** How much faster the momentum is lost than it was gained. */
const LOSS_RATE = 2;
/** Seconds after slowing down for which the full momentum still counts: a crash begins with the legs and the ball. */
const MEMORY = 0.15;

/** The momentum of a player: it takes a while of running fast until nothing can stop them any more. */
export class RunUp {
  private seconds = 0;

  constructor(private readonly tuning: BalanceTuning) {}

  /** 0 = just started or slow, 1 = at full pace for long enough. */
  get share(): number {
    return clamp(this.seconds / this.tuning.runUpTime, 0, 1);
  }

  update(speed: number, dt: number): void {
    const { runUpSpeed, runUpTime } = this.tuning;
    const change = speed > runUpSpeed ? dt : -dt * LOSS_RATE;
    this.seconds = clamp(this.seconds + change, 0, runUpTime + MEMORY * LOSS_RATE);
  }
}
