import type { SkillTuning } from '../../../config/SkillTuning';
import {
  UNIT_Z,
  add,
  clampLength,
  horizontal,
  length,
  moveTowards,
  rotate,
  rotationY,
  scale,
  sub,
  wrapAngle,
  type Vec3,
} from '../../../shared/math';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import { yawOf } from '../Heading';
import { nearerFoot } from '../strike/boot';
import type { Skill, SkillName, SkillTouch } from './Skill';

export interface SkillInput {
  /** The skill whose key has just been pressed, or `null`. */
  readonly wanted: SkillName | null;
  /** On the ground below the player. World space, like everything here. */
  readonly player: Vec3;
  readonly velocity: Vec3;
  readonly ball: Vec3;
  readonly ballVelocity: Vec3;
  /** The direction in which the player faces, and the one in which they steer. */
  readonly yaw: number;
  readonly steering: number | null;
}

/**
 * - `approaching`: gets to the ball, until it is where the skill begins.
 * - `performing`: carries out the touches.
 * - `following`: the ball is in the air and the player runs to where it comes down.
 */
type Phase = 'idle' | 'approaching' | 'performing' | 'following';

/** A skill can only begin with a ball that is this close and this low. Metres. */
const CONTROL_DISTANCE = 1.7;
const MAX_BALL_HEIGHT = 0.45;
/** Metres by which the ball may miss the right place. The foot goes to where it really is. */
const START_TOLERANCE = 0.2;
/** Seconds in which the player makes up for a ball in the wrong place, and the m/s that they use for it at most. */
const CATCH_UP_TIME = 0.16;
const CATCH_UP_SPEED = 3.5;
/** Seconds for which the whole move waits for a foot that is late. */
const MAX_DELAY = 0.2;
/** m/s below which somebody is standing and goes where they look. */
const STANDING_SPEED = 0.6;
/** Metres behind the landing ball at which the player wants to be, and the fastest way to get there in m/s. */
const LANDING_DISTANCE = 0.6;
const FOLLOW_SPEED = 6.5;
/** Steering further away than this (radians) gives the ball in the air up. */
const MAX_DETOUR = 1;

/** Timing of a skill, from the approach to the last touch. It does not know about physics. */
export class SkillController {
  private phase: Phase = 'idle';
  private skill: Skill | null = null;
  private side: Side = 'right';
  private elapsed = 0;
  private delay = 0;
  private entrySpeed = 0;
  private travelYaw = 0;
  /** Touches that have been carried out. */
  private done = 0;
  private landing: { readonly place: Vec3; readonly at: number } | null = null;
  private currentCourse: Vec3 | null = null;

  constructor(
    private readonly tuning: SkillTuning,
    private readonly skills: readonly Skill[],
  ) {}

  /** Whether the feet are needed for the skill and for nothing else. */
  get isBusy(): boolean {
    return this.phase === 'approaching' || this.phase === 'performing';
  }

  /** The skill on show with the foot that began it, or `null`. */
  get performance(): { readonly name: SkillName; readonly side: Side; readonly time: number } | null {
    return this.phase === 'performing' ? { name: this.skill!.name, side: this.side, time: this.elapsed } : null;
  }

  /** The velocity that the skill needs, or `null` when the player can run anywhere. */
  get course(): Vec3 | null {
    return this.currentCourse;
  }

  /** The direction to face, or `null` when the player is free to turn. */
  get facing(): number | null {
    if (!this.isBusy) return null;
    return this.phase === 'performing' ? this.travelYaw + this.skill!.turn(this.side, this.elapsed) : this.travelYaw;
  }

  /** The touch for which it is time now, or `null`. */
  get dueTouch(): SkillTouch | null {
    const touch = this.nextTouch;
    return touch && this.elapsed >= touch.at - touch.early ? touch : null;
  }

  /** Where the touch sends the ball, from the player at the moment when it arrives. */
  targetOf({ to }: SkillTouch): Vec3 {
    return rotate(rotationY(this.travelYaw), to);
  }

  /** Seconds that the ball has to get there, also after a touch that came a little early or late. */
  timeFor({ at, after }: SkillTouch): number {
    return at + after - this.elapsed;
  }

