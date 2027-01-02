import { ZERO, compose, horizontal, length, rotationX, rotationY, rotationZ, type Vec3 } from '../../shared/math';
import type { RigidBody } from '../physics/RigidBody';
import type { StartingPlace } from '../pitch/startingPlace';
import type { PlayerCommand } from '../PlayerCommand';
import type { Ragdoll } from '../ragdoll/Ragdoll';
import { PART_NAMES } from '../ragdoll/SkeletonDefinition';
import type { CharacterSnapshot } from '../SimulationSnapshot';
import type { Team } from '../Team';
import { NO_BALL_POSE, type BallHandler, type BallPose } from './BallHandler';
import type { BalanceMonitor } from './BalanceMonitor';
import type { BodySensors } from './BodySensors';
import type { DefensiveStance } from './defence/DefensiveStance';
import { yawOf, type Heading } from './Heading';
import type { GaitClock } from './motion/GaitClock';
import type { PoseComposer } from './motion/PoseComposer';
import type { StrikeController } from './strike/StrikeController';
import type { CharacterStateMachine } from './states/CharacterStateMachine';
import type { StateContext } from './states/CharacterState';
import type { VelocityPlanner } from './VelocityPlanner';

export interface CharacterParts {
  readonly ragdoll: Ragdoll;
  readonly sensors: BodySensors;
  readonly balance: BalanceMonitor;
  readonly heading: Heading;
  readonly planner: VelocityPlanner;
  readonly gait: GaitClock;
  readonly states: CharacterStateMachine;
  readonly composer: PoseComposer;
  readonly ballHandler: BallHandler;
  readonly stance: DefensiveStance;
  readonly strikes: StrikeController;
}

/** Height of a unit vector along the spine above which somebody is not lying or falling. */
const UPRIGHT = 0.6;

/** How much faster a body turns in the air, and on the ball of one foot during a skill, than one that walks. */
const SPIN_IN_AIR = 1.7;
const SPIN_IN_SKILL = 2;

/** Connects input, body state and motion. The behaviour itself lives in the injected parts. */
export class FootballCharacter {
  private time = 0;
  private parts: CharacterParts;

  constructor(
    readonly id: string,
    readonly team: Team,
    place: StartingPlace,
    private readonly createParts: (place: StartingPlace) => CharacterParts,
  ) {
    this.parts = createParts(place);
  }

  get ragdoll(): Ragdoll {
    return this.parts.ragdoll;
  }

  update(command: PlayerCommand, ball: RigidBody, dt: number): void {
    const { sensors, states, gait, stance } = this.parts;
    this.time += dt;
    sensors.update(this.course, dt);
    states.update(this.stateContext, command, dt);
    stance.update(command.defend && states.current.name === 'balanced', dt);
    gait.advance(length(horizontal(sensors.velocity)), stance.quickness, dt);

    this.move(this.useBall(command, ball, dt), dt);
  }

  /** Whether the player can walk, turn and use the ball at the moment. */
  get isControllable(): boolean {
    return this.parts.states.current.isControllable;
  }

  get isSliding(): boolean {
    return this.parts.states.current.name === 'sliding';
  }

  get isEmoting(): boolean {
    return this.parts.states.current.name === 'emoting';
  }

  get isUpright(): boolean {
    return this.parts.sensors.chestUp.y > UPRIGHT;
  }

  /** On the ground, below the middle of the body. */
  get position(): Vec3 {
    return horizontal(this.parts.sensors.pelvis.position);
  }

  /** The velocity that the player is trying to reach, also when something is in the way. */
  get course(): Vec3 {
    return this.parts.planner.velocity;
  }

  /** The velocity of the body a moment ago, which a collision has not changed yet. */
  get velocityBefore(): Vec3 {
    return this.parts.sensors.blow.velocityBefore;
  }

  /** Whether the player has been running fast for so long that a collision cannot be caught any more. */
  get isAtFullPace(): boolean {
    return this.parts.sensors.blow.runUp >= 1;
  }

  /** Whether the player stands so low and wide that nobody runs them over. */
  get isBraced(): boolean {
    return this.parts.stance.isBraced || this.parts.ballHandler.isTackling;
  }

  /** 0 to 1: how far the current stride has got. */
  get stride(): number {
    return this.parts.gait.phase;
  }

  /** How often the player has touched or shot the ball so far. */
  get ballContacts(): number {
    return this.parts.ballHandler.contactCount;
  }

  /** Whether the player has struck the ball in this very tick, with whatever part of the body. */
  get hasJustStruckBall(): boolean {
    return this.parts.ballHandler.hasJustStruckBall;
  }

  /** Whether the player has taken the ball off somebody in this very tick. */
  get hasJustWonBall(): boolean {
    return this.parts.ballHandler.hasJustWonBall;
  }

  /** Whether the player has shot, lobbed or headed the ball in this very tick, so that it belongs to nobody any more. */
  get hasJustSentBallAway(): boolean {
    return this.parts.ballHandler.hasJustSentBallAway;
  }

  /** As long as somebody else has the ball, only a tackle can win it. */
  leaveBall(isTaken: boolean): void {
    this.parts.ballHandler.leaveBall(isTaken);
  }

