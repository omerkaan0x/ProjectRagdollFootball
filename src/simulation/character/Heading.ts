import type { LocomotionTuning } from '../../config/LocomotionTuning';
import { moveTowards, rotate, rotationY, wrapAngle, type Vec3 } from '../../shared/math';

export const yawOf = (direction: Vec3): number => Math.atan2(direction.x, direction.z);

/** The direction a player faces, kept separate from the wobbling pelvis. */
export class Heading {
  constructor(
    private readonly tuning: LocomotionTuning,
    private current: number,
  ) {}

  get yaw(): number {
    return this.current;
  }

  set(yaw: number): void {
    this.current = wrapAngle(yaw);
  }

  turnTowards(yaw: number, dt: number): void {
    this.current = this.after(dt, yaw);
  }

  /** The yaw after turning towards a direction for some seconds. */
  after(seconds: number, yaw: number): number {
    const target = this.current + wrapAngle(yaw - this.current);
    return wrapAngle(moveTowards(this.current, target, this.tuning.turnRate * seconds));
  }

  toLocal(worldVector: Vec3): Vec3 {
    return rotate(rotationY(-this.current), worldVector);
  }
}
