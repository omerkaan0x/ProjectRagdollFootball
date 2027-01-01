import type { DribbleTuning } from '../../../config/DribbleTuning';
import { clamp, smoothstep, type Vec3 } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget } from '../motion/MotionFrame';
import type { TouchFootwork } from './TouchFootwork';
import type { TouchPose } from './TouchPose';

export interface DribbleInput {
  /** Seconds until the ball needs a touch: 0 = as soon as possible, Infinity = not at all. */
  readonly dueIn: number;
  /** Ball centre in heading space after some seconds, if nobody touches it. */
  readonly ballAfter: (seconds: number) => Vec3;
  /** Speed change the ball needs, in heading space. */
  readonly push: Vec3;
  /** Seconds each foot can stay off the ground. 0 while it carries the body. */
  readonly freeTime: Readonly<Record<Side, number>>;
}

type Phase = 'idle' | 'reaching' | 'recovering';

/** Seconds after the expected contact at which a foot that missed the ball gives up. */
const LATE_TIME = 0.1;

/** Picks a free foot and moves it to the ball. It does not know about physics; `BallToucher` moves the ball. */
export class DribbleController {
  private phase: Phase = 'idle';
  private elapsed = 0;
  private contactTime = 0;
  private side: Side = 'right';
  private foot: FootTarget | null = null;
  /** How far the foot had got when it met the ball. It returns from there, or the leg would jerk. */
  private reached = 0;
  private touchPause = 0;
  private ballPause = 0;

  constructor(
    private readonly tuning: DribbleTuning,
    private readonly footwork: TouchFootwork,
  ) {}

  /** The foot that is swinging to the ball or just coming back from it, and must not catch on the grass. */
  get swingingSide(): Side | null {
    const isComingBack = this.phase === 'recovering' && this.elapsed < this.tuning.recoverTime / 2;
    return this.phase === 'reaching' || isComingBack ? this.side : null;
  }

  /** False when switched off, right after a shot and after losing the ball. */
  get isActive(): boolean {
    return this.tuning.enabled && this.ballPause === 0;
  }

  get canTouch(): boolean {
    return this.isActive && this.touchPause === 0;
  }

  update(input: DribbleInput, dt: number): TouchPose | null {
    this.elapsed += dt;
    this.touchPause = Math.max(0, this.touchPause - dt);
    this.ballPause = Math.max(0, this.ballPause - dt);
    if (this.phase === 'idle' && this.canTouch) this.tryReach(input);
    switch (this.phase) {
      case 'idle':
        return null;
      case 'reaching':
        return this.reach(input);
      case 'recovering':
        return this.recover();
    }
  }

  /** The boot has met the ball. */
  registerTouch(): void {
    if (this.phase === 'reaching') this.enter('recovering');
    this.touchPause = this.tuning.touchPause;
  }

  /** Leaves the ball alone for some seconds, so that for example a shot is not caught again. */
  pause(seconds: number): void {
    this.cancel();
    this.ballPause = seconds;
  }

  cancel(): void {
    this.phase = 'idle';
  }

  private tryReach(input: DribbleInput): void {
    if (input.dueIn === Infinity) return;
    const nearSide = input.ballAfter(0).x > 0 ? 'left' : 'right';
    const farSide = nearSide === 'left' ? 'right' : 'left';
    const side = [nearSide, farSide].find((candidate) => this.canReach(candidate as Side, input)) as Side | undefined;
    if (!side) return;
    this.side = side;
    this.contactTime = this.contactTimeFor(side, input);
    this.enter('reaching');
  }

  private canReach(side: Side, input: DribbleInput): boolean {
    const freeTime = input.freeTime[side];
    // A ball that is not due before this foot lands is left for a later step.
    if (freeTime < this.tuning.minReachTime || input.dueIn > freeTime) return false;
    const ball = input.ballAfter(this.contactTimeFor(side, input));
    return this.footwork.canReach(side, ball, input.push);
  }

  private contactTimeFor(side: Side, { freeTime, dueIn }: DribbleInput): number {
    return clamp(dueIn, Math.min(this.tuning.reachTime, freeTime[side]), freeTime[side]);
  }

  private reach({ ballAfter, push }: DribbleInput): TouchPose {
    const weight = smoothstep(0, 1, this.elapsed / this.contactTime);
    const remaining = Math.max(0, this.contactTime - this.elapsed);
    this.foot = this.footwork.footAt(ballAfter(remaining), push);
    if (this.elapsed > this.contactTime + LATE_TIME) this.enter('recovering');
    this.reached = weight;
    return this.pose(this.foot, weight);
  }

  private recover(): TouchPose | null {
    const t = this.elapsed / this.tuning.recoverTime;
    if (t >= 1 || !this.foot) {
      this.phase = 'idle';
      return null;
    }
    return this.pose(this.foot, this.reached * (1 - smoothstep(0, 1, t)));
  }

  private pose(foot: FootTarget, weight: number): TouchPose {
    const lunge = Math.min(this.footwork.lungeFor(this.side, foot), this.footwork.maxLunge);
    return { side: this.side, foot, weight, lunge };
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.elapsed = 0;
  }
}
