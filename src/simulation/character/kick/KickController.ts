import type { KickTuning } from '../../../config/KickTuning';
import { clamp, degrees, horizontal, length, lerp, lerpVec, smoothstep, vec3, type Vec3 } from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { FootTarget } from '../motion/MotionFrame';
import type { KickPose } from './KickPose';

/** `shot` is hard and flat, `lob` flies over the others. */
export type KickKind = 'shot' | 'lob';

export type KickPhase = 'idle' | 'charging' | 'striking' | 'recovering';

export interface KickInput {
  /** The kick whose button is held, or `null`. */
  readonly wanted: KickKind | null;
  /** Ball centre in heading space. */
  readonly ball: Vec3;
  readonly speed: number;
  /** The foot that is further back and can therefore swing through. */
  readonly rearFoot: Side;
}

/** Share of the strike at which the boot reaches the ball. */
const CONTACT_MOMENT = 0.5;
const ANKLE_BEHIND_BALL = 0.24;
const MAX_CONTACT_REACH = 0.62;
/** The boot scrapes the ground and gets stuck below this ankle height, or when it points down too far. */
const MIN_ANKLE_HEIGHT = 0.2;
const ANKLE_ABOVE_BALL = 0.05;
/** Above this speed (m/s) the player keeps running while charging. */
const RUNNING_SPEED = 2.2;

/** Timing and leg path of a shot. It does not know about physics; `BallStriker` moves the ball. */
export class KickController {
  private currentPhase: KickPhase = 'idle';
  private elapsed = 0;
  private charge = 0;
  private currentKind: KickKind = 'shot';
  private side: Side = 'right';
  private contactPoint: Vec3 = vec3(0, 0, 0);

  constructor(private readonly tuning: KickTuning) {}

  get phase(): KickPhase {
    return this.currentPhase;
  }

  /** Whether the boot launches the ball when it gets close enough. */
  get canStrike(): boolean {
    const isLate = this.currentPhase === 'recovering' && this.elapsed <= this.tuning.lateContactTime;
    return this.currentPhase === 'striking' || isLate;
  }

  get power(): number {
    return this.charge;
  }

  get kind(): KickKind {
    return this.currentKind;
  }

  get kickingSide(): Side {
    return this.side;
  }

  cancel(): void {
    this.currentPhase = 'idle';
    this.charge = 0;
  }

  update(input: KickInput, dt: number): KickPose | null {
    this.elapsed += dt;
    switch (this.currentPhase) {
      case 'idle':
        if (input.wanted) this.beginCharge(input.wanted, input.ball);
        return null;
      case 'charging':
        this.charge = Math.min(1, this.charge + dt / this.tuning.chargeTime);
        if (input.wanted !== this.currentKind) return this.beginStrike(input);
        return this.chargePose(input.speed);
      case 'striking': {
        const t = clamp(this.elapsed / this.tuning.strikeTime, 0, 1);
        if (t < CONTACT_MOMENT) this.trackBall(input.ball);
        if (t >= 1) this.enter('recovering');
        return this.strikePose(t, 1);
      }
      case 'recovering': {
        const t = clamp(this.elapsed / this.tuning.recoverTime, 0, 1);
        if (t >= 1) this.cancel();
        return this.strikePose(1, 1 - smoothstep(0.2, 1, t));
      }
    }
  }

  private enter(phase: KickPhase): void {
    this.currentPhase = phase;
    this.elapsed = 0;
  }

  private beginCharge(kind: KickKind, ball: Vec3): void {
    this.currentKind = kind;
    this.side = length(horizontal(ball)) < this.tuning.aimReach * 1.5 && ball.x > 0.03 ? 'left' : 'right';
    this.charge = 0;
    this.enter('charging');
  }

  private beginStrike({ ball, speed, rearFoot }: KickInput): KickPose {
    if (speed > RUNNING_SPEED) this.side = rearFoot;
    this.contactPoint = vec3(this.sign * 0.06, MIN_ANKLE_HEIGHT, 0.42);
    this.trackBall(ball);
    this.enter('striking');
    return this.strikePose(0, 1);
  }

  /** Aims the boot at the ball when it is reachable, otherwise keeps swinging straight ahead. */
  private trackBall(ball: Vec3): void {
    const isReachable = length(horizontal(ball)) < this.tuning.aimReach && ball.z > -0.1 && ball.y < 0.9;
    if (!isReachable) return;
    this.contactPoint = vec3(
      clamp(ball.x, -0.35, 0.35),
      clamp(ball.y + ANKLE_ABOVE_BALL, MIN_ANKLE_HEIGHT, 0.6),
      clamp(ball.z - ANKLE_BEHIND_BALL, -0.1, MAX_CONTACT_REACH),
    );
  }

  /** The leg is only drawn back at low speed; a running player keeps running while charging. */
  private chargePose(speed: number): KickPose {
    const weight = smoothstep(0, 0.2, this.elapsed) * (1 - smoothstep(0.8, RUNNING_SPEED, speed));
    return { side: this.side, foot: this.windup, weight, swing: -1, plantedFor: null };
  }

  private strikePose(t: number, weight: number): KickPose {
    const contact: FootTarget = { position: this.contactPoint, pitch: degrees(6) };
    const foot =
      t < CONTACT_MOMENT
        ? blend(this.windup, contact, smoothstep(0, 1, t / CONTACT_MOMENT))
        : blend(contact, this.followThrough, (t - CONTACT_MOMENT) / (1 - CONTACT_MOMENT));
    return { side: this.side, foot, weight, swing: lerp(-1, 1, t), plantedFor: t * this.tuning.strikeTime };
  }

  private get sign(): number {
    return this.side === 'left' ? 1 : -1;
  }

  private get windup(): FootTarget {
    const reach = lerp(0.18, 0.45, this.charge);
    const pitch = degrees(lerp(8, 35, this.charge));
    return { position: vec3(this.sign * 0.13, 0.3 + reach * 0.35, -reach), pitch };
  }

  private get followThrough(): FootTarget {
    const height = lerp(0.3, 0.62, this.charge);
    return { position: vec3(this.sign * 0.03, height, 0.62), pitch: degrees(-10) };
  }
}

const blend = (from: FootTarget, to: FootTarget, t: number): FootTarget => ({
  position: lerpVec(from.position, to.position, t),
  pitch: lerp(from.pitch, to.pitch, t),
});
