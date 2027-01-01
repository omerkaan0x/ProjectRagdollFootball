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
import type { JumpController } from './jump/JumpController';
import type { GaitClock } from './motion/GaitClock';
import type { BallStriker } from './strike/BallStriker';
import type { BootGrip } from './strike/BootGrip';
import type { StrikeKind, StrikeSwing } from './strike/Strike';
import type { StrikeController } from './strike/StrikeController';
import type { StrikeForecast } from './strike/StrikeForecast';

export interface BallHandlerParts {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly heading: Heading;
  readonly gait: GaitClock;
  readonly jump: JumpController;
  readonly strikes: StrikeController;
  readonly forecast: StrikeForecast;
  readonly striker: BallStriker;
  readonly plan: BallPlan;
  readonly follower: BallFollower;
  readonly dribble: DribbleController;
  readonly toucher: BallToucher;
  readonly guard: LegGuard;
  readonly grip: BootGrip;
}

/** What the body should do with the ball this tick. */
export interface BallPose {
  readonly strike: StrikeSwing | null;
  readonly touch: TouchPose | null;
  /** Heading space. `null` unless the player is dribbling. */
  readonly ball: Vec3 | null;
}

/** Below this speed (m/s) both feet are free to go for the ball. */
const STANDING_SPEED = 0.5;
/** Seconds off the ground after which the player is jumping rather than running. */
const FLIGHT_TIME = 0.15;

/** Everything a player does with the ball: dribbling and striking. */
export class BallHandler {
  private hasStruckBall = false;
  private contacts = 0;

  constructor(private readonly parts: BallHandlerParts) {}

  /** How often this player has touched or struck the ball so far. */
  get contactCount(): number {
    return this.contacts;
  }

  /** The velocity needed to stay with the ball or to get to it in time, or `null` when any will do. */
  course(ball: RigidBody, wanted: Vec3): Vec3 | null {
    const { strikes, dribble, follower } = this.parts;
    return strikes.course(wanted) ?? (dribble.isActive ? follower.course(this.assess(ball)) : null);
  }

  /** The direction that the ball or the strike asks the player to face, or `null` when there is none. */
  facing(ball: RigidBody, aimYaw: number): number | null {
    const { strikes, dribble, follower } = this.parts;
    return strikes.facing(aimYaw) ?? (dribble.isActive ? follower.facing(this.assess(ball)) : null);
  }

  /** 0 unless a strike is being charged. */
  get shotPower(): number {
    const { strikes } = this.parts;
    return strikes.phase === 'charging' ? strikes.power : 0;
  }

  update(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    const { strikes, dribble, grip, plan, heading } = this.parts;
    const situation = this.assess(ball);
    const strike = this.strike(command, ball, dt);
    if (strikes.phase === 'swinging' || strikes.phase === 'recovering') return this.followThrough(ball, strike);
    // Somebody who waits for a volley must not trap the ball first.
    const isDribbling = !strikes.isAwaitingFlight && dribble.isActive;
    const touch = strikes.isAwaitingFlight ? this.stopDribbling(ball) : this.dribble(ball, situation, strike, dt);
    grip.glide(dribble.swingingSide);
    const hasBall = isDribbling && plan.nextTouchIn(situation) !== Infinity;
    return { strike, touch, ball: hasBall ? heading.toLocal(situation.position) : null };
  }

  /** Only carries on with a strike that has begun, while the body flies and cannot do anything else. */
  finishStrike(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    return this.followThrough(ball, this.strike(command, ball, dt));
  }

  /** The player has lost control of the body. */
  cancel(ball: RigidBody): void {
    this.parts.strikes.cancel();
    this.stopDribbling(ball);
    this.parts.grip.glide(null);
  }

  private assess(ball: RigidBody): BallSituation {
    const { sensors, heading, strikes } = this.parts;
    const { x, z } = sensors.pelvis.position;
    return {
      position: sub(ball.position(), vec3(x, 0, z)),
      velocity: ball.linearVelocity(),
      heading: heading.yaw,
      isPreparingShot: strikes.isAiming,
    };
  }

  private dribble(ball: RigidBody, situation: BallSituation, strike: StrikeSwing | null, dt: number): TouchPose | null {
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
        freeTime: { left: this.freeTime('left', strike), right: this.freeTime('right', strike) },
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
  private followThrough(ball: RigidBody, strike: StrikeSwing | null): BallPose {
    const { strikes, dribble, guard, grip } = this.parts;
    dribble.cancel();
    guard.protect(ball, this.hasStruckBall && strikes.kind === 'lob');
    grip.glide(strikes.striking && strikes.kind !== 'header' ? strikes.striking.side : null);
    return { strike, touch: null, ball: null };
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

  private freeTime(side: Side, strike: StrikeSwing | null): number {
    const { sensors, gait } = this.parts;
    const isDrawnBack = strike !== null && strike.side === side && strike.weight > 0.3;
    if (isDrawnBack || sensors.airTime > FLIGHT_TIME) return 0;
    const speed = length(horizontal(sensors.velocity));
    return speed < STANDING_SPEED ? Infinity : gait.swingTimeLeft(side, speed);
  }

  private strike(command: PlayerCommand, ball: RigidBody, dt: number): StrikeSwing | null {
    const { strikes, sensors, jump, forecast } = this.parts;
    forecast.look(ball);
    const stance = {
      speed: length(horizontal(sensors.velocity)),
      rearFoot: this.findRearFoot(),
      footing: jump.footing,
      pelvisHeight: sensors.pelvis.position.y,
      verticalSpeed: sensors.verticalSpeed,
    };
    const swing = strikes.update({ wanted: wantedStrike(command), aimYaw: command.aimYaw, stance, forecast }, dt);
    if (!strikes.striking) this.hasStruckBall &&= strikes.phase === 'swinging' || strikes.phase === 'recovering';
    else if (!this.hasStruckBall) this.launch(command, ball, strikes.striking);
    return swing;
  }

  private launch(command: PlayerCommand, ball: RigidBody, { technique, side }: NonNullable<StrikeController['striking']>): void {
    const { strikes, striker, ragdoll, dribble } = this.parts;
    const spot = technique.spot(side);
    const left = rotate(rotationY(command.aimYaw), UNIT_X);
    this.hasStruckBall = striker.tryStrike(ball, ragdoll.part(spot.part), spot, {
      tuning: technique.launch(strikes.kind)!,
      power: strikes.power,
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

const wantedStrike = ({ shoot, lob, head }: PlayerCommand): StrikeKind | null =>
  shoot ? 'shot' : lob ? 'lob' : head ? 'header' : null;
