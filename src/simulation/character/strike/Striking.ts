import type { TackleTuning } from '../../../config/DefenceTuning';
import type { JuggleTuning } from '../../../config/JuggleTuning';
import type { LaunchTuning } from '../../../config/KickTuning';
import {
  UNIT_X,
  UNIT_Z,
  add,
  clamp,
  degrees,
  dot,
  horizontal,
  length,
  rotate,
  rotationY,
  scale,
  sub,
  wrapAngle,
  type Vec3,
} from '../../../shared/math';
import type { RigidBody } from '../../physics/RigidBody';
import type { PlayerCommand } from '../../PlayerCommand';
import type { Ragdoll } from '../../ragdoll/Ragdoll';
import type { Side } from '../../ragdoll/SkeletonDefinition';
import type { BallAccess } from '../BallAccess';
import type { BodySensors } from '../BodySensors';
import { yawOf, type Heading } from '../Heading';
import type { JumpController } from '../jump/JumpController';
import type { VelocityPlanner } from '../VelocityPlanner';
import type { AimForecast } from './AimForecast';
import type { BallStriker } from './BallStriker';
import type { BallTosser } from './BallTosser';
import type { BallWinner } from './BallWinner';
import { signOf } from './boot';
import type { StrikeKind, StrikeSwing } from './Strike';
import type { StrikeController } from './StrikeController';
import type { StrikeForecast } from './StrikeForecast';

/** Radians by which the direction may change with one touch. Any more would send the ball through the own body. */
const MAX_TURN = degrees(60);

export interface StrikingParts {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly heading: Heading;
  readonly planner: VelocityPlanner;
  readonly jump: JumpController;
  readonly access: BallAccess;
  readonly controller: StrikeController;
  readonly forecast: StrikeForecast;
  readonly aim: AimForecast;
  readonly striker: BallStriker;
  readonly tosser: BallTosser;
  readonly winner: BallWinner;
}

/** Everything that is done with one hit: shots, lobs, headers, tackles and keeping the ball in the air. */
export class Striking {
  private hasStruckBall = false;
  private isContactTick = false;
  private contacts = 0;

  constructor(private readonly parts: StrikingParts) {}

  get contactCount(): number {
    return this.contacts;
  }

  get isIdle(): boolean {
    return this.parts.controller.phase === 'idle';
  }

  get isAiming(): boolean {
    return this.parts.controller.isAiming;
  }

  /** The body is carrying out a strike and cannot do anything else. */
  get isSwinging(): boolean {
    const { phase } = this.parts.controller;
    return phase === 'swinging' || phase === 'recovering';
  }

  /** Somebody who waits for a volley must not trap the ball first. */
  get isAwaitingFlight(): boolean {
    return this.parts.controller.isAwaitingFlight;
  }

  /** The boot that is about to meet the ball and must not catch on the grass. */
  get strikingFoot(): Side | null {
    const { controller } = this.parts;
    if (controller.phase === 'swinging' && controller.kind === 'juggle') return controller.swingingSide;
    return controller.striking && controller.kind !== 'header' ? controller.striking.side : null;
  }

  /** Whether the ball has been struck in this very tick. */
  get hasJustStruck(): boolean {
    return this.isContactTick;
  }

  /** Whether the ball has just left the player for good. Somebody who tackles or juggles keeps it. */
  get hasJustSentAway(): boolean {
    const { kind } = this.parts.controller;
    return this.isContactTick && kind !== 'tackle' && kind !== 'juggle';
  }

  get isTackling(): boolean {
    return this.isSwinging && this.parts.controller.kind === 'tackle';
  }

  /** Whether the ball has been taken off somebody in this very tick. */
  get hasJustWonBall(): boolean {
    return this.isContactTick && this.isTackling;
  }

  /**
   * Whether only the strike itself may move the ball. The other leg must not knock it away from the foot that is coming,
   * no leg may stop a ball that has just been struck past it, and somebody who juggles or tackles plays the ball with
   * one precise spot.
   */
  get isTouchDeliberate(): boolean {
    const { kind, isCommitted } = this.parts.controller;
    return isCommitted || kind === 'juggle' || kind === 'tackle' || (kind !== 'header' && this.hasStruckBall);
  }

  /** 0 unless a strike is being charged. */
  get chargedPower(): number {
    const { controller } = this.parts;
    return controller.phase === 'charging' ? controller.power : 0;
  }

  /**
   * Somebody who juggles goes where they have sent the ball, also before they can see it come down, and nobody turns
   * away while the foot is already on its way to the ball.
   */
  course(wanted: Vec3): Vec3 | null {
    const { controller, tosser, planner } = this.parts;
    return controller.course(wanted) ?? tosser.meeting?.velocity ?? (controller.isCommitted ? planner.velocity : null);
  }

  facing(command: PlayerCommand, ball: RigidBody): number | null {
    const { tosser, controller, sensors } = this.parts;
    const toBall = sub(ball.position(), horizontal(sensors.pelvis.position));
    return tosser.meeting?.yaw ?? controller.facing(this.aimOf(command, ball), toBall);
  }