  /** Leaves the ball to somebody else for some seconds. */
  loseBall(seconds: number): void {
    this.parts.ballHandler.loseBall(seconds);
  }

  /** The foot has met the ball without this copy of the player having noticed. */
  takeOverBall(ball: RigidBody): void {
    this.parts.ballHandler.takeOver(ball);
  }

  /** The last touch of the ball does not count: the player is free to go anywhere. */
  forgetTouch(): void {
    this.parts.ballHandler.forgetTouch();
  }

  /** Takes balance away: 1 makes a standing player fall. */
  shake(shock: number): void {
    this.parts.balance.shake(shock);
  }

  /** Moves the whole body without changing its pose or its speed. */
  shift(offset: Vec3): void {
    PART_NAMES.forEach((name) => this.parts.ragdoll.part(name).shift(offset));
  }

  /** Carries on as if the player had been running like this for a while. */
  setPace(velocity: Vec3): void {
    const { ragdoll, planner } = this.parts;
    planner.reset(velocity);
    PART_NAMES.forEach((name) => ragdoll.part(name).setVelocity(velocity, ZERO));
  }

  /** Moves the legs ahead or back in their stride, without changing where the player goes. */
  shiftStride(strides: number): void {
    this.parts.gait.shift(strides);
  }

  /** Starts afresh at another place. Whatever the player was doing, lying on the ground included, is over. */
  startAt(place: StartingPlace, ball: RigidBody): void {
    this.leave(ball);
    this.parts = this.createParts(place);
    this.time = 0;
  }

  /** Lets go of the ball and takes the body off the pitch. */
  leave(ball: RigidBody): void {
    this.loseControl(ball);
    this.parts.ragdoll.dispose();
  }

  snapshot(): CharacterSnapshot {
    const { ragdoll, states, balance, ballHandler, heading } = this.parts;
    return {
      id: this.id,
      team: this.team,
      state: states.current.name,
      balance: balance.balance,
      shotPower: ballHandler.shotPower,
      heading: heading.yaw,
      stride: this.stride,
      parts: PART_NAMES.map((name) => {
        const part = ragdoll.part(name);
        return { position: part.position(), rotation: part.rotation() };
      }),
    };
  }

  private get stateContext(): StateContext {
    return this.parts;
  }

  private useBall(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    const { current } = this.parts.states;
    if (current.isControllable) return this.control(command, ball, dt);
    return current.finishesStrike ? this.finishStrike(command, ball, dt) : this.loseControl(ball);
  }

  private control(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    const { planner, ballHandler } = this.parts;
    planner.update(command, ballHandler.course(ball, planner.wanted), dt);
    this.turn(command, ball, dt);
    return ballHandler.update(command, ball, dt);
  }

  private turn(command: PlayerCommand, ball: RigidBody, dt: number): void {
    const { heading, ballHandler, stance, sensors } = this.parts;
    const { spinYaw } = ballHandler;
    if (spinYaw !== null) return heading.turnTowards(spinYaw, dt * SPIN_IN_SKILL);
    const moveYaw = length(command.move) > 0.1 ? yawOf(command.move) : heading.yaw;
    const defendedYaw = stance.facing(sensors.pelvis.position, ball.position());
    heading.turnTowards(ballHandler.facing(command, ball) ?? defendedYaw ?? moveYaw, dt);
  }

  /** The body still turns and strikes, but the player cannot run any more. */
  private finishStrike(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    const { heading, planner, ballHandler } = this.parts;
    planner.reset();
    heading.turnTowards(ballHandler.facing(command, ball) ?? heading.yaw, dt * SPIN_IN_AIR);
    return ballHandler.finishStrike(command, ball, dt);
  }

  private loseControl(ball: RigidBody): BallPose {
    this.parts.planner.reset(this.parts.states.current.ownVelocity);
    this.parts.ballHandler.cancel(ball);
    return NO_BALL_POSE;
  }

  private move(ballPose: BallPose, dt: number): void {
    const { ragdoll, sensors, states, composer, heading, balance, gait, planner } = this.parts;
    const state = states.current;
    const frame = composer.compose(
      state.layers,
      {
        time: this.time,
        gaitPhase: gait.phase,
        quickness: gait.quickness,
        pelvisHeight: sensors.pelvis.position.y,
        velocity: heading.toLocal(sensors.velocity),
        acceleration: heading.toLocal(sensors.acceleration),
        ...ballPose,
        standProgress: state.standProgress,
        balance: balance.balance,
      },
      sensors.pelvis,
      heading.yaw,
    );
    const strength = state.strength(this.stateContext);
    ragdoll.setMuscleStrength(strength.muscles);
    ragdoll.driveJoints(frame.joints, dt);

    const isHeld = strength.support > 0 || strength.upright > 0;
    ragdoll.drivePelvis(
      isHeld
        ? {
            orientation: compose(
              rotationY(heading.yaw),
              rotationX(frame.leanForward),
              rotationZ(-frame.leanSideways),
            ),
            velocity: state.ownVelocity ?? planner.velocity,
            height: frame.pelvisHeight,
            uprightStrength: strength.upright,
            supportStrength: strength.support,
          }
        : null,
    );
  }
}