  /** The velocity of the player after the next touches, as far as it is known. */
  get travelVelocity(): Vec3 {
    return scale(directionOf(this.travelYaw), this.skill!.pace(this.entrySpeed, this.elapsed));
  }

  /** A foot has met the ball. `place` is where a ball in the air comes down. */
  registerTouch(touch: SkillTouch, place: Vec3): void {
    this.done++;
    this.delay = 0;
    this.landing = touch.isLofted ? { place, at: this.elapsed + this.timeFor(touch) } : null;
  }

  cancel(): void {
    this.phase = 'idle';
    this.skill = this.landing = this.currentCourse = null;
  }

  update(input: SkillInput, dt: number): void {
    this.elapsed += dt;
    if (this.phase === 'idle' && input.wanted) this.begin(input.wanted, input);
    if (this.phase === 'idle') return;
    if (input.steering !== null && this.isBusy) this.steer(input.steering, dt);
    switch (this.phase) {
      case 'approaching':
        return this.approach(input);
      case 'performing':
        return this.perform(input);
      case 'following':
        return this.follow(input);
    }
  }

  private get nextTouch(): SkillTouch | null {
    return this.phase === 'performing' ? (this.skill!.touches(this.side)[this.done] ?? null) : null;
  }

  private begin(name: SkillName, { player, velocity, ball, yaw }: SkillInput): void {
    const toBall = sub(ball, player);
    if (length(horizontal(toBall)) > CONTROL_DISTANCE || ball.y > MAX_BALL_HEIGHT) return;
    const speed = length(horizontal(velocity));
    this.skill = this.skills.find((skill) => skill.name === name)!;
    this.travelYaw = speed > STANDING_SPEED ? yawOf(velocity) : yaw;
    this.side = nearerFoot(rotate(rotationY(-this.travelYaw), toBall));
    this.entrySpeed = speed;
    this.done = 0;
    this.enter('approaching');
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.elapsed = this.delay = 0;
  }

  private steer(yaw: number, dt: number): void {
    const target = this.travelYaw + wrapAngle(yaw - this.travelYaw);
    this.travelYaw = moveTowards(this.travelYaw, target, this.tuning.steering * dt);
  }

  private approach(input: SkillInput): void {
    const gap = this.gapToStart(input);
    this.currentCourse = this.courseToBall(input);
    const drift = scale(horizontal(sub(input.ballVelocity, input.velocity)), this.skill!.touches(this.side)[0].at / 2);
    if (length(add(gap, drift)) < START_TOLERANCE) this.enter('performing');
    else if (this.elapsed > this.tuning.patience) this.cancel();
  }

  private perform(input: SkillInput): void {
    const { nextTouch } = this;
    if (nextTouch && this.elapsed > nextTouch.at) {
      this.delay += this.elapsed - nextTouch.at;
      this.elapsed = nextTouch.at;
      if (this.delay > MAX_DELAY) return this.cancel();
    }
    this.currentCourse = this.done === 0 ? this.courseToBall(input) : this.travelVelocity;
    if (this.elapsed < this.skill!.duration) return;
    if (this.landing) this.phase = 'following';
    else this.cancel();
  }

  private follow({ player, steering }: SkillInput): void {
    const { place, at } = this.landing!;
    const timeLeft = at - this.elapsed;
    const isGivenUp = steering !== null && Math.abs(wrapAngle(steering - this.travelYaw)) > MAX_DETOUR;
    if (timeLeft < 0.1 || isGivenUp) return this.cancel();
    const goal = sub(place, scale(directionOf(this.travelYaw), LANDING_DISTANCE));
    this.currentCourse = clampLength(scale(horizontal(sub(goal, player)), 1 / timeLeft), FOLLOW_SPEED);
  }

  private gapToStart({ ball, player }: SkillInput): Vec3 {
    return horizontal(sub(sub(ball, player), rotate(rotationY(this.travelYaw), this.skill!.start(this.side))));
  }

  /** Keeps the ball at the place where the skill begins. */
  private courseToBall(input: SkillInput): Vec3 {
    const catchUp = clampLength(scale(this.gapToStart(input), 1 / CATCH_UP_TIME), CATCH_UP_SPEED);
    return add(horizontal(input.ballVelocity), catchUp);
  }
}

const directionOf = (yaw: number): Vec3 => rotate(rotationY(yaw), UNIT_Z);