  /** `isFree` is false while the player is busy with something else and cannot begin a strike. */
  update(command: PlayerCommand, ball: RigidBody, isFree: boolean, dt: number): StrikeSwing | null {
    const { controller, sensors, jump, forecast, aim } = this.parts;
    forecast.look(ball);
    aim.look(command.aimYaw, dt);
    this.parts.tosser.update(dt);
    if (wantedStrike(command) !== 'juggle') this.parts.tosser.forget();
    this.isContactTick = false;
    const stance = {
      speed: length(horizontal(sensors.velocity)),
      rearFoot: this.findRearFoot(),
      footing: jump.footing,
      pelvisHeight: sensors.pelvis.position.y,
      verticalSpeed: sensors.verticalSpeed,
    };
    const wanted = isFree ? this.possible(wantedStrike(command)) : null;
    const swing = controller.update(
      {
        wanted,
        hasStruck: this.hasStruckBall,
        isMet: this.isBelieved(command),
        aimAfter: this.aimForecastOf(command, ball),
        stance,
        forecast,
      },
      dt,
    );
    if (!controller.striking) this.hasStruckBall &&= this.isSwinging;
    else if (!this.hasStruckBall) this.strike(command, ball, controller.striking);
    return swing;
  }

  cancel(): void {
    this.parts.controller.cancel();
    this.parts.tosser.forget();
  }

  private strike(
    command: PlayerCommand,
    ball: RigidBody,
    { technique, side }: NonNullable<StrikeController['striking']>,
  ): void {
    const { access, controller, striker, ragdoll } = this.parts;
    if (!access.allows(controller.kind, ball)) return;
    const spot = technique.spot(side);
    if (!striker.reaches(ball, ragdoll.part(spot.part), spot)) {
      if (!this.isBelieved(command)) return;
      striker.bring(ball, technique.sweetSpots(side).map((place) => this.toWorld(place)));
    }
    const launch = technique.launch(controller.kind)!;
    if (technique.name === 'flickUp') this.parts.tosser.restart();
    if ('toss' in launch) this.toss(command, ball, launch.toss);
    else if ('won' in launch) this.win(command, ball, launch.won, side);
    else this.launch(command, ball, launch.aimed);
    this.hasStruckBall = this.isContactTick = true;
    this.contacts++;
  }

  /** Whether a tackle meets the ball is never up to the tackler alone. */
  private isBelieved({ hasHitBall }: PlayerCommand): boolean {
    return hasHitBall === true && this.parts.controller.kind !== 'tackle';
  }

  /** From heading space. */
  private toWorld(place: Vec3): Vec3 {
    const { sensors, heading } = this.parts;
    return add(horizontal(sensors.pelvis.position), rotate(rotationY(heading.yaw), place));
  }

  private launch(command: PlayerCommand, ball: RigidBody, tuning: LaunchTuning): void {
    const left = rotate(rotationY(command.aimYaw), UNIT_X);
    this.parts.striker.launch(ball, {
      tuning,
      power: this.parts.controller.power,
      aimYaw: command.aimYaw,
      curl: dot(command.move, left),
    });
  }

  /** This is the moment at which somebody who juggles can choose another way. */
  private toss(command: PlayerCommand, ball: RigidBody, tuning: JuggleTuning): void {
    const { tosser, sensors, planner, heading } = this.parts;
    const turn = clamp(wrapAngle(this.wayOf(command) - heading.yaw), -MAX_TURN, MAX_TURN);
    const yaw = heading.yaw + turn;
    const velocity = scale(rotate(rotationY(yaw), UNIT_Z), length(planner.wanted));
    const ground = add(sensors.pelvis.position, planner.travel(tuning.airTime, velocity));
    tosser.toss(ball, tuning, { ground, yaw, velocity });
  }

  /** Takes the ball along, if possible to where the player wants to go. */
  private win(command: PlayerCommand, ball: RigidBody, tuning: TackleTuning, side: Side): void {
    const { winner, heading, sensors } = this.parts;
    const { yaw } = heading;
    const way = isMoving(command) ? yawOf(command.move) : null;
    winner.win(ball, tuning, { way, yaw, footSign: signOf(side), velocity: sensors.velocity });
  }

  /** Nobody can put a foot out without standing on the other one. */
  private possible(kind: StrikeKind | null): StrikeKind | null {
    return kind === 'tackle' && this.parts.jump.footing !== 'grounded' ? null : kind;
  }

  /**
   * Somebody who tackles looks at the ball, somebody who juggles to where they have sent it, and everybody else to
   * where it shall fly.
   */
  private aimOf(command: PlayerCommand, ball: RigidBody): number {
    const kind = wantedStrike(command) ?? this.parts.controller.kind;
    if (kind === 'tackle') return yawOf(sub(ball.position(), this.parts.sensors.pelvis.position));
    if (kind !== 'juggle') return command.aimYaw;
    return this.parts.tosser.meeting?.yaw ?? this.wayOf(command);
  }

  /** Only whoever aims with the camera may still turn on. */
  private aimForecastOf(command: PlayerCommand, ball: RigidBody): (seconds: number) => number {
    const kind = wantedStrike(command) ?? this.parts.controller.kind;
    const yaw = this.aimOf(command, ball);
    if (kind === 'tackle' || kind === 'juggle') return () => yaw;
    return (seconds) => yaw + this.parts.aim.turnAfter(seconds);
  }

  private wayOf(command: PlayerCommand): number {
    return isMoving(command) ? yawOf(command.move) : this.parts.heading.yaw;
  }

  private findRearFoot(): Side {
    const { ragdoll, heading } = this.parts;
    const gap = heading.toLocal(sub(ragdoll.part('footL').position(), ragdoll.part('footR').position()));
    return gap.z < 0 ? 'left' : 'right';
  }
}

const isMoving = ({ move }: PlayerCommand): boolean => length(move) > 0.1;

const wantedStrike = ({ shoot, lob, head, tackle, juggle }: PlayerCommand): StrikeKind | null =>
  shoot ? 'shot' : lob ? 'lob' : head ? 'header' : tackle ? 'tackle' : juggle ? 'juggle' : null;
