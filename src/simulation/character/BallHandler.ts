import type { Vec3 } from '../../shared/math';
import type { RigidBody } from '../physics/RigidBody';
import type { PlayerCommand } from '../PlayerCommand';
import type { BallAccess } from './BallAccess';
import type { BodySensors } from './BodySensors';
import type { Dribbling } from './dribble/Dribbling';
import type { LegGuard } from './dribble/LegGuard';
import type { TouchPose } from './dribble/TouchPose';
import type { Heading } from './Heading';
import type { JumpController } from './jump/JumpController';
import type { SkillAct } from './skills/Skill';
import type { SkillPerformer } from './skills/SkillPerformer';
import type { BootGrip } from './strike/BootGrip';
import type { StrikeSwing } from './strike/Strike';
import type { Striking } from './strike/Striking';

export interface BallHandlerParts {
  readonly sensors: BodySensors;
  readonly heading: Heading;
  readonly jump: JumpController;
  readonly access: BallAccess;
  readonly dribbling: Dribbling;
  readonly striking: Striking;
  readonly skills: SkillPerformer;
  readonly guard: LegGuard;
  readonly grip: BootGrip;
}

/** What the body should do with the ball this tick. */
export interface BallPose {
  readonly strike: StrikeSwing | null;
  readonly skill: SkillAct | null;
  readonly touch: TouchPose | null;
  /** Heading space. `null` unless the player is dribbling. */
  readonly ball: Vec3 | null;
}

export const NO_BALL_POSE: BallPose = { strike: null, skill: null, touch: null, ball: null };

/** Decides who may use the feet: a strike goes first, then a skill, and otherwise the player dribbles. */
export class BallHandler {
  constructor(private readonly parts: BallHandlerParts) {}

  /** How often this player has played the ball so far. */
  get contactCount(): number {
    const { dribbling, striking, skills } = this.parts;
    return dribbling.contactCount + striking.contactCount + skills.contactCount;
  }

  /** 0 unless a strike is being charged. */
  get shotPower(): number {
    return this.parts.striking.chargedPower;
  }

  /** Whether the ball has been struck in this very tick. */
  get hasJustStruckBall(): boolean {
    return this.parts.striking.hasJustStruck;
  }

  /** Whether the ball has been taken off somebody in this very tick. */
  get hasJustWonBall(): boolean {
    return this.parts.striking.hasJustWonBall;
  }

  /** Whether the ball has been shot, lobbed or headed in this very tick. */
  get hasJustSentBallAway(): boolean {
    return this.parts.striking.hasJustSentAway;
  }

  get isTackling(): boolean {
    return this.parts.striking.isTackling;
  }

  /** The direction that a skill turns the body to, faster than anybody walks around. `null` without a skill. */
  get spinYaw(): number | null {
    return this.parts.skills.facing;
  }

  /** The velocity needed to stay with the ball or to get to it in time, or `null` when any will do. */
  course(ball: RigidBody, wanted: Vec3): Vec3 | null {
    const { access, striking, skills, dribbling } = this.parts;
    return striking.course(wanted) ?? skills.course ?? (access.isDenied ? null : dribbling.course(ball));
  }

  /** The direction that the ball or the strike asks the player to face, or `null` when there is none. */
  facing(command: PlayerCommand, ball: RigidBody): number | null {
    const { access, striking, dribbling } = this.parts;
    return striking.facing(command, ball) ?? (access.isDenied ? null : dribbling.facing(ball));
  }

  update(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    const { access, striking, skills } = this.parts;
    access.advance(dt);
    const strike = striking.update(command, ball, !skills.isBusy, dt);
    if (striking.isSwinging) return this.followThrough(ball, strike);
    return this.performSkill(command, ball, dt) ?? this.dribble(ball, strike, dt);
  }

  /** Only carries on with a strike that has begun, while the body flies and cannot do anything else. */
  finishStrike(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    return this.followThrough(ball, this.parts.striking.update(command, ball, true, dt));
  }

  /** The ball belongs to somebody else, or not any more. */
  leaveBall(isTaken: boolean): void {
    this.parts.access.deny(isTaken);
  }

  /** Somebody else has taken the ball away, and it cannot be fetched back for some seconds. */
  loseBall(seconds: number): void {
    this.parts.access.lose(seconds);
  }

  /** The foot has met the ball, and the dribble goes on from there. */
  takeOver(ball: RigidBody): void {
    this.parts.dribbling.takeOver(ball);
  }

  /** The last touch does not count, and the player is free to go anywhere. */
  forgetTouch(): void {
    this.parts.dribbling.forgetTouch();
  }

  /** The player has lost control of the body. */
  cancel(ball: RigidBody): void {
    const { access, striking, skills, dribbling, guard, grip } = this.parts;
    // Getting up again takes longer than the wait after a lost ball.
    access.lose(0);
    striking.cancel();
    skills.cancel();
    dribbling.cancel();
    guard.protect(ball, false);
    grip.glide(null);
  }

  private followThrough(ball: RigidBody, strike: StrikeSwing | null): BallPose {
    const { striking, skills, dribbling, grip } = this.parts;
    skills.cancel();
    dribbling.cancel();
    if (striking.hasJustWonBall) dribbling.takeOver(ball);
    else if (striking.hasJustStruck) dribbling.release();
    this.protect(ball, striking.isTouchDeliberate);
    grip.glide(striking.strikingFoot);
    return { ...NO_BALL_POSE, strike };
  }

  /** `null` when the feet are free for something else. */
  private performSkill(command: PlayerCommand, ball: RigidBody, dt: number): BallPose | null {
    const { access, striking, skills, dribbling, jump, grip } = this.parts;
    const isReady = jump.footing === 'grounded' && !access.isDenied;
    if (!isReady) skills.cancel();
    const touch = skills.update(command, ball, striking.isIdle && isReady, dt);
    if (touch === 'rolled') dribbling.takeOver(ball);
    if (touch === 'lofted') dribbling.release();
    if (!skills.isBusy) return null;
    dribbling.cancel();
    this.protect(ball, true);
    grip.glide(null);
    return { ...NO_BALL_POSE, skill: skills.act(ball) };
  }

  private dribble(ball: RigidBody, strike: StrikeSwing | null, dt: number): BallPose {
    const { access, striking, dribbling, grip } = this.parts;
    if (striking.isAwaitingFlight || access.isDenied) {
      dribbling.cancel();
      this.protect(ball, false);
      grip.glide(null);
      return { ...NO_BALL_POSE, strike };
    }
    dribbling.prepareShot(striking.isAiming);
    const needsBall = dribbling.needsBall(ball);
    this.protect(ball, needsBall);
    const drawnBack = strike && strike.weight > 0.3 ? strike.side : null;
    const touch = dribbling.update(ball, drawnBack, dt);
    grip.glide(dribbling.swingingSide);
    return { strike, skill: null, touch, ball: needsBall ? this.toLocal(ball) : null };
  }

  /** The legs never knock away a ball that they have to leave alone. That takes a tackle. */
  private protect(ball: RigidBody, isDeliberate: boolean): void {
    this.parts.guard.protect(ball, isDeliberate || this.parts.access.isDenied);
  }

  private toLocal(ball: RigidBody): Vec3 {
    const { sensors, heading } = this.parts;
    const { x, z } = sensors.pelvis.position;
    const { x: ballX, y, z: ballZ } = ball.position();
    return heading.toLocal({ x: ballX - x, y, z: ballZ - z });
  }
}
