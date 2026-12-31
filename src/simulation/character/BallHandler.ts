import { UNIT_X, dot, horizontal, length, rotate, rotationY, sub, vec3, type Vec3 } from '../../shared/math';
import type { RigidBody } from '../physics/RigidBody';
import type { PlayerCommand } from '../PlayerCommand';
import type { Ragdoll } from '../ragdoll/Ragdoll';
import { SIDES, footOf, type Side } from '../ragdoll/SkeletonDefinition';
import type { BodySensors } from './BodySensors';
import type { BallFollower } from './dribble/BallFollower';
import type { BallPlan, BallSituation } from './dribble/BallPlan';
import type { BallToucher } from './dribble/BallToucher';
import type { DribbleController } from './dribble/DribbleController';
import type { LegGuard } from './dribble/LegGuard';
import type { TouchPose } from './dribble/TouchPose';
import type { Heading } from './Heading';
import type { BallStriker } from './kick/BallStriker';
import type { BootGrip } from './kick/BootGrip';
import type { KickController, KickKind, KickPhase } from './kick/KickController';
import type { KickPose } from './kick/KickPose';
import type { GaitClock } from './motion/GaitClock';

export interface BallHandlerParts {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly heading: Heading;
  readonly gait: GaitClock;
  readonly kick: KickController;
  readonly striker: BallStriker;
  readonly plan: BallPlan;
  readonly follower: BallFollower;
  readonly dribble: DribbleController;
  readonly toucher: BallToucher;
  readonly guard: LegGuard;
  readonly grip: BootGrip;
}

/** What the legs should do with the ball this tick. */
export interface BallPose {
  readonly kick: KickPose | null;
  readonly touch: TouchPose | null;
  /** Heading space. `null` unless the player is dribbling. */
  readonly ball: Vec3 | null;
}

/** Below this speed (m/s) both feet are free to go for the ball. */
const STANDING_SPEED = 0.5;
/** Seconds off the ground after which the player is jumping rather than running. */
const FLIGHT_TIME = 0.15;

/** Everything a player does with the ball: dribbling and shooting. */
export class BallHandler {
  private hasStruckBall = false;
  private contacts = 0;

  constructor(private readonly parts: BallHandlerParts) {}

  get isShooting(): boolean {
    return isOneOf(this.parts.kick.phase, 'charging', 'striking');
  }

  /** How often this player has touched or shot the ball so far. */
  get contactCount(): number {
    return this.contacts;
  }

  /** The velocity needed to stay with the ball, or `null` when there is no need to. */
  course(ball: RigidBody): Vec3 | null {
    return this.parts.dribble.isActive ? this.parts.follower.course(this.assess(ball)) : null;
  }

  /** The direction in which the ball can be controlled, or `null` when there is no need to face it. */
  facing(ball: RigidBody): number | null {
    return this.parts.dribble.isActive ? this.parts.follower.facing(this.assess(ball)) : null;
  }

  /** 0 unless a shot is being charged. */
  get shotPower(): number {
    const { kick } = this.parts;
    return kick.phase === 'charging' ? kick.power : 0;
  }

  update(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    const { kick, dribble, grip } = this.parts;
    const situation = this.assess(ball);
    const kickPose = this.shoot(command, ball, situation, dt);
    const isBusyKicking = isOneOf(kick.phase, 'striking', 'recovering');
    const touch = isBusyKicking ? this.followThrough(ball) : this.dribble(ball, situation, kickPose, dt);
    grip.glide(kick.canStrike ? kick.kickingSide : dribble.swingingSide);
    const isDribbling = !isBusyKicking && this.parts.plan.nextTouchIn(situation) !== Infinity && dribble.isActive;
    return { kick: kickPose, touch, ball: isDribbling ? this.parts.heading.toLocal(situation.position) : null };
  }

  /** The player has lost control of the body. */
  cancel(ball: RigidBody): void {
    this.parts.kick.cancel();
    this.stopDribbling(ball);
    this.parts.grip.glide(null);
  }

