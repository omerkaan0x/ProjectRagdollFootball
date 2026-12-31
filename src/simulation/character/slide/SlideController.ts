import type { SlideTuning } from '../../../config/SlideTuning';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import { ZERO, clamp, dot, lerp, scale, smoothstep, type Vec3 } from '../../../shared/math';

/** What the slide pose needs to know. */
export interface SlideMotion {
  /** 0 = upright, 1 = leaning back with the legs in front. */
  readonly lean: number;
  /** 0 = as high as when standing, 1 = on the ground. */
  readonly drop: number;
  /** The leg that is stretched forward. */
  readonly leadingSide: Side;
}

/** The legs swing forward first. If the body came down at the same time, it would sit on its own foot. */
const LEAN_SHARE = 0.65;
const DROP_START = 0.35;

/** Timing and speed of a slide. It does not touch the body; the pelvis drive follows `velocity`. */
export class SlideController implements SlideMotion {
  private elapsed = 0;
  private direction: Vec3 = ZERO;
  private startSpeed = 0;
  private side: Side = 'right';

  constructor(private readonly tuning: SlideTuning) {}

  get lean(): number {
    return smoothstep(0, this.tuning.dropTime * LEAN_SHARE, this.elapsed);
  }

  get drop(): number {
    return smoothstep(this.tuning.dropTime * DROP_START, this.tuning.dropTime, this.elapsed);
  }

  get leadingSide(): Side {
    return this.side;
  }

  get isFinished(): boolean {
    return this.elapsed >= this.tuning.duration;
  }

  /** Starts fast and is slowed down evenly by the grass. */
  get velocity(): Vec3 {
    const progress = clamp(this.elapsed / this.tuning.duration, 0, 1);
    return scale(this.direction, lerp(this.startSpeed, this.tuning.endSpeed, progress));
  }

  /** `direction` is a horizontal unit vector. */
  start(direction: Vec3, velocity: Vec3, leadingSide: Side): void {
    const { boost, minSpeed, maxSpeed } = this.tuning;
    this.elapsed = 0;
    this.direction = direction;
    this.side = leadingSide;
    this.startSpeed = clamp(dot(velocity, direction) + boost, minSpeed, maxSpeed);
  }

  advance(dt: number): void {
    this.elapsed += dt;
  }
}
