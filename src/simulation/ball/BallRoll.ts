import type { BallTuning } from '../../config/PitchTuning';

/** A rolling solid ball resists speed changes 1.4 times as much as its mass alone; 0.4 of that is its spin. */
const SPIN_INERTIA = 0.4;

/** Predicts how a ball rolls over the grass: it slows down by `drag + damping * speed`. */
export class BallRoll {
  constructor(private readonly tuning: BallTuning) {}

  /** m/s² by which a ball with this speed slows down. */
  deceleration(speed: number): number {
    return this.drag + this.damping * speed;
  }

  /** Metres covered in the given time. */
  distance(speed: number, seconds: number): number {
    const { drag, damping } = this;
    const time = Math.min(seconds, Math.log(1 + (damping * speed) / drag) / damping);
    return ((speed + drag / damping) * (1 - Math.exp(-damping * time)) - drag * time) / damping;
  }

  stoppingDistance(speed: number): number {
    return this.distance(speed, Infinity);
  }

  /** Start speed that covers a distance in exactly the given time. */
  speedToCover(distance: number, seconds: number): number {
    const { drag, damping } = this;
    return (distance * damping + drag * seconds) / (1 - Math.exp(-damping * seconds)) - drag / damping;
  }

  /** Start speed at which the ball comes to rest after a distance. Accurate for the short distances of a trap. */
  speedToStopAfter(distance: number): number {
    return Math.sqrt(2 * this.drag * distance) + (2 / 3) * this.damping * distance;
  }

  private get drag(): number {
    return this.tuning.grassDrag / (1 + SPIN_INERTIA);
  }

  private get damping(): number {
    return (this.tuning.linearDamping + SPIN_INERTIA * this.tuning.angularDamping) / (1 + SPIN_INERTIA);
  }
}
