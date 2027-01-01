import { clamp, dampFactor, lerp, wrapAngle } from '../../../shared/math';

/** The hand on the mouse is never quite steady, so its speed is smoothed: 1 / seconds. */
const SMOOTHING = 12;
/** Seconds. Nobody can be expected to turn on for longer. */
const MAX_FORESIGHT = 0.25;
/** Radians per second. A quick look around is no aim. */
const MAX_TURN = 4;

/**
 * Foretells how far the camera will have turned. Somebody who turns it while they strike goes on turning it until the
 * foot is at the ball, and by then the ball may lie on the other side.
 */
export class AimForecast {
  private yaw: number | null = null;
  private speed = 0;

  /** Has to be called on every tick with the direction of the camera. */
  look(yaw: number, dt: number): void {
    const speed = clamp(wrapAngle(yaw - (this.yaw ?? yaw)) / dt, -MAX_TURN, MAX_TURN);
    this.speed = lerp(this.speed, speed, dampFactor(SMOOTHING, dt));
    this.yaw = yaw;
  }

  /** Radians to the left from where the camera looks now. */
  turnAfter(seconds: number): number {
    return this.speed * clamp(seconds, 0, MAX_FORESIGHT);
  }
}