  private assess(ball: RigidBody): BallSituation {
    const { sensors, heading } = this.parts;
    const { x, z } = sensors.pelvis.position;
    return {
      position: sub(ball.position(), vec3(x, 0, z)),
      velocity: ball.linearVelocity(),
      heading: heading.yaw,
      isPreparingShot: this.isShooting,
    };
  }

  private dribble(ball: RigidBody, situation: BallSituation, kick: KickPose | null, dt: number): TouchPose | null {
    const { plan, follower, dribble, toucher, guard, heading, ragdoll } = this.parts;
    plan.advance(dt);
    follower.advance(situation, dt);
    const dueIn = plan.nextTouchIn(situation);
    const wanted = plan.touchVelocity(situation);
    guard.protect(ball, dribble.isActive && dueIn !== Infinity);
    const pose = dribble.update(
      {
        dueIn,
        ballAfter: (seconds) => heading.toLocal(sub(plan.ballAfter(situation, seconds), this.travel(seconds))),
        push: heading.toLocal(sub(wanted, horizontal(situation.velocity))),
        freeTime: { left: this.freeTime('left', kick), right: this.freeTime('right', kick) },
      },
      dt,
    );
    const isTouching = SIDES.some((side) => toucher.isTouching(ragdoll.part(footOf(side)), ball));
    if (dribble.canTouch && dueIn !== Infinity && isTouching) {
      toucher.touch(ball, wanted);
      plan.registerTouch(situation);
      follower.registerTouch();
      dribble.registerTouch();
      this.contacts++;
    }
    return pose;
  }

  /** A lob rises slowly past the swinging leg, which must not hit the ball a second time. */
  private followThrough(ball: RigidBody): null {
    this.parts.dribble.cancel();
    this.parts.guard.protect(ball, this.hasStruckBall && this.parts.kick.kind === 'lob');
    return null;
  }

  private stopDribbling(ball: RigidBody): null {
    this.parts.dribble.cancel();
    this.parts.guard.protect(ball, false);
    return null;
  }

  private travel(seconds: number) {
    const { x, z } = this.parts.sensors.velocity;
    return vec3(x * seconds, 0, z * seconds);
  }

  private freeTime(side: Side, kick: KickPose | null): number {
    const { sensors, gait } = this.parts;
    const isDrawnBack = kick !== null && kick.side === side && kick.weight > 0.3;
    if (isDrawnBack || sensors.airTime > FLIGHT_TIME) return 0;
    const speed = length(horizontal(sensors.velocity));
    return speed < STANDING_SPEED ? Infinity : gait.swingTimeLeft(side, speed);
  }

  private shoot(command: PlayerCommand, ball: RigidBody, { position }: BallSituation, dt: number): KickPose | null {
    const { kick, heading, sensors } = this.parts;
    const pose = kick.update(
      {
        wanted: wantedKick(command),
        ball: heading.toLocal(position),
        speed: length(horizontal(sensors.velocity)),
        rearFoot: this.findRearFoot(),
      },
      dt,
    );
    if (isOneOf(kick.phase, 'idle', 'charging')) this.hasStruckBall = false;
    if (kick.canStrike && !this.hasStruckBall) this.strike(command, ball);
    return pose;
  }

  private strike(command: PlayerCommand, ball: RigidBody): void {
    const { kick, striker, ragdoll, dribble } = this.parts;
    const left = rotate(rotationY(command.aimYaw), UNIT_X);
    this.hasStruckBall = striker.tryStrike(ball, {
      kind: kick.kind,
      foot: ragdoll.part(footOf(kick.kickingSide)),
      power: kick.power,
      aimYaw: command.aimYaw,
      curl: dot(command.move, left),
    });
    if (!this.hasStruckBall) return;
    dribble.registerShot();
    this.contacts++;
  }

  private findRearFoot(): Side {
    const { ragdoll, heading } = this.parts;
    const gap = heading.toLocal(sub(ragdoll.part('footL').position(), ragdoll.part('footR').position()));
    return gap.z < 0 ? 'left' : 'right';
  }
}

const wantedKick = ({ shoot, lob }: PlayerCommand): KickKind | null => (shoot ? 'shot' : lob ? 'lob' : null);

const isOneOf = (phase: KickPhase, ...phases: readonly KickPhase[]): boolean => phases.includes(phase);
