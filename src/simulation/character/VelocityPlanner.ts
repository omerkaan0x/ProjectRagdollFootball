import type { StanceTuning } from '../../config/DefenceTuning';
import type { LocomotionTuning } from '../../config/LocomotionTuning';
import { ZERO, add, clampLength, length, normalize, scale, sub, type Vec3 } from '../../shared/math';
import type { PlayerCommand } from '../PlayerCommand';

/** m/s below which somebody counts as standing. */
const STANDING_SPEED = 0.1;

/** Turns input into a velocity that changes at a believable rate. */
export class VelocityPlanner {
  private current: Vec3 = ZERO;
  private target: Vec3 = ZERO;

  constructor(
    private readonly tuning: LocomotionTuning,
    private readonly stance: StanceTuning,
  ) {}

  get velocity(): Vec3 {
    return this.current;
  }

  /** The velocity that the player is asking for. */
  get wanted(): Vec3 {
    return this.target;
  }

  /** m/s between the current and the wanted velocity. */
  get pendingChange(): number {
    return length(sub(this.target, this.current));
  }

  get isMoving(): boolean {
    return length(this.target) > STANDING_SPEED;
  }

  /** Metres covered in the given time while speeding up to a velocity. Infinity needs a full stop. */
  travel(seconds: number, target: Vec3 = this.target): Vec3 {
    const change = sub(target, this.current);
    const rampTime = length(change) / this.tuning.acceleration;
    if (seconds < rampTime) {
      const gained = scale(normalize(change), (this.tuning.acceleration * seconds ** 2) / 2);
      return add(scale(this.current, seconds), gained);
    }
    const ramp = add(scale(this.current, rampTime), scale(change, rampTime / 2));
    return length(target) > STANDING_SPEED ? add(ramp, scale(target, seconds - rampTime)) : ramp;
  }

  /** Starts again from the velocity that the body has at the moment. */
  reset(velocity: Vec3 = ZERO): void {
    this.current = velocity;
    this.target = ZERO;
  }

  /** `course` replaces the requested velocity for now, without changing what the player wants. */
  update({ move, sprint, defend }: PlayerCommand, course: Vec3 | null, dt: number): void {
    const pace = defend ? this.stance : { ...this.tuning, speed: this.tuning.walkSpeed };
    this.target = scale(clampLength(move, 1), sprint ? pace.sprintSpeed : pace.speed);
    const change = clampLength(sub(course ?? this.target, this.current), pace.acceleration * dt);
    this.current = add(this.current, change);
  }
}
