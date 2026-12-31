import { compose, horizontal, length, rotationX, rotationY, rotationZ, type Vec3 } from '../../shared/math';
import type { RigidBody } from '../physics/RigidBody';
import type { PlayerCommand } from '../PlayerCommand';
import type { Ragdoll } from '../ragdoll/Ragdoll';
import { PART_NAMES } from '../ragdoll/SkeletonDefinition';
import type { CharacterSnapshot } from '../SimulationSnapshot';
import type { Team } from '../Team';
import type { BallHandler, BallPose } from './BallHandler';
import type { BalanceMonitor } from './BalanceMonitor';
import type { BodySensors } from './BodySensors';
import { yawOf, type Heading } from './Heading';
import type { GaitClock } from './motion/GaitClock';
import type { PoseComposer } from './motion/PoseComposer';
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
}

/** Height of a unit vector along the spine above which somebody is not lying or falling. */
const UPRIGHT = 0.6;

const NO_BALL_POSE: BallPose = { kick: null, touch: null, ball: null };

/** Connects input, body state and motion. The behaviour itself lives in the injected parts. */
export class FootballCharacter {
  private time = 0;

  constructor(
    readonly id: string,
    readonly team: Team,
    private readonly parts: CharacterParts,
  ) {}

  get ragdoll(): Ragdoll {
    return this.parts.ragdoll;
  }

  update(command: PlayerCommand, ball: RigidBody, dt: number): void {
    const { sensors, states, gait } = this.parts;
    this.time += dt;
    sensors.update(this.course, dt);
    states.update(this.stateContext, command, dt);
    gait.advance(length(horizontal(sensors.velocity)), dt);

    const ballPose = states.current.isControllable ? this.control(command, ball, dt) : this.loseControl(ball);
    this.move(ballPose, dt);
  }

  /** Whether the player can walk, turn and use the ball at the moment. */
  get isControllable(): boolean {
    return this.parts.states.current.isControllable;
  }

  get isSliding(): boolean {
    return this.parts.states.current.name === 'sliding';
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

  /** How often the player has touched or shot the ball so far. */
  get ballContacts(): number {
    return this.parts.ballHandler.contactCount;
  }

  /** Takes balance away: 1 makes a standing player fall. */
  shake(shock: number): void {
    this.parts.balance.shake(shock);
  }

  /** Moves the whole body without changing its pose or its speed. */
  shift(offset: Vec3): void {
    PART_NAMES.forEach((name) => this.parts.ragdoll.part(name).shift(offset));
  }

  /** Lets go of the ball and takes the body off the pitch. The character cannot be used afterwards. */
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
      parts: PART_NAMES.map((name) => {
        const part = ragdoll.part(name);
        return { position: part.position(), rotation: part.rotation() };
      }),
    };
  }

  private get stateContext(): StateContext {
    return this.parts;
  }

  private control(command: PlayerCommand, ball: RigidBody, dt: number): BallPose {
    const { planner, ballHandler } = this.parts;
    planner.update(command, ballHandler.course(ball), dt);
    this.turn(command, ball, dt);
    return ballHandler.update(command, ball, dt);
  }

  private turn(command: PlayerCommand, ball: RigidBody, dt: number): void {
    const { heading, ballHandler } = this.parts;
    const moveYaw = length(command.move) > 0.1 ? yawOf(command.move) : heading.yaw;
    const yaw = ballHandler.isShooting ? command.aimYaw : (ballHandler.facing(ball) ?? moveYaw);
    heading.turnTowards(yaw, dt);
  }

  private loseControl(ball: RigidBody): BallPose {
    this.parts.planner.reset();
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
